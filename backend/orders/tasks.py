"""Celery autodiscovery task re-exports for orders application.

Citing specs/008-paymob-celery-worker/plan.md §10.
"""

from orders.infrastructure.tasks import (
    notify_staff_new_paid_order,
    reconcile_pending_orders,
    send_payment_receipt_email,
)

__all__ = [
    "send_payment_receipt_email",
    "notify_staff_new_paid_order",
    "reconcile_pending_orders",
]
