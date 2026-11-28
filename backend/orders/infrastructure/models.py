"""Orders and payment engine ORM models adhering to UniGerman Constitution Principles I, III, IV, VII.

Citing:
- specs/006-staff-admin-2fa/data-model.md §2.4 (Order)
- specs/006-staff-admin-2fa/data-model.md §2.5 (OrderItem)
- specs/006-staff-admin-2fa/data-model.md §2.6 (OrderRefundRecord)
- specs/007-checkout-order-engine/data-model.md §2.1 & §2.2
"""

import uuid
from decimal import Decimal

from django.conf import settings
from django.db import models
from django.utils import timezone


class Order(models.Model):
    """Domain order model representing consultation and educational service bookings.

    Citing specs/007-checkout-order-engine/data-model.md §2.1:
    - Order.id: UUID primary key.
    - Order.order_number: Unique Base32 order reference UG-YYYYMMDD-XXXXXXXX.
    - Order.user: Enrolled student account reference (nullable on guest or student deletion).
    - Order.status: Order lifecycle status choices (Pending_Payment default).
    - Order.total_egp: Total amount in Egyptian Pounds NUMERIC(10, 2) >= 0.
    - Order.customer_first_name: First name of applicant (2-50 chars).
    - Order.customer_last_name: Last name of applicant (2-50 chars).
    - Order.customer_email: Contact email address.
    - Order.customer_phone: Contact phone number (+201...).
    - Order.billing_name: Customer billing name (for backward compatibility).
    - Order.billing_address: Customer billing physical address.
    - Order.billing_country: Customer billing country (default Egypt).
    - Order.terms_agreed: Affirmative legal consent flag under Law 181/2018.
    - Order.created_at: Placement timestamp.
    - Order.paid_at: Payment webhook timestamp.
    """

    class Status(models.TextChoices):
        DRAFT = "Draft", "Draft"
        PENDING_PAYMENT = "Pending_Payment", "Pending Payment"
        PAID = "Paid", "Paid"
        CANCELLED = "Cancelled", "Cancelled"
        FAILED = "Failed", "Failed"
        REFUNDED = "Refunded", "Refunded"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    order_number = models.CharField(
        max_length=32,
        unique=True,
        db_index=True,
        help_text="Unique collision-resistant order identifier UG-YYYYMMDD-XXXXXXXX.",
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="orders",
        help_text="Enrolled student account (set to null if guest order or user deleted).",
    )
    status = models.CharField(
        max_length=32,
        choices=Status.choices,
        default=Status.PENDING_PAYMENT,
        db_index=True,
        help_text="Lifecycle state of the order.",
    )
    total_egp = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal("0.00"),
        help_text="Total order amount in Egyptian Pounds (EGP) NUMERIC(10, 2).",
    )
    customer_first_name = models.CharField(
        max_length=50,
        blank=True,
        default="",
        help_text="Customer first name (2-50 chars).",
    )
    customer_last_name = models.CharField(
        max_length=50,
        blank=True,
        default="",
        help_text="Customer last name (2-50 chars).",
    )
    customer_email = models.EmailField(
        max_length=254,
        blank=True,
        default="",
        help_text="Customer contact email.",
    )
    customer_phone = models.CharField(
        max_length=32,
        blank=True,
        default="",
        help_text="Customer phone number in E.164 format (+201...).",
    )
    billing_name = models.CharField(
        max_length=255,
        blank=True,
        default="",
        help_text="Customer billing contact name.",
    )
    billing_address = models.TextField(
        blank=True,
        default="",
        help_text="Customer billing physical address.",
    )
    billing_country = models.CharField(
        max_length=64,
        default="Egypt",
        help_text="Customer billing country.",
    )
    terms_agreed = models.BooleanField(
        default=False,
        help_text="Affirmative consumer consent flag under Law 181/2018.",
    )
    created_at = models.DateTimeField(
        default=timezone.now,
        db_index=True,
        help_text="Order placement timestamp.",
    )
    paid_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Timestamp when payment webhook committed order as Paid.",
    )

    class Meta:
        db_table = "orders_order"
        ordering = ["-created_at"]
        verbose_name = "Order"
        verbose_name_plural = "Orders"
        constraints = [
            models.CheckConstraint(
                condition=models.Q(total_egp__gte=Decimal("0.00")),
                name="chk_order_total_non_negative",
            )
        ]
        indexes = [
            models.Index(fields=["status", "-created_at"], name="idx_orders_status_created"),
            models.Index(fields=["user", "-created_at"], name="idx_orders_user_created"),
            models.Index(fields=["order_number"], name="idx_orders_order_number"),
        ]

    def __str__(self):
        return (
            f"Order {self.order_number or str(self.id)[:8]} - {self.status} (EGP {self.total_egp})"
        )

    @property
    def can_be_cancelled(self) -> bool:
        """Only unpaid orders can be cancelled."""
        return self.status == self.Status.PENDING_PAYMENT

    @property
    def can_be_refunded(self) -> bool:
        """Only completed paid orders can be refunded."""
        return self.status == self.Status.PAID


