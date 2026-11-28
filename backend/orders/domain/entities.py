"""Pure domain entities for the Orders subsystem.

Adheres strictly to:
- Constitution Principle I: Exact monetary integrity using Decimal
- Constitution Principle VII: Clean Architecture (no Django, ORM, or DRF imports)
- specs/007-checkout-order-engine/data-model.md §1 & §2
"""

from dataclasses import dataclass, field
from datetime import datetime
from decimal import Decimal
from uuid import UUID

from .state_machine import OrderStatus


@dataclass(frozen=True)
class DomainOrderItem:
    """Pure domain entity representing an individual item within an educational booking."""

    id: UUID
    order_id: UUID
    product_id: UUID
    quantity: int
    unit_price_egp: Decimal
    line_total_egp: Decimal

    def __post_init__(self) -> None:
        if self.quantity < 1 or self.quantity > 10:
            raise ValueError(f"OrderItem quantity must be between 1 and 10, got {self.quantity}")
        if self.unit_price_egp < Decimal("0.00"):
            raise ValueError(
                f"OrderItem unit_price_egp cannot be negative, got {self.unit_price_egp}"
            )
        if self.line_total_egp < Decimal("0.00"):
            raise ValueError(
                f"OrderItem line_total_egp cannot be negative, got {self.line_total_egp}"
            )


@dataclass
class DomainOrder:
    """Pure domain entity representing an educational booking order."""

    id: UUID
    order_number: str
    status: str
    total_egp: Decimal
    customer_first_name: str
    customer_last_name: str
    customer_email: str
    customer_phone: str
    billing_address: str
    billing_country: str = "Egypt"
    terms_agreed: bool = False
    user_id: UUID | None = None
    created_at: datetime | None = None
    paid_at: datetime | None = None
    items: list[DomainOrderItem] = field(default_factory=list)

    def __post_init__(self) -> None:
        if self.total_egp < Decimal("0.00"):
            raise ValueError(f"Order total_egp cannot be negative, got {self.total_egp}")
        if not self.terms_agreed:
            raise ValueError(
                "Affirmative statutory consent (terms_agreed=True) is mandatory under Law 181/2018"
            )
        if self.billing_country != "Egypt":
            raise ValueError(
                f"Only 'Egypt' is supported for billingCountry in v1, got '{self.billing_country}'"
            )

    @property
    def can_be_cancelled(self) -> bool:
        """Only unpaid orders can be cancelled."""
        return self.status == OrderStatus.PENDING_PAYMENT

    @property
    def can_be_refunded(self) -> bool:
        """Only completed paid orders can be refunded by staff."""
        return self.status == OrderStatus.PAID
