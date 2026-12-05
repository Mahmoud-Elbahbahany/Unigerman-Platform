"""Public read-only application queries for Student & Staff dashboards and health checks.

Adheres to Constitution Principle VII (Modular Monolith): external modules call
these functions instead of importing Order ORM models directly.
"""

from datetime import timedelta
from typing import Any

from django.db.models import Count
from django.utils import timezone

from orders.infrastructure.models import Order


def get_student_orders_summary(user_id: Any, limit: int = 20) -> list[dict[str, Any]]:
    """Return latest `limit` (default 20) orders for the given authenticated student."""
    qs = Order.objects.filter(user_id=user_id).order_by("-created_at")[:limit]
    results: list[dict[str, Any]] = []
    for order in qs:
        is_paid = order.status == Order.Status.PAID
        is_pending = order.status == Order.Status.PENDING_PAYMENT
        results.append(
            {
                "id": str(order.id),
                "reference": order.order_number,
                "status": order.status,
                "total_egp": f"{order.total_egp:.2f}",
                "created_at": order.created_at.isoformat(),
                "invoice_url": f"/api/v1/orders/{order.order_number}/" if is_paid else None,
                "can_retry_payment": is_pending,
            }
        )
    return results


def get_staff_order_queue_summary(recent_limit: int = 10) -> dict[str, Any]:
    """Return status counts and recent orders for StaffOTPAdminSite operations panel."""
    counts_qs = Order.objects.values("status").annotate(count=Count("id"))
    counts = {row["status"]: row["count"] for row in counts_qs}
    recent = list(
        Order.objects.order_by("-created_at")[:recent_limit].values(
            "id", "order_number", "customer_email", "status", "total_egp", "created_at"
        )
    )
    return {
        "pending_payment_count": counts.get(Order.Status.PENDING_PAYMENT, 0),
        "paid_count": counts.get(Order.Status.PAID, 0),
        "refunded_count": counts.get(Order.Status.REFUNDED, 0),
        "recent_orders": recent,
    }


def get_stale_pending_orders_count(hours: int = 24) -> int:
    """Count Pending_Payment orders older than `hours` for Superuser reconciliation health."""
    cutoff = timezone.now() - timedelta(hours=hours)
    return Order.objects.filter(
        status=Order.Status.PENDING_PAYMENT,
        created_at__lt=cutoff,
    ).count()
