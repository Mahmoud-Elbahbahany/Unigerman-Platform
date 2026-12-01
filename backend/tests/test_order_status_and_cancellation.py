"""Integration tests for order detail inspection, object-level permissions, and self-service cancellation.

Citing:
- specs/007-checkout-order-engine/spec.md (US3: SC-003, BRL-004)
- specs/007-checkout-order-engine/data-model.md §3 (Lifecycle State Machine)
- specs/007-checkout-order-engine/contracts/checkout-api.yaml
"""

from decimal import Decimal

import pytest
from django.contrib.auth import get_user_model

from catalog.models import Category, Product
from orders.infrastructure.models import Order, OrderItem
from orders.infrastructure.tokens import GuestOrderTokenService

User = get_user_model()


@pytest.fixture
def product(db):
    category = Category.objects.create(
        id="visa-cat",
        name_en="Visa Consultation",
        name_ar="استشارة التأشيرة",
    )
    return Product.objects.create(
        id="aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
        title_en="Visa Help",
        title_ar="مساعدة التأشيرة",
        slug="visa-help",
        description_en="Visa help desc",
        description_ar="وصف مساعدة التأشيرة",
        category=category,
        price_egp=Decimal("2000.00"),
        is_active=True,
    )


@pytest.fixture
def student_a(db):
    return User.objects.create_user(
        email="student.a@unigerman.edu",
        password="Password123!",
        is_active=True,
    )


@pytest.fixture
def student_b(db):
    return User.objects.create_user(
        email="student.b@unigerman.edu",
        password="Password123!",
        is_active=True,
    )


@pytest.fixture
def student_order(student_a, product):
    order = Order.objects.create(
        order_number="UG-20261128-AAAA1111",
        user=student_a,
        status=Order.Status.PENDING_PAYMENT,
        total_egp=Decimal("2000.00"),
        customer_first_name="Student",
        customer_last_name="A",
        customer_email=student_a.email,
        customer_phone="+201011112222",
        billing_address="10 University Street, Cairo",
        billing_country="Egypt",
        terms_agreed=True,
    )
    OrderItem.objects.create(
        order=order,
        product=product,
        quantity=1,
        unit_price_egp=Decimal("2000.00"),
        line_total_egp=Decimal("2000.00"),
    )
    return order


@pytest.fixture
def guest_order(product):
    order = Order.objects.create(
        order_number="UG-20261128-BBBB2222",
        user=None,
        status=Order.Status.PENDING_PAYMENT,
        total_egp=Decimal("4000.00"),
        customer_first_name="Guest",
        customer_last_name="Applicant",
        customer_email="guest@example.com",
        customer_phone="+201033334444",
        billing_address="20 Nile Street, Giza",
        billing_country="Egypt",
        terms_agreed=True,
    )
    OrderItem.objects.create(
        order=order,
        product=product,
        quantity=2,
        unit_price_egp=Decimal("2000.00"),
        line_total_egp=Decimal("4000.00"),
    )
    return order


# --------------------------------------------------------------------------
# GET /api/v1/orders/{orderNumber}/
# --------------------------------------------------------------------------


@pytest.mark.django_db
def test_student_owner_can_get_order_details(client, student_a, student_order):
    client.force_login(student_a)
    response = client.get(f"/api/v1/orders/{student_order.order_number}/")
    assert response.status_code == 200
    data = response.json()
    assert data["orderNumber"] == student_order.order_number
    assert data["status"] == "Pending_Payment"
    assert data["totalAmountEgp"] == "2000.00"
    assert len(data["items"]) == 1
    assert data["items"][0]["quantity"] == 1


@pytest.mark.django_db
def test_stranger_student_forbidden_from_viewing_order(client, student_b, student_order):
    client.force_login(student_b)
    response = client.get(f"/api/v1/orders/{student_order.order_number}/")
    assert response.status_code == 403


@pytest.mark.django_db
def test_anonymous_caller_unauthorized_without_token(client, student_order):
    response = client.get(f"/api/v1/orders/{student_order.order_number}/")
    assert response.status_code == 401


@pytest.mark.django_db
def test_guest_can_get_order_with_valid_guest_token(client, guest_order):
    token_service = GuestOrderTokenService()
    token = token_service.generate_token(guest_order.order_number, guest_order.customer_email)

    response = client.get(
        f"/api/v1/orders/{guest_order.order_number}/",
        HTTP_X_GUEST_ORDER_TOKEN=token,
    )
    assert response.status_code == 200
    data = response.json()
    assert data["orderNumber"] == guest_order.order_number
    assert data["totalAmountEgp"] == "4000.00"


