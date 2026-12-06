"""Checkout without Paymob: refuse in production, simulate only while DEBUG is on."""

import pytest
from django.contrib.auth import get_user_model

from catalog.models import Category, Product
from orders.infrastructure.models import Order

User = get_user_model()


@pytest.fixture
def student(db):
    user = User.objects.create_user(
        email="pay.student@unigerman.test",
        password="ValidPassword123!",
        full_name="Pay Student",
    )
    from django.test import Client

    client = Client()
    client.force_login(user)
    return client


@pytest.fixture
def product(db):
    category = Category.objects.create(id="lang", name_en="Language", name_ar="لغة", sort_order=1)
    return Product.objects.create(
        category=category,
        slug="dev-pay-course",
        title_en="Course",
        title_ar="دورة",
        description_en="English",
        description_ar="عربي",
        price_egp="100.00",
        is_active=True,
    )


def _payload(product):
    return {
        "customerFirstName": "Ada",
        "customerLastName": "Lovelace",
        "customerEmail": "ada@example.com",
        "customerPhone": "+201001234567",
        "billingAddress": "1 Street, Cairo",
        "billingCountry": "Egypt",
        "termsAgreed": True,
        "items": [{"productId": str(product.id), "quantity": 1}],
    }


def _clear_paymob(settings):
    settings.PAYMOB_API_KEY = ""
    settings.PAYMOB_PUBLIC_KEY = ""
    settings.PAYMOB_SECRET_KEY = ""
    settings.PAYMOB_HMAC_SECRET = ""
    settings.PAYMOB_INTEGRATION_ID = ""


@pytest.mark.django_db
def test_production_checkout_refuses_before_creating_an_order(student, product, settings):
    settings.DEBUG = False
    _clear_paymob(settings)
    response = student.post(
        "/api/v1/checkout/", data=_payload(product), content_type="application/json"
    )
    assert response.status_code == 503
    assert Order.objects.count() == 0
    assert "not configured" in response.json()["error"].lower()


@pytest.mark.django_db
def test_debug_checkout_can_simulate_payment(student, product, settings):
    settings.DEBUG = True
    _clear_paymob(settings)
    created = student.post(
        "/api/v1/checkout/", data=_payload(product), content_type="application/json"
    )
    assert created.status_code == 201
    body = created.json()
    assert body["paymentUrl"] == "dev-simulate"
    order_number = body["orderNumber"]

    settings.DEBUG = False
    hidden = student.post(f"/api/v1/orders/{order_number}/simulate-payment/")
    assert hidden.status_code == 404
    assert Order.objects.get(order_number=order_number).status == Order.Status.PENDING_PAYMENT

    settings.DEBUG = True
    paid = student.post(f"/api/v1/orders/{order_number}/simulate-payment/")
    assert paid.status_code == 200
    assert Order.objects.get(order_number=order_number).status == Order.Status.PAID
