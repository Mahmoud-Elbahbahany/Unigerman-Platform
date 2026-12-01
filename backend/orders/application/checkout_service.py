"""Application service for checkout processing and server-side price recalculation.

Citing:
- specs/007-checkout-order-engine/plan.md §Task 3
- specs/007-checkout-order-engine/data-model.md §2.1 & §2.2
- specs/007-checkout-order-engine/spec.md (US1, US2, US4)
"""

import uuid
from decimal import Decimal
from typing import Any

from django.core.exceptions import ValidationError
from django.db import transaction

from catalog.models import Product
from orders.application.order_number_generator import OrderNumberGenerator
from orders.infrastructure.models import Order, OrderItem
from orders.infrastructure.tokens import GuestOrderTokenService


class ProductNotAvailableError(Exception):
    """Raised when a requested product is not found or inactive."""

    pass


class CheckoutService:
    """Orchestrates order placement with strict server-side price recalculation directly

    from PostgreSQL NUMERIC(10, 2) columns, mitigating STRIDE TM-001 price tampering.
    """

    def __init__(
        self,
        token_service: GuestOrderTokenService | None = None,
        order_number_gen: OrderNumberGenerator | None = None,
        payment_gateway: Any | None = None,
    ):
        self.token_service = token_service or GuestOrderTokenService()
        self.order_number_gen = order_number_gen or OrderNumberGenerator()
        if payment_gateway is not None:
            self.payment_gateway = payment_gateway
        else:
            from orders.infrastructure.gateways.paymob import PaymobGateway

            self.payment_gateway = PaymobGateway()

    def process_checkout(
        self,
        customer_first_name: str,
        customer_last_name: str,
        customer_email: str,
        customer_phone: str,
        billing_address: str,
        billing_country: str,
        terms_agreed: bool,
        items_data: list[dict[str, Any]],
        user: Any | None = None,
        locale: str = "ar",
    ) -> dict[str, Any]:
        """Execute checkout committing Order/OrderItems before external Paymob HTTP call."""
        if not terms_agreed:
            raise ValidationError("You must affirmatively agree to the terms and refund policy.")

        if billing_country.strip().lower() != "egypt":
            raise ValidationError("Only Egypt is supported as billing country.")

        if not items_data:
            raise ValidationError("Cart cannot be empty.")

        if len(items_data) > 20:
            raise ValidationError("A single order cannot contain more than 20 line items.")

        # Extract product UUIDs and aggregate requested quantities
        requested_items: dict[uuid.UUID, int] = {}
        for item in items_data:
            p_id = item.get("productId") or item.get("product_id")
            if isinstance(p_id, str):
                p_id = uuid.UUID(p_id)
            qty = int(item.get("quantity", 1))
            if qty < 1 or qty > 10:
                raise ValidationError("Quantity must be between 1 and 10.")
            requested_items[p_id] = requested_items.get(p_id, 0) + qty
            if requested_items[p_id] > 10:
                raise ValidationError("Total quantity per product cannot exceed 10.")

        with transaction.atomic():
            # Load catalog products
            product_ids = list(requested_items.keys())
            products = {p.id: p for p in Product.objects.filter(id__in=product_ids)}

            # Validate existence and active status
            for pid, _qty in requested_items.items():
                product = products.get(pid)
                if not product:
                    raise ProductNotAvailableError(f"Product {pid} was not found.")
                if not product.is_active:
                    raise ProductNotAvailableError(
                        f"Product '{product.title_en}' is currently inactive."
                    )

            # Recalculate totals directly from PostgreSQL product.price_egp
            calculated_order_items = []
            total_egp = Decimal("0.00")

            for pid, qty in requested_items.items():
                product = products[pid]
                unit_price = product.price_egp
                line_total = unit_price * qty
                total_egp += line_total
                calculated_order_items.append(
                    {
                        "product": product,
                        "quantity": qty,
                        "unit_price_egp": unit_price,
                        "line_total_egp": line_total,
                    }
                )

            # Generate unique order number
            order_number = self.order_number_gen.generate_unique_order_number()

            # Determine user linking
            authenticated_user = user if (user and user.is_authenticated) else None

            # Create Order
            billing_name = f"{customer_first_name.strip()} {customer_last_name.strip()}".strip()
            order_locale = locale if locale in ("ar", "en") else "ar"
            order = Order.objects.create(
                order_number=order_number,
                user=authenticated_user,
                status=Order.Status.PENDING_PAYMENT,
                total_egp=total_egp,
                customer_first_name=customer_first_name.strip(),
                customer_last_name=customer_last_name.strip(),
                customer_email=customer_email.strip(),
                customer_phone=customer_phone.strip(),
                billing_name=billing_name,
                billing_address=billing_address.strip(),
                billing_country="Egypt",
                terms_agreed=True,
                locale=order_locale,
            )

            # Create OrderItems
            for item_info in calculated_order_items:
                OrderItem.objects.create(
                    order=order,
                    product=item_info["product"],
                    quantity=item_info["quantity"],
                    unit_price_egp=item_info["unit_price_egp"],
                    line_total_egp=item_info["line_total_egp"],
                )

            # Issue guest token if guest order
            guest_order_token = None
            if authenticated_user is None:
                guest_order_token = self.token_service.generate_token(
                    order_number=order.order_number,
                    email=order.customer_email,
                )

        # Obtain Paymob Intention checkout URL OUTSIDE transaction.atomic() (CRIT-06, EGM M-09)
        try:
            payment_result = self.payment_gateway.create_intention(order)
        except Exception:
            Order.objects.filter(pk=order.pk, status=Order.Status.PENDING_PAYMENT).update(
                status=Order.Status.FAILED
            )
            raise

        if payment_result.intention_id:
            Order.objects.filter(pk=order.pk).update(
                payment_intention_id=payment_result.intention_id
            )
            order.payment_intention_id = payment_result.intention_id

        payment_url = payment_result.checkout_url or ""

        return {
            "orderNumber": order.order_number,
            "paymentUrl": payment_url,
            "totalAmountEgp": f"{order.total_egp:.2f}",
            "guestOrderToken": guest_order_token,
        }
