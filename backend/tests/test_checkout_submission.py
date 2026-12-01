"""Integration tests for checkout submission and affirmative consent under Law 181/2018.

Citing:
- specs/007-checkout-order-engine/contracts/checkout-api.yaml
- specs/007-checkout-order-engine/spec.md (US1)
- specs/007-checkout-order-engine/tasks.md (T010)
"""

from decimal import Decimal

import pytest
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError

from catalog.models import Category, Product
from orders.infrastructure.models import Order
from orders.infrastructure.views import checkout_error_message

User = get_user_model()


@pytest.fixture
def active_product(db):
    category = Category.objects.create(
        id="visa-assistance",
        name_en="Visa Assistance",
        name_ar="المساعدة في التأشيرة",
    )
    return Product.objects.create(
        title_en="German Student Visa Consultation",
        title_ar="استشارة تأشيرة الدراسة الألمانية",
        slug="german-student-visa-consultation",
        description_en="Expert consultation for German study visa applicants.",
        description_ar="استشارة متخصصة لمقدمي طلبات تأشيرة الدراسة في ألمانيا.",
        category=category,
        price_egp=Decimal("1500.00"),
        is_active=True,
    )


@pytest.fixture
def inactive_product(db):
    category = Category.objects.create(
        id="archived-services",
        name_en="Archived Services",
        name_ar="خدمات مؤرشفة",
    )
    return Product.objects.create(
        title_en="Archived Package",
        title_ar="باقة مؤرشفة",
        slug="archived-package",
        description_en="Archived service no longer available.",
        description_ar="خدمة مؤرشفة غير متوفرة.",
        category=category,
        price_egp=Decimal("999.00"),
        is_active=False,
    )


@pytest.fixture
def student_user(db):
    return User.objects.create_user(
        email="student@unigerman.edu",
        password="SecureStudentPass123!",
        is_active=True,
    )


@pytest.fixture
def valid_checkout_payload(active_product):
    return {
        "customerFirstName": "Karim",
        "customerLastName": "El-Sayed",
        "customerEmail": "karim@example.com",
        "customerPhone": "+201001234567",
        "billingAddress": "123 El-Tahrir Street, Dokki, Giza",
        "billingCountry": "Egypt",
        "termsAgreed": True,
        "items": [
            {
                "productId": str(active_product.id),
                "quantity": 2,
            }
        ],
    }


@pytest.mark.django_db
def test_guest_checkout_submission_success(client, valid_checkout_payload, active_product):
    response = client.post(
        "/api/v1/checkout/",
        data=valid_checkout_payload,
        content_type="application/json",
    )
    assert response.status_code == 201
    data = response.json()
    assert "orderNumber" in data
    assert data["orderNumber"].startswith("UG-")
    assert data["totalAmountEgp"] == "3000.00"
    assert "guestOrderToken" in data
    assert data["paymentUrl"] is not None

    # Verify database persistence
    order = Order.objects.get(order_number=data["orderNumber"])
    assert order.user is None
    assert order.customer_first_name == "Karim"
    assert order.customer_last_name == "El-Sayed"
    assert order.customer_email == "karim@example.com"
    assert order.customer_phone == "+201001234567"
    assert order.billing_address == "123 El-Tahrir Street, Dokki, Giza"
    assert order.billing_country == "Egypt"
    assert order.terms_agreed is True
    assert order.status == Order.Status.PENDING_PAYMENT
    assert order.total_egp == Decimal("3000.00")

    item = order.items.first()
    assert item.product == active_product
    assert item.quantity == 2
    assert item.unit_price_egp == Decimal("1500.00")
    assert item.line_total_egp == Decimal("3000.00")


@pytest.mark.django_db
def test_authenticated_student_checkout_links_user(client, student_user, valid_checkout_payload):
    client.force_login(student_user)
    response = client.post(
        "/api/v1/checkout/",
        data=valid_checkout_payload,
        content_type="application/json",
    )
    assert response.status_code == 201
    data = response.json()
    order = Order.objects.get(order_number=data["orderNumber"])
    assert order.user == student_user


