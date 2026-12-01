"""Application service for payment webhook processing, idempotency, and tamper protection.

Citing:
- specs/008-paymob-celery-worker/plan.md §1.2, §7.1, §7.2
- specs/008-paymob-celery-worker/spec.md (US2, US3)
- specs/008-paymob-celery-worker/data-model.md §2.1 & §2.2
- specs/008-paymob-celery-worker/tasks.md (T017)
"""

import logging
from decimal import Decimal
from typing import Any

from django.db import transaction
from django.utils import timezone

from orders.domain.payment_gateway import PaymentGateway
from orders.infrastructure.models import Order, PaymentTransaction

logger = logging.getLogger("unigerman.orders.payment")


class PriceTamperingError(Exception):
    """Raised when webhook amount or currency fails server-side assertion (TM-001)."""

    pass


class OrderNotFoundError(Exception):
    """Raised when matching order cannot be resolved from callback."""

    pass


class PaymentService:
    """Manages transactional payment processing with ACID row-locking and idempotency."""

    def __init__(self, gateway: PaymentGateway | None = None):
        if gateway is not None:
            self.gateway = gateway
        else:
            from orders.infrastructure.gateways.paymob import PaymobGateway

            self.gateway = PaymobGateway()

    def process_webhook(self, payload: dict[str, Any]) -> tuple[bool, str, str]:
        """Execute idempotent webhook processing within atomic transaction.

        Returns:
            tuple of (is_success: bool, message: str, transaction_id: str)
        """
        parsed = self.gateway.process_webhook_payload(payload)
        gateway_tx_id = parsed.gateway_transaction_id

        if not gateway_tx_id:
            logger.warning("Webhook payload missing gateway transaction ID.")
            return False, "Missing transaction ID", ""

        # Fast-path idempotency check prior to taking row lock (TM-003)
        if PaymentTransaction.objects.filter(gateway_transaction_id=gateway_tx_id).exists():
            logger.info(
                "Duplicate callback detected for transaction %s. Committing zero DB changes.",
                gateway_tx_id,
            )
            return True, "Duplicate transaction acknowledged", gateway_tx_id

        order = None
        try:
            with transaction.atomic():
                # Secondary check inside transaction for race-condition prevention
                if PaymentTransaction.objects.filter(gateway_transaction_id=gateway_tx_id).exists():
                    logger.info(
                        "Duplicate callback detected within lock for transaction %s.",
                        gateway_tx_id,
                    )
                    return True, "Duplicate transaction acknowledged", gateway_tx_id

                # Resolve Order
                if parsed.order_number:
                    order = (
                        Order.objects.select_for_update()
                        .filter(order_number=parsed.order_number)
                        .first()
                    )

                # Fallback to special_reference in payload obj if merchant_order_id was unset
                if not order:
                    obj = payload.get("obj", payload) if isinstance(payload, dict) else {}
                    spec_ref = str(obj.get("special_reference") or "")
                    if spec_ref:
                        order = (
                            Order.objects.select_for_update().filter(order_number=spec_ref).first()
                        )

                if not order:
                    logger.error(
                        "Order could not be resolved for payment transaction %s.",
                        gateway_tx_id,
                    )
                    raise OrderNotFoundError(f"Order {parsed.order_number} not found.")

                # Server-Side Price & Currency Tamper Assertions (STRIDE TM-001)
                expected_cents = int(Decimal(str(order.total_egp)) * 100)
                if parsed.currency != "EGP" or parsed.amount_cents != expected_cents:
                    logger.critical(
                        "Price tampering detected for order %s! Expected: %s cents EGP, Received: %s cents %s",
                        order.order_number,
                        expected_cents,
                        parsed.amount_cents,
                        parsed.currency,
                    )
                    raise PriceTamperingError(
                        f"Amount mismatch: expected {expected_cents} cents, received {parsed.amount_cents} cents."
                    )

                # Record PaymentTransaction
                tx_status = "SUCCESS" if parsed.is_success else "FAILED"
                PaymentTransaction.objects.create(
                    order=order,
                    gateway_provider="paymob",
                    gateway_transaction_id=gateway_tx_id,
                    amount_egp=parsed.amount_egp,
                    amount_cents=parsed.amount_cents,
                    currency=parsed.currency,
                    payment_method=parsed.payment_method,
                    masked_pan=parsed.masked_pan,
                    status=tx_status,
                    is_refund=False,
                    raw_payload=payload,
                )

                # Update Order Status (FAILED is strictly terminal per FR-013)
                if parsed.is_success:
                    if order.status == Order.Status.PENDING_PAYMENT:
                        order.status = Order.Status.PAID
                        order.paid_at = parsed.timestamp or timezone.now()
                        order.save(update_fields=["status", "paid_at"])
                        logger.info(
                            "Order %s successfully settled as PAID via transaction %s.",
                            order.order_number,
                            gateway_tx_id,
                        )
                    elif order.status == Order.Status.FAILED:
                        logger.error(
                            "ANOMALY: Late PAID webhook received for terminal FAILED order %s (tx %s). Manual reconciliation required.",
                            order.order_number,
                            gateway_tx_id,
                        )
                        return {
                            "status": "anomaly_terminal_failed",
                            "order_number": order.order_number,
                        }
                    else:
                        return {"status": "ignored_state", "order_number": order.order_number}

                    # Enqueue asynchronous post-payment Celery tasks after commit (US4)
                    order_num = order.order_number

                    def _dispatch_tasks():
                        try:
                            from orders.infrastructure.tasks import (
                                notify_staff_new_paid_order,
                                send_payment_receipt_email,
                            )

                            send_payment_receipt_email.delay(order_num)
                            notify_staff_new_paid_order.delay(order_num)
                        except Exception as exc:
                            logger.error(
                                "Failed to enqueue Celery receipt tasks for order %s: %s",
                                order_num,
                                exc,
                            )

                    transaction.on_commit(_dispatch_tasks)
                else:
                    if order.status == Order.Status.PENDING_PAYMENT:
                        order.status = Order.Status.FAILED
                        order.save(update_fields=["status"])
                        logger.warning(
                            "Order %s updated to FAILED from transaction %s.",
                            order.order_number,
                            gateway_tx_id,
                        )

        except PriceTamperingError:
            if order:
                PaymentTransaction.objects.create(
                    order=order,
                    gateway_provider="paymob",
                    gateway_transaction_id=gateway_tx_id,
                    amount_egp=parsed.amount_egp,
                    amount_cents=parsed.amount_cents,
                    currency=parsed.currency,
                    payment_method=parsed.payment_method,
                    masked_pan=parsed.masked_pan,
                    status="AMOUNT_MISMATCH",
                    is_refund=False,
                    raw_payload=payload,
                )
            raise

        return True, "Transaction processed successfully", gateway_tx_id

        return True, "Transaction processed successfully", gateway_tx_id