class OrderItem(models.Model):
    """Line item within an educational service order.

    Citing specs/007-checkout-order-engine/data-model.md §2.2:
    - OrderItem.id: UUID primary key.
    - OrderItem.order: Owning order foreign reference.
    - OrderItem.product: Referenced catalog service (PROTECT).
    - OrderItem.quantity: Item quantity 1 <= quantity <= 10.
    - OrderItem.unit_price_egp: Line item price at booking time NUMERIC(10, 2) >= 0.
    - OrderItem.line_total_egp: Computed line total NUMERIC(10, 2) >= 0.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    order = models.ForeignKey(
        Order,
        on_delete=models.CASCADE,
        related_name="items",
        help_text="Owning order.",
    )
    product = models.ForeignKey(
        "catalog.Product",
        on_delete=models.PROTECT,
        related_name="order_items",
        help_text="Referenced educational service product.",
    )
    quantity = models.PositiveIntegerField(
        default=1,
        help_text="Booked quantity (1-10).",
    )
    unit_price_egp = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        help_text="Historical unit price in Egyptian Pounds NUMERIC(10, 2).",
    )
    line_total_egp = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal("0.00"),
        help_text="Recalculated line total NUMERIC(10, 2) >= 0.",
    )

    class Meta:
        db_table = "orders_order_item"
        verbose_name = "Order Item"
        verbose_name_plural = "Order Items"
        constraints = [
            models.CheckConstraint(
                condition=models.Q(quantity__gte=1) & models.Q(quantity__lte=10),
                name="chk_order_item_quantity_range",
            ),
            models.CheckConstraint(
                condition=models.Q(unit_price_egp__gte=Decimal("0.00")),
                name="chk_order_item_price_non_negative",
            ),
            models.CheckConstraint(
                condition=models.Q(line_total_egp__gte=Decimal("0.00")),
                name="chk_order_item_line_total_non_negative",
            ),
        ]

    def __str__(self):
        return f"{self.quantity}x {self.product.title_en} (EGP {self.unit_price_egp})"


class OrderRefundRecord(models.Model):
    """Administrative platform ledger refund record under Egyptian Consumer Protection Law 181/2018.

    Citing data-model.md §2.6:
    - OrderRefundRecord.id: UUID primary key.
    - OrderRefundRecord.order: OneToOne target order reference.
    - OrderRefundRecord.amount_egp: Refunded amount matching full order total.
    - OrderRefundRecord.reason: Administrative reason text.
    - OrderRefundRecord.refunded_by: Authorizing staff user.
    - OrderRefundRecord.created_at: Execution timestamp in Africa/Cairo context.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    order = models.OneToOneField(
        Order,
        on_delete=models.PROTECT,
        related_name="refund_record",
        help_text="Target order refunded under Law 181/2018.",
    )
    amount_egp = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        help_text="Refunded amount in EGP (must equal full order total).",
    )
    reason = models.TextField(
        help_text="Mandatory administrative justification for issuing refund.",
    )
    settlement_type = models.CharField(
        max_length=32,
        default="ledger",
        help_text="Forward-compatible settlement mechanism tag (ledger, paymob).",
    )
    refunded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="authorized_refunds",
        help_text="Staff administrator who authorized the refund.",
    )
    created_at = models.DateTimeField(
        default=timezone.now,
        db_index=True,
        help_text="Timestamp of refund execution recorded in Africa/Cairo context.",
    )

    class Meta:
        db_table = "orders_refund_record"
        ordering = ["-created_at"]
        verbose_name = "Order Refund Record"
        verbose_name_plural = "Order Refund Records"

    def __str__(self):
        return f"Refund for Order {str(self.order_id)[:8]} (EGP {self.amount_egp})"