@pytest.mark.django_db
def test_guest_token_in_query_string_is_rejected(client, guest_order):
    token = GuestOrderTokenService().generate_token(
        guest_order.order_number, guest_order.customer_email
    )
    response = client.get(f"/api/v1/orders/{guest_order.order_number}/?token={token}")
    assert response.status_code == 400


def test_logged_in_non_owner_with_valid_guest_token_can_view_order(
    client, student_b, student_order
):
    token = GuestOrderTokenService().generate_token(
        student_order.order_number, student_order.customer_email
    )
    client.force_login(student_b)
    response = client.get(
        f"/api/v1/orders/{student_order.order_number}/",
        HTTP_X_GUEST_ORDER_TOKEN=token,
    )
    assert response.status_code == 200
    assert response.json()["orderNumber"] == student_order.order_number


def test_guest_rejected_with_invalid_guest_token(client, guest_order):
    response = client.get(
        f"/api/v1/orders/{guest_order.order_number}/",
        HTTP_X_GUEST_ORDER_TOKEN="invalid.token.signature",
    )
    assert response.status_code == 401


@pytest.mark.django_db
def test_get_nonexistent_order_returns_404(client, student_a):
    client.force_login(student_a)
    response = client.get("/api/v1/orders/UG-20261128-NONEXIST/")
    assert response.status_code == 404


# --------------------------------------------------------------------------
# POST /api/v1/orders/{orderNumber}/cancel/
# --------------------------------------------------------------------------


@pytest.mark.django_db
def test_student_owner_can_cancel_unpaid_order(client, student_a, student_order):
    client.force_login(student_a)
    response = client.post(f"/api/v1/orders/{student_order.order_number}/cancel/")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "Cancelled"

    student_order.refresh_from_db()
    assert student_order.status == Order.Status.CANCELLED


@pytest.mark.django_db
def test_unauthenticated_guest_cannot_cancel_order_unauthorized(client, guest_order):
    """Unauthenticated guests cannot cancel orders via self-service or API.

    Citing spec.md FR-007.11, US3 Scenario 8, and research.md §1.4.
    """
    token_service = GuestOrderTokenService()
    token = token_service.generate_token(guest_order.order_number, guest_order.customer_email)

    response = client.post(
        f"/api/v1/orders/{guest_order.order_number}/cancel/",
        HTTP_X_GUEST_ORDER_TOKEN=token,
    )
    assert response.status_code == 401

    guest_order.refresh_from_db()
    assert guest_order.status == Order.Status.PENDING_PAYMENT


@pytest.mark.django_db
def test_student_cannot_cancel_guest_order_forbidden(client, student_a, guest_order):
    """Authenticated student attempting to cancel an unowned guest order returns 403."""
    client.force_login(student_a)
    response = client.post(f"/api/v1/orders/{guest_order.order_number}/cancel/")
    assert response.status_code == 403

    guest_order.refresh_from_db()
    assert guest_order.status == Order.Status.PENDING_PAYMENT


@pytest.mark.django_db
def test_stranger_cannot_cancel_student_order(client, student_b, student_order):
    client.force_login(student_b)
    response = client.post(f"/api/v1/orders/{student_order.order_number}/cancel/")
    assert response.status_code == 403

    student_order.refresh_from_db()
    assert student_order.status == Order.Status.PENDING_PAYMENT


@pytest.mark.django_db
def test_cannot_cancel_already_paid_order(client, student_a, student_order):
    student_order.status = Order.Status.PAID
    student_order.save()

    client.force_login(student_a)
    response = client.post(f"/api/v1/orders/{student_order.order_number}/cancel/")
    assert response.status_code == 400

    student_order.refresh_from_db()
    assert student_order.status == Order.Status.PAID


@pytest.mark.django_db
def test_cannot_cancel_already_cancelled_order(client, student_a, student_order):
    student_order.status = Order.Status.CANCELLED
    student_order.save()

    client.force_login(student_a)
    response = client.post(f"/api/v1/orders/{student_order.order_number}/cancel/")
    assert response.status_code == 400

    student_order.refresh_from_db()
    assert student_order.status == Order.Status.CANCELLED


def test_checkout_view_has_anon_rate_throttle():
    """Verify CheckoutView enforces AnonRateThrottle for flood protection."""
    from orders.infrastructure.views import CheckoutAnonRateThrottle, CheckoutView

    assert CheckoutAnonRateThrottle in CheckoutView.throttle_classes
    throttle = CheckoutAnonRateThrottle()
    assert throttle.rate == "5/min"
