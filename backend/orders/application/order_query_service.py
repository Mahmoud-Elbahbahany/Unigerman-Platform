"""Application service for secure order retrieval and permission enforcement.

Citing:
- specs/007-checkout-order-engine/contracts/checkout-api.yaml
- specs/007-checkout-order-engine/spec.md (US3)
- specs/007-checkout-order-engine/plan.md §Task 3
"""

from django.contrib.auth.models import AbstractBaseUser

from orders.infrastructure.models import Order


class OrderNotFoundError(Exception):
    """Raised when an order with given order_number does not exist."""

    pass


class OrderAccessForbiddenError(Exception):
    """Raised when an authenticated user attempts to access another user's order (HTTP 403)."""

    pass


class OrderAccessUnauthorizedError(Exception):
    """Raised when caller is unauthenticated (HTTP 401)."""

    pass


class OrderQueryService:
    """Retrieves order with multi-tenant access control for authenticated users."""

    def get_order(
        self,
        order_number: str,
        user: AbstractBaseUser | None = None,
    ) -> Order:
        """Fetch order by order_number and enforce permission checks.

        Raises:
            OrderNotFoundError: If order does not exist (404).
            OrderAccessForbiddenError: If authenticated student accesses another's order (403).
            OrderAccessUnauthorizedError: If unauthenticated caller attempts access (401).
        """
        is_authenticated = bool(user and user.is_authenticated)
        if not is_authenticated:
            raise OrderAccessUnauthorizedError("Authentication is required to view this order.")

        try:
            order = (
                Order.objects.select_related("user")
                .prefetch_related("items__product")
                .get(order_number=order_number)
            )
        except Order.DoesNotExist:
            raise OrderNotFoundError(f"Order '{order_number}' not found.") from None

        # Staff users always have administrative access.
        if getattr(user, "is_staff", False):
            return order

        # The owning student can read their own order.
        if order.user is not None and order.user == user:
            return order

        raise OrderAccessForbiddenError("You do not have permission to view this order.")
