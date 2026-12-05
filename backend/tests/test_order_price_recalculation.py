"""Integration tests for STRIDE TM-001 price tampering prevention & server-side recalculation.

Citing:
- specs/007-checkout-order-engine/spec.md (US2: SC-002, BRL-001)
- specs/007-checkout-order-engine/research.md §1 (TM-001 mitigation)
- specs/007-checkout-order-engine/contracts/checkout-api.yaml
"""

from decimal import Decimal

import pytest
from django.contrib.auth import get_user_model

from catalog.models import Category, Product
from orders.infrastructure.models import Order

User = get_user_model()


@pytest.fixture
def client(db):
    from django.test import Client

    user = User.objects.create_user(
        email="recalc.student@unigerman.edu",
        password="ValidPassword123!",
        full_name="Recalc Student",
    )
    c = Client()
    c.force_login(user)
    return c


@pytest.fixture
def catalog_products(db):
    category = Category.objects.create(
        id="visa-packages",
        name_en="Visa Packages",
        name_ar="باقات التأشيرة",
    )
    product_a = Product.objects.create(
        id="11111111-1111-1111-1111-111111111111",
        title_en="Package A",
        title_ar="باقة أ",
        slug="package-a",
        description_en="Description A",
        description_ar="وصف أ",
        category=category,
        price_egp=Decimal("4500.50"),
        is_active=True,
    )
    product_b = Product.objects.create(
        id="22222222-2222-2222-2222-222222222222",
        title_en="Package B",
        title_ar="باقة ب",
        slug="package-b",
        description_en="Description B",
        description_ar="وصف ب",
        category=category,
        price_egp=Decimal("1200.00"),
        is_active=True,
    )
    inactive_product = Product.objects.create(
        id="33333333-3333-3333-3333-333333333333",
        title_en="Inactive Package",
        title_ar="باقة معطلة",
        slug="inactive-package",
        description_en="Inactive",
        description_ar="معطلة",
        category=category,
        price_egp=Decimal("500.00"),
        is_active=False,
    )
    return {
        "a": product_a,
        "b": product_b,
        "inactive": inactive_product,
    }


@pytest.mark.django_db
def test_price_tampering_ignored_server_recalculates_from_db(client, catalog_products):
    """Mitigate STRIDE TM-001: Client sends 1.00 EGP or manipulated price in payload.

    Server ignores client prices and recalculates strictly against database NUMERIC(10, 2).
    """
    tampered_payload = {
        "customerFirstName": "Ahmed",
        "customerLastName": "Hassan",
        "customerEmail": "ahmed@example.com",
        "customerPhone": "01098765432",
        "billingAddress": "15 Nile Corniche, Maadi, Cairo",
        "billingCountry": "Egypt",
        "termsAgreed": True,
        "items": [
            {
                "productId": str(catalog_products["a"].id),
                "quantity": 2,
                "price": "1.00",  # Tampered field attempted by attacker
                "total": "2.00",
            },
            {
                "productId": str(catalog_products["b"].id),
                "quantity": 3,
                "unitPriceEgp": "0.50",  # Alternate tamper attempt
            },
        ],
    }

    response = client.post(
        "/api/v1/checkout/",
        data=tampered_payload,
        content_type="application/json",
    )

    assert response.status_code == 201
    data = response.json()

    # Recalculated total: 4500.50 * 2 (9001.00) + 1200.00 * 3 (3600.00) = 12601.00
    expected_total = Decimal("12601.00")
    assert data["totalAmountEgp"] == "12601.00"

    order = Order.objects.get(order_number=data["orderNumber"])
    assert order.total_egp == expected_total

    items = list(order.items.order_by("unit_price_egp"))
    # Item B: unit 1200.00, qty 3, line_total 3600.00
    assert str(items[0].product_id) == str(catalog_products["b"].id)
    assert items[0].unit_price_egp == Decimal("1200.00")
    assert items[0].quantity == 3
    assert items[0].line_total_egp == Decimal("3600.00")

    # Item A: unit 4500.50, qty 2, line_total 9001.00
    assert str(items[1].product_id) == str(catalog_products["a"].id)
    assert items[1].unit_price_egp == Decimal("4500.50")
    assert items[1].quantity == 2
    assert items[1].line_total_egp == Decimal("9001.00")


@pytest.mark.django_db
def test_checkout_aborts_on_inactive_catalog_item(client, catalog_products):
    payload = {
        "customerFirstName": "Ahmed",
        "customerLastName": "Hassan",
        "customerEmail": "ahmed@example.com",
        "customerPhone": "01098765432",
        "billingAddress": "15 Nile Corniche, Maadi, Cairo",
        "billingCountry": "Egypt",
        "termsAgreed": True,
        "items": [
            {
                "productId": str(catalog_products["inactive"].id),
                "quantity": 1,
            }
        ],
    }

    response = client.post(
        "/api/v1/checkout/",
        data=payload,
        content_type="application/json",
    )

    assert response.status_code == 400
    assert "not available" in response.json().get("error", "").lower()
    assert Order.objects.count() == 0


@pytest.mark.django_db
def test_checkout_aborts_on_nonexistent_product_uuid(client):
    payload = {
        "customerFirstName": "Ahmed",
        "customerLastName": "Hassan",
        "customerEmail": "ahmed@example.com",
        "customerPhone": "01098765432",
        "billingAddress": "15 Nile Corniche, Maadi, Cairo",
        "billingCountry": "Egypt",
        "termsAgreed": True,
        "items": [
            {
                "productId": "99999999-9999-9999-9999-999999999999",
                "quantity": 1,
            }
        ],
    }

    response = client.post(
        "/api/v1/checkout/",
        data=payload,
        content_type="application/json",
    )

    assert response.status_code == 400
    assert "not available" in response.json().get("error", "").lower()
    assert Order.objects.count() == 0