@pytest.mark.django_db
def test_checkout_rejects_missing_terms_consent(client, valid_checkout_payload):
    payload = valid_checkout_payload.copy()
    payload["termsAgreed"] = False
    response = client.post(
        "/api/v1/checkout/",
        data=payload,
        content_type="application/json",
    )
    assert response.status_code == 400


@pytest.mark.django_db
def test_checkout_rejects_foreign_billing_country(client, valid_checkout_payload):
    payload = valid_checkout_payload.copy()
    payload["billingCountry"] = "Germany"
    response = client.post(
        "/api/v1/checkout/",
        data=payload,
        content_type="application/json",
    )
    assert response.status_code == 400


@pytest.mark.django_db
def test_checkout_rejects_empty_items(client, valid_checkout_payload):
    payload = valid_checkout_payload.copy()
    payload["items"] = []
    response = client.post(
        "/api/v1/checkout/",
        data=payload,
        content_type="application/json",
    )
    assert response.status_code == 400


@pytest.mark.django_db
def test_checkout_rejects_inactive_product(client, valid_checkout_payload, inactive_product):
    payload = valid_checkout_payload.copy()
    payload["items"] = [
        {
            "productId": str(inactive_product.id),
            "quantity": 1,
        }
    ]
    response = client.post(
        "/api/v1/checkout/",
        data=payload,
        content_type="application/json",
    )
    assert response.status_code == 400
    assert inactive_product.title_en not in response.json()["error"]
    assert str(inactive_product.id) not in response.json()["error"]


def test_checkout_keeps_known_validation_messages():
    assert (
        checkout_error_message(ValidationError("Cart cannot be empty."))
        == "Cart cannot be empty."
    )
    assert checkout_error_message(ValidationError("Product 123 internal")) == "Validation failed."


@pytest.mark.django_db
def test_anon_checkout_rate_throttle_exceeded(client, valid_checkout_payload):
    """Anonymous checkout submissions exceeding 5 requests/minute are throttled with HTTP 429."""
    for _ in range(5):
        resp = client.post(
            "/api/v1/checkout/",
            data=valid_checkout_payload,
            content_type="application/json",
        )
        assert resp.status_code == 201

    # 6th request from same IP must be throttled
    resp = client.post(
        "/api/v1/checkout/",
        data=valid_checkout_payload,
        content_type="application/json",
    )
    assert resp.status_code == 429


@pytest.mark.django_db
def test_order_payment_retry_endpoint(client, valid_checkout_payload):
    """Test POST /api/v1/orders/{orderNumber}/pay/ returns paymentUrl for pending order."""
    # 1. Create order via checkout
    resp = client.post(
        "/api/v1/checkout/",
        data=valid_checkout_payload,
        content_type="application/json",
    )
    assert resp.status_code == 201
    data = resp.json()
    order_number = data["orderNumber"]
    guest_token = data["guestOrderToken"]

    # 2. Retry payment endpoint with guest token
    retry_resp = client.post(
        f"/api/v1/orders/{order_number}/pay/",
        HTTP_X_GUEST_ORDER_TOKEN=guest_token,
    )
    assert retry_resp.status_code == 200
    retry_data = retry_resp.json()
    assert retry_data["orderNumber"] == order_number
    assert "paymentUrl" in retry_data
    assert retry_data["totalAmountEgp"] == "3000.00"

    # 3. Retry without token fails 401
    unauth_resp = client.post(f"/api/v1/orders/{order_number}/pay/")
    assert unauth_resp.status_code == 401

    # 4. A token in the query string is rejected
    query_resp = client.post(f"/api/v1/orders/{order_number}/pay/?token={guest_token}")
    assert query_resp.status_code == 400
