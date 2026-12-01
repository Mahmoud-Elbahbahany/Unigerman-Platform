"""Application service for secure order retrieval and permission enforcement.

Citing:
- specs/007-checkout-order-engine/contracts/checkout-api.yaml
- specs/007-checkout-order-engine/spec.md (US3)
- specs/007-checkout-order-engine/plan.md §Task 3
"""

from django.contrib.auth.models import AbstractBaseUser

from orders.infrastructure.models import Order
from orders.infrastructure.tokens import GuestOrderTokenService


class OrderNotFoundError(Exception):
    """Raised when an order with given order_number does not exist."""

    pass


class OrderAccessForbiddenError(Exception):
    """Raised when an authenticated user attempts to access another user's order (HTTP 403)."""

    pass


class OrderAccessUnauthorizedError(Exception):
    """Raised when caller is unauthenticated and lacks a valid signed guest token (HTTP 401)."""

    pass


class OrderQueryService:
    """Retrieves order with multi-tenant access control and cryptographic guest token validation."""

    def __init__(self, token_service: GuestOrderTokenService | None = None):
        self.token_service = token_service or GuestOrderTokenService()

    def get_order(
        self,
        order_number: str,
        user: AbstractBaseUser | None = None,
        guest_token: str | None = None,
    ) -> Order:
        """Fetch order by order_number and enforce permission checks.

        Raises:
            OrderNotFoundError: If order does not exist (404).
            OrderAccessForbiddenError: If authenticated student accesses another's order (403).
            OrderAccessUnauthorizedError: If unauthenticated caller lacks valid guest token (401).
        """
        try:
            order = (
                Order.objects.select_related("user")
                .prefetch_related("items__product")
                .get(order_number=order_number)
            )
        except Order.DoesNotExist:
            raise OrderNotFoundError(f"Order '{order_number}' not found.") from None

        is_authenticated = bool(user and user.is_authenticated)

        # Staff users always have administrative access.
        if is_authenticated and getattr(user, "is_staff", False):
            return order

        # The owning student can read the order without a guest token.
        if is_authenticated and order.user is not None and order.user == user:
            return order

        # A valid guest token is its own credential, including when another account is logged in.
        if guest_token and self.token_service.verify_token(guest_token, order_number):
            return order

        if is_authenticated and order.user is not None:
            raise OrderAccessForbiddenError("You do not have permission to view this order.")

        raise OrderAccessUnauthorizedError(
            "Authentication or valid guest order token is required to view this order."
        )
