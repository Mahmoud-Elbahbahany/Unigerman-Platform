"""Pure domain state machine governing Order lifecycle transitions.

Adheres strictly to:
- specs/006-staff-admin-2fa/data-model.md §2.4 (Order status state machine)
- Constitution Principle VII: Domain business logic must not import Django, ORM, or DRF
- Constitution Principle IV: Zero client-facing refunds (terminal refund governance)
"""


class OrderStatus:
    DRAFT = "Draft"
    PENDING_PAYMENT = "Pending_Payment"
    PAID = "Paid"
    CANCELLED = "Cancelled"
    FAILED = "Failed"
    EXPIRED = "Expired"
    REFUNDED = "Refunded"


class OrderStateMachine:
    """Pure domain state machine enforcing order status transitions."""

    TERMINAL_STATES: set[str] = {
        OrderStatus.CANCELLED,
        OrderStatus.FAILED,
        OrderStatus.EXPIRED,
        OrderStatus.REFUNDED,
    }

    # Explicit allowed transitions per data-model.md §3
    ALLOWED_TRANSITIONS = {
        (OrderStatus.DRAFT, OrderStatus.PENDING_PAYMENT),
        (OrderStatus.PENDING_PAYMENT, OrderStatus.PAID),
        (OrderStatus.PENDING_PAYMENT, OrderStatus.CANCELLED),
        (OrderStatus.PENDING_PAYMENT, OrderStatus.FAILED),
        (OrderStatus.PENDING_PAYMENT, OrderStatus.EXPIRED),
        (OrderStatus.PAID, OrderStatus.REFUNDED),
    }

    @classmethod
    def can_transition(cls, current_status: str, new_status: str) -> bool:
        """Evaluate whether a status transition is permitted."""
        if current_status in cls.TERMINAL_STATES:
            return False

        return (current_status, new_status) in cls.ALLOWED_TRANSITIONS

    @classmethod
    def validate_transition(cls, current_status: str, new_status: str) -> None:
        """Validate state transition, raising ValueError if forbidden."""
        if current_status in cls.TERMINAL_STATES:
            raise ValueError(
                f"Order is in terminal state '{current_status}' and cannot be transitioned to '{new_status}'."
            )

        if current_status == OrderStatus.PAID and new_status == OrderStatus.CANCELLED:
            raise ValueError(
                "Paid orders cannot be Cancelled; they must be Refunded under Egyptian Consumer Protection Law 181/2018."
            )

        if not cls.can_transition(current_status, new_status):
            raise ValueError(
                f"Invalid status transition from '{current_status}' to '{new_status}'."
            )

    @classmethod
    def is_terminal(cls, status: str) -> bool:
        """Check if a state is terminal."""
        return status in cls.TERMINAL_STATES
