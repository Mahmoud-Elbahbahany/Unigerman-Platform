"""Domain application service for administrative order lifecycle management and refunds.

Adheres to:
- specs/006-staff-admin-2fa/data-model.md §2.4 (Order) & §2.6 (OrderRefundRecord)
- Egyptian Consumer Protection Law 181/2018: Full refunds on platform ledger
- Constitution Principle IV: Zero client-facing refund actions (staff administrative exclusive)
- Terminal states: Cancelled and Refunded are immutable terminal states
"""

import logging
from typing import Any

from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from authentication.infrastructure.audit import log_admin_mutation
from orders.domain.state_machine import OrderStateMachine, OrderStatus
from orders.models import Order, OrderRefundRecord

logger = logging.getLogger("unigerman.orders")


class OrderRefundService:
    """Handles staff administrative order status transitions and full ledger refunds."""

    TERMINAL_STATES = OrderStateMachine.TERMINAL_STATES

    @classmethod
    def can_transition(cls, current_status: str, new_status: str) -> bool:
        """Evaluate allowed state transitions according to data-model.md §2.4."""
        return OrderStateMachine.can_transition(current_status, new_status)

    @classmethod
    def cancel_order(
        cls,
        order: Order,
        staff_user: Any,
        ip_address: str = "127.0.0.1",
        reason: str = "Cancelled by staff administration",
    ) -> Order:
        """Transition order from Pending_Payment to Cancelled.

        Citing data-model.md §2.4:
        - Allowed only from Pending_Payment.
        - Paid orders cannot be cancelled (must be refunded).
        """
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
    ) -> OrderRefundRecord:
        """Process full administrative refund complying with Egyptian Consumer Protection Law 181/2018.

        Citing data-model.md §2.6:
        - Target order must be in 'Paid' status.
        - Reason is mandatory (minimum 5 characters).
        - Amount must equal full order.total_egp (partial refunds forbidden).
        - Only one OrderRefundRecord per order.
        - No external Paymob API calls are made (platform ledger adjustment only).
        """
        if not reason or len(reason.strip()) < 5:
            raise ValidationError("Mandatory refund reason must be at least 5 characters long.")

        with transaction.atomic():
            order = Order.objects.select_for_update().get(pk=order.pk)
            try:
                OrderStateMachine.validate_transition(order.status, OrderStatus.REFUNDED)
            except ValueError as e:
                raise ValidationError(
                    f"Cannot refund order with status '{order.status}'. {e}"
                ) from e

            if OrderRefundRecord.objects.filter(order=order).exists():
                raise ValidationError("Order has already been refunded.")

            # Create refund ledger record
            refund_record = OrderRefundRecord.objects.create(
                order=order,
                amount_egp=order.total_egp,
                reason=reason.strip(),
                refunded_by=staff_user,
                created_at=timezone.now(),
            )

            # Transition order status to terminal Refunded
            order.status = "Refunded"
            order.save(update_fields=["status"])

            # Create immutable audit log entry
            log_admin_mutation(
                user=staff_user,
                ip_address=ip_address,
                action_flag="REFUND",
                content_type="orders.Order",
                object_id=str(order.id),
                object_repr=f"Order {str(order.id)[:8]} - Refunded (EGP {order.total_egp})",
                change_message={
                    "status": "Refunded",
                    "refund_record_id": str(refund_record.id),
                    "amount_egp": str(order.total_egp),
                    "reason": reason.strip(),
                },
            )

            logger.info(
                "Order %s full refund (EGP %s) recorded on platform ledger by staff %s",
                order.id,
                order.total_egp,
                getattr(staff_user, "email", "system"),
            )
            return refund_record
