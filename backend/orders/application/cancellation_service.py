"""Application service for unpaid order cancellation by students.

Citing:
- specs/007-checkout-order-engine/data-model.md §3
- specs/007-checkout-order-engine/contracts/checkout-api.yaml
- specs/007-checkout-order-engine/plan.md §Task 3
"""

from django.contrib.auth.models import AbstractBaseUser
from django.db import transaction

from orders.application.order_query_service import (
    OrderAccessForbiddenError,
    OrderAccessUnauthorizedError,
    OrderNotFoundError,
)
from orders.infrastructure.models import Order
from orders.infrastructure.tokens import GuestOrderTokenService


class InvalidOrderStateTransitionError(Exception):
    """Raised when an order cannot be cancelled because it is not in Pending_Payment state."""

    pass


class OrderCancellationService:
    """Safely transitions an unpaid Pending_Payment order to Cancelled status inside an

    atomic transaction with select_for_update() row locking.
    Strictly restricted to authenticated students (owning student or staff).
    Unauthenticated callers or guests cannot self-service cancel orders per
    spec.md FR-007.11 and research.md §1.4.
    """

    def __init__(self, token_service: GuestOrderTokenService | None = None):
        self.token_service = token_service or GuestOrderTokenService()

    @transaction.atomic
    def cancel_order(
        self,
        order_number: str,
        user: AbstractBaseUser | None = None,
    ) -> Order:
        """Cancel order with row locking and state transition guards.

        Raises:
            OrderAccessUnauthorizedError: If caller is not authenticated (401).
            OrderNotFoundError: If order does not exist (404).
            OrderAccessForbiddenError: If caller does not own the order or is a guest order (403).
            InvalidOrderStateTransitionError: If order is not in Pending_Payment (400).
        """
        # 1. Enforce authentication per FR-007.11, US3/Scenario 8, and Q26
        if not user or not user.is_authenticated:
            raise OrderAccessUnauthorizedError("Authentication required to cancel an order.")

        try:
            order = Order.objects.select_for_update(of=("self",)).get(order_number=order_number)
        except Order.DoesNotExist:
            raise OrderNotFoundError(f"Order '{order_number}' not found.") from None

        # 2. Staff check
        if getattr(user, "is_staff", False):
            pass
        # 3. Student ownership check
        elif order.user is not None:
            if order.user != user:
                raise OrderAccessForbiddenError("You cannot cancel another student's order.")
        else:
            # Order placed as guest - guests cannot self-service cancel per research.md §1.4
            raise OrderAccessForbiddenError(
                "Guest orders cannot be cancelled via self-service. Please contact support."
            )

        # 4. State transition validation: ONLY Pending_Payment can be cancelled
        if order.status != Order.Status.PENDING_PAYMENT:
            raise InvalidOrderStateTransitionError(
                f"Order cannot be cancelled. Current status is '{order.status}'."
            )

        order.status = Order.Status.CANCELLED
        order.save(update_fields=["status"])
        return order
