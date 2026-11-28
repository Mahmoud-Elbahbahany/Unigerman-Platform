"""Application service consolidating order retrieval and cancellation.

Acts as a high-level facade over OrderQueryService and OrderCancellationService
adhering to Clean Architecture and specs/007-checkout-order-engine/plan.md §Task 3.
"""

from django.contrib.auth.models import AbstractBaseUser

from orders.application.cancellation_service import OrderCancellationService
from orders.application.order_query_service import OrderQueryService
from orders.infrastructure.models import Order


class OrderService:
    """Consolidated facade service for order inspection and cancellation operations."""

    def __init__(
        self,
        query_service: OrderQueryService | None = None,
        cancellation_service: OrderCancellationService | None = None,
    ):
        self.query_service = query_service or OrderQueryService()
        self.cancellation_service = cancellation_service or OrderCancellationService()

    def get_order_detail(
        self,
        order_number: str,
        user: AbstractBaseUser | None = None,
        guest_token: str | None = None,
    ) -> Order:
        """Retrieve order details with student ownership or guest token validation."""
        return self.query_service.get_order(
            order_number=order_number,
            user=user,
            guest_token=guest_token,
        )

    def cancel_order(
        self,
        order_number: str,
        user: AbstractBaseUser | None = None,
    ) -> Order:
        """Cancel unpaid order with student ownership verification and row locking."""
        return self.cancellation_service.cancel_order(
            order_number=order_number,
            user=user,
        )
