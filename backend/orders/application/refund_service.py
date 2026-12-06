"""Domain application service for administrative order lifecycle management and refunds.

Adheres to:
- specs/014-paymob-refunds-totp-recovery/data-model.md §1 & research.md §1
- Egyptian Consumer Protection Law 181/2018: Full refunds executed end-to-end via PaymentGateway
- Constitution Principles I, IV, VII: Lock-free gateway execution, exact NUMERIC -> piasters, auditability
"""

import logging
from datetime import timedelta
from decimal import Decimal
from typing import Any

from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from authentication.infrastructure.audit import log_admin_mutation
from orders.domain.payment_gateway import PaymentGateway
from orders.domain.state_machine import OrderStateMachine, OrderStatus
from orders.infrastructure.gateways.paymob import PaymobGateway
from orders.infrastructure.tasks import (
    send_order_cancelled_email,
    send_order_refund_email,
)
from orders.models import Order, OrderRefundRecord, PaymentTransaction

logger = logging.getLogger("unigerman.orders")

STALE_PENDING_TIMEOUT = timedelta(minutes=2)


class OrderRefundService:
    """Handles staff administrative order status transitions and end-to-end gateway refunds."""

    TERMINAL_STATES = OrderStateMachine.TERMINAL_STATES

    @classmethod
    def can_transition(cls, current_status: str, new_status: str) -> bool:
        """Evaluate allowed state transitions according to OrderStateMachine."""
        return OrderStateMachine.can_transition(current_status, new_status)

    @classmethod
    def cancel_order(
        cls,
        order: Order,
        staff_user: Any,
        ip_address: str = "127.0.0.1",
        reason: str = "Cancelled by staff administration",
    ) -> Order:
        """Transition unpaid order from Pending_Payment to Cancelled and schedule email on commit."""
        with transaction.atomic():
            order = Order.objects.select_for_update().get(pk=order.pk)
            try:
                OrderStateMachine.validate_transition(order.status, OrderStatus.CANCELLED)
            except ValueError as e:
                raise ValidationError(
                    f"Cannot cancel order with status '{order.status}'. {e}"
                ) from e

            old_status = order.status
            order.status = "Cancelled"
            order.save(update_fields=["status"])

            log_admin_mutation(
                user=staff_user,
                ip_address=ip_address,
                action_flag="UPDATE",
                content_type="orders.Order",
                object_id=str(order.id),
                object_repr=f"Order {str(order.id)[:8]} - Cancelled",
                change_message={
                    "field": "status",
                    "old_value": old_status,
                    "new_value": "Cancelled",
                    "reason": reason,
                },
            )
            order_number = order.order_number
            transaction.on_commit(lambda: send_order_cancelled_email.delay(order_number, reason))
            logger.info(
                "Order %s cancelled by staff %s", order.id, getattr(staff_user, "email", "system")
            )
            return order

    @classmethod
    def process_full_refund(
        cls,
        order: Order,
        staff_user: Any,
        reason: str,
        ip_address: str = "127.0.0.1",
        gateway: PaymentGateway | None = None,
    ) -> OrderRefundRecord:
        """Process full administrative refund via PaymentGateway using a lock-free 3-phase flow."""
        if not reason or len(reason.strip()) < 5:
            raise ValidationError("Mandatory refund reason must be at least 5 characters long.")

        cleaned_reason = reason.strip()
        active_gateway = gateway or PaymobGateway()
        now = timezone.now()

        expired_previous_pending = False

        # Phase A: Short ACID transaction — validate, handle stale Pending expiry, mark Pending
        with transaction.atomic():
            locked_order = Order.objects.select_for_update().get(pk=order.pk)
            try:
                OrderStateMachine.validate_transition(locked_order.status, OrderStatus.REFUNDED)
            except ValueError as e:
                raise ValidationError(
                    f"Cannot refund order with status '{locked_order.status}'. {e}"
                ) from e

            existing = (
                OrderRefundRecord.objects.select_for_update().filter(order=locked_order).first()
            )
            is_retry = False

            if existing:
                if existing.status == OrderRefundRecord.Status.CONFIRMED:
                    raise ValidationError("Order has already been refunded.")

                if existing.status == OrderRefundRecord.Status.PENDING:
                    if (
                        existing.pending_since
                        and existing.pending_since < now - STALE_PENDING_TIMEOUT
                    ):
                        # Lazy 2-minute expiry: flip stale Pending -> Failed with no gateway call
                        existing.status = OrderRefundRecord.Status.FAILED
                        existing.failure_reason = "Previous refund attempt timed out after 2 minutes without confirmation."
                        existing.pending_since = None
                        existing.save(
                            update_fields=[
                                "status",
                                "failure_reason",
                                "pending_since",
                                "updated_at",
                            ]
                        )
                        log_admin_mutation(
                            user=staff_user,
                            ip_address=ip_address,
                            action_flag="REFUND",
                            content_type="orders.Order",
                            object_id=str(locked_order.id),
                            object_repr=f"Order {str(locked_order.id)[:8]} - Refund Failed (Expired)",
                            change_message={
                                "outcome": "failed",
                                "status": OrderRefundRecord.Status.FAILED,
                                "refund_record_id": str(existing.id),
                                "reason": existing.reason,
                                "failure_reason": existing.failure_reason,
                            },
                        )
                        expired_previous_pending = True
                    else:
                        raise ValidationError(
                            "A refund attempt is already in progress for this order."
                        )

                if not expired_previous_pending:
                    # Retrying a Failed record: reuse the single row and update actor/reason
                    is_retry = True
                    existing.status = OrderRefundRecord.Status.PENDING
                    existing.pending_since = now
                    existing.reason = cleaned_reason
                    existing.refunded_by = staff_user
                    existing.failure_reason = ""
                    existing.settlement_type = "paymob"
                    existing.save(
                        update_fields=[
                            "status",
                            "pending_since",
                            "reason",
                            "refunded_by",
                            "failure_reason",
                            "settlement_type",
                            "updated_at",
                        ]
                    )
                    refund_record = existing
            else:
                refund_record = OrderRefundRecord.objects.create(
                    order=locked_order,
                    amount_egp=locked_order.total_egp,
                    reason=cleaned_reason,
                    settlement_type="paymob",
                    status=OrderRefundRecord.Status.PENDING,
                    pending_since=now,
                    refunded_by=staff_user,
                    created_at=now,
                )

            if not expired_previous_pending:
                latest_tx = (
                    PaymentTransaction.objects.filter(order=locked_order, status="SUCCESS")
                    .order_by("-created_at")
                    .first()
                )
                gateway_tx_id = latest_tx.gateway_transaction_id if latest_tx else ""
                amount_cents = int(Decimal(str(locked_order.total_egp)) * 100)
                order_pk = locked_order.pk
                order_number = locked_order.order_number
                refund_record_pk = refund_record.pk

        if expired_previous_pending:
            raise ValidationError(
                "Previous refund attempt expired without confirmation and was marked Failed. "
                "Please retry to inquire and complete the refund."
            )

        # Phase B: External gateway call OUTSIDE database row lock
        if not gateway_tx_id:
            cls._mark_refund_failed(
                refund_record_pk=refund_record_pk,
                order_pk=order_pk,
                staff_user=staff_user,
                ip_address=ip_address,
                reason=cleaned_reason,
                failure_reason="No settled payment gateway transaction found for this order.",
            )
            raise ValidationError("No settled payment gateway transaction found for this order.")

        confirmed_gateway_refund_id = ""

        if is_retry:
            inquiry = active_gateway.inquire_transaction(gateway_tx_id)
            if not inquiry.known:
                failure_msg = (
                    inquiry.error_message
                    or "Unable to determine prior refund status from payment gateway; no duplicate refund sent."
                )
                cls._mark_refund_failed(
                    refund_record_pk=refund_record_pk,
                    order_pk=order_pk,
                    staff_user=staff_user,
                    ip_address=ip_address,
                    reason=cleaned_reason,
                    failure_reason=failure_msg,
                )
                raise ValidationError(failure_msg)

            if inquiry.already_refunded:
                confirmed_gateway_refund_id = inquiry.gateway_refund_id or gateway_tx_id

        if not confirmed_gateway_refund_id:
            result = active_gateway.refund_transaction(
                transaction_id=gateway_tx_id,
                amount_cents=amount_cents,
            )
            if not result.is_success or not result.gateway_refund_id:
                failure_msg = result.error_message or "Payment gateway declined or failed refund."
                cls._mark_refund_failed(
                    refund_record_pk=refund_record_pk,
                    order_pk=order_pk,
                    staff_user=staff_user,
                    ip_address=ip_address,
                    reason=cleaned_reason,
                    failure_reason=failure_msg,
                )
                raise ValidationError(failure_msg)
            confirmed_gateway_refund_id = result.gateway_refund_id

        # Phase C: Short ACID transaction — Confirmed always wins over concurrent Beat expiry
        with transaction.atomic():
            locked_order = Order.objects.select_for_update().get(pk=order_pk)
            locked_record = OrderRefundRecord.objects.select_for_update().get(pk=refund_record_pk)

            locked_record.status = OrderRefundRecord.Status.CONFIRMED
            locked_record.gateway_refund_id = confirmed_gateway_refund_id
            locked_record.pending_since = None
            locked_record.failure_reason = ""
            locked_record.save(
                update_fields=[
                    "status",
                    "gateway_refund_id",
                    "pending_since",
                    "failure_reason",
                    "updated_at",
                ]
            )

            locked_order.status = "Refunded"
            locked_order.save(update_fields=["status"])

            log_admin_mutation(
                user=staff_user,
                ip_address=ip_address,
                action_flag="REFUND",
                content_type="orders.Order",
                object_id=str(locked_order.id),
                object_repr=f"Order {str(locked_order.id)[:8]} - Refunded (EGP {locked_order.total_egp})",
                change_message={
                    "outcome": "confirmed",
                    "status": "Refunded",
                    "refund_record_id": str(locked_record.id),
                    "gateway_refund_id": confirmed_gateway_refund_id,
                    "amount_egp": str(locked_order.total_egp),
                    "reason": cleaned_reason,
                },
            )

            transaction.on_commit(lambda: send_order_refund_email.delay(order_number))

            logger.info(
                "Order %s full refund (EGP %s, gateway_refund_id=%s) confirmed by staff %s",
                locked_order.id,
                locked_order.total_egp,
                confirmed_gateway_refund_id,
                getattr(staff_user, "email", "system"),
            )
            return locked_record

    @classmethod
    def _mark_refund_failed(
        cls,
        refund_record_pk: Any,
        order_pk: Any,
        staff_user: Any,
        ip_address: str,
        reason: str,
        failure_reason: str,
    ) -> None:
        """Persist terminal Failed status on OrderRefundRecord and write failed-refund audit."""
        with transaction.atomic():
            locked_record = OrderRefundRecord.objects.select_for_update().get(pk=refund_record_pk)
            if locked_record.status == OrderRefundRecord.Status.CONFIRMED:
                return
            locked_record.status = OrderRefundRecord.Status.FAILED
            locked_record.pending_since = None
            locked_record.failure_reason = failure_reason
            locked_record.save(
                update_fields=["status", "pending_since", "failure_reason", "updated_at"]
            )
            log_admin_mutation(
                user=staff_user,
                ip_address=ip_address,
                action_flag="REFUND",
                content_type="orders.Order",
                object_id=str(order_pk),
                object_repr=f"Order {str(order_pk)[:8]} - Refund Failed",
                change_message={
                    "outcome": "failed",
                    "status": OrderRefundRecord.Status.FAILED,
                    "refund_record_id": str(locked_record.id),
                    "reason": reason,
                    "failure_reason": failure_reason,
                },
            )
