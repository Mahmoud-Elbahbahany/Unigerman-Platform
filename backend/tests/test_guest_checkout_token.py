"""Automated tests for guest checkout token issuance and student account association.

Citing:
- specs/007-checkout-order-engine/spec.md (US4: SC-004, BRL-003)
- specs/007-checkout-order-engine/data-model.md §4.1 (GuestOrderToken)
- specs/007-checkout-order-engine/contracts/checkout-api.yaml
"""

from decimal import Decimal

import pytest
from django.contrib.auth import get_user_model

from catalog.models import Category, Product
from orders.infrastructure.models import Order
from orders.infrastructure.tokens import GuestOrderTokenService

User = get_user_model()


@pytest.fixture
def product(db):
    category = Category.objects.create(
        id="general-edu",
        name_en="General Educational Services",
        name_ar="خدمات تعليمية عامة",
    )
    return Product.objects.create(
        id="55555555-5555-5555-5555-555555555555",
        title_en="General Consultation",
        title_ar="استشارة عامة",
        slug="general-consultation",
        description_en="General consulting",
        description_ar="استشارة عامة",
        category=category,
        price_egp=Decimal("1000.00"),
        is_active=True,
    )


@pytest.fixture
def student(db):
    return User.objects.create_user(
        email="enrolled.student@unigerman.edu",
        password="ValidPassword123!",
        is_active=True,
    )


@pytest.fixture
def checkout_payload(product):
    return {
        "customerFirstName": "Nour",
        "customerLastName": "Salem",
        "customerEmail": "nour@example.com",
        "customerPhone": "01234567890",
        "billingAddress": "45 Al-Ahram Street, Giza",
        "billingCountry": "Egypt",
        "termsAgreed": True,
        "items": [
            {
                "productId": str(product.id),
                "quantity": 1,
            }
        ],
    }


@pytest.mark.django_db
def test_guest_checkout_creates_null_user_and_issues_token(client, checkout_payload):
    response = client.post(
        "/api/v1/checkout/",
        data=checkout_payload,
        content_type="application/json",
    )
    assert response.status_code == 201
    data = response.json()

    guest_token = data.get("guestOrderToken")
    assert guest_token is not None
    assert isinstance(guest_token, str)
    assert len(guest_token) > 20

    order = Order.objects.get(order_number=data["orderNumber"])
    assert order.user is None
    assert order.customer_email == "nour@example.com"

    # Verify cryptographic signature
    token_service = GuestOrderTokenService()
    payload = token_service.unsign_token(guest_token)
    assert payload["order_number"] == order.order_number
    assert payload["email"] == "nour@example.com"
    assert token_service.verify_token(guest_token, order.order_number) is True


@pytest.mark.django_db
def test_authenticated_student_associates_user_without_guest_token(
    client, student, checkout_payload
):
    client.force_login(student)
    response = client.post(
        "/api/v1/checkout/",
        data=checkout_payload,
        content_type="application/json",
    )
    assert response.status_code == 201
    data = response.json()

    assert data.get("guestOrderToken") is None

    order = Order.objects.get(order_number=data["orderNumber"])
    assert order.user == student


@pytest.mark.django_db
def test_guest_token_expired_and_tampered_rejection():
    token_service = GuestOrderTokenService()
    token = token_service.generate_token("UG-20261128-TEST1234", "test@example.com")

    # Verification passes within 24h
    assert token_service.verify_token(token, "UG-20261128-TEST1234", max_age=86400) is True

    # Verification fails on wrong order number
    assert token_service.verify_token(token, "UG-20261128-OTHER999", max_age=86400) is False

    # Verification fails on expired token (max_age=-1 forces immediate expiration)
    assert token_service.verify_token(token, "UG-20261128-TEST1234", max_age=-1) is False

    # Tampered signature fails
    tampered = token[:-5] + "XXXXX"
    assert token_service.verify_token(tampered, "UG-20261128-TEST1234") is False
