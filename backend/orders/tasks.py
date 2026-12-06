"""Celery autodiscovery task re-exports for orders application.

Citing specs/008-paymob-celery-worker/plan.md §10.
"""

from orders.infrastructure.tasks import (
    expire_stale_refund_attempts,
    notify_staff_new_paid_order,
    reconcile_pending_orders,
    send_order_cancelled_email,
    send_order_refund_email,
    send_payment_receipt_email,
)

__all__ = [
    "send_payment_receipt_email",
    "notify_staff_new_paid_order",
    "reconcile_pending_orders",
    "send_order_refund_email",
    "send_order_cancelled_email",
    "expire_stale_refund_attempts",
]
