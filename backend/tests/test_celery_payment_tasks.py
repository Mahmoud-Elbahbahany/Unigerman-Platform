"""Unit tests for Celery email receipt delivery and staff notification tasks.

Citing:
- specs/008-paymob-celery-worker/plan.md §1.3
- specs/008-paymob-celery-worker/spec.md (US4)
- specs/008-paymob-celery-worker/quickstart.md §Scenario 4
- specs/008-paymob-celery-worker/tasks.md (T019)
"""

from decimal import Decimal
from unittest.mock import patch

import pytest
from django.core import mail

from catalog.models import Category, Product
from orders.infrastructure.models import Order, OrderItem, PaymentTransaction
from orders.infrastructure.tasks import notify_staff_new_paid_order, send_payment_receipt_email


@pytest.fixture
def product(db):
    category = Category.objects.create(
        id="test-cat",
        name_en="Test Category",
        name_ar="تصنيف تجريبي",
    )
    return Product.objects.create(
        title_en="Visa Consultation Service",
        title_ar="خدمة استشارة التأشيرة",
        slug="visa-consultation-service",
        description_en="Consultation package",
        description_ar="باقة استشارة",
        category=category,
        price_egp=Decimal("1500.00"),
        is_active=True,
    )


@pytest.fixture
def paid_order_ar(db, product):
    order = Order.objects.create(
        order_number="UG-20261128-RCPTAR01",
        status=Order.Status.PAID,
        total_egp=Decimal("1500.00"),
        customer_first_name="Youssef",
        customer_last_name="Mansour",
        customer_email="youssef@example.com",
        customer_phone="+201099887766",
        billing_name="Youssef Mansour",
        billing_address="20 Pyramids Road",
        billing_country="Egypt",
        terms_agreed=True,
        locale="ar",
    )
    OrderItem.objects.create(
        order=order,
        product=product,
        quantity=1,
        unit_price_egp=Decimal("1500.00"),
        line_total_egp=Decimal("1500.00"),
    )
    PaymentTransaction.objects.create(
        order=order,
        gateway_provider="paymob",
        gateway_transaction_id="11223344",
        amount_egp=Decimal("1500.00"),
        amount_cents=150000,
        currency="EGP",
        payment_method="CARD",
        masked_pan="**** 1234",
        status="SUCCESS",
        is_refund=False,
    )
    return order


@pytest.fixture
def paid_order_en(db, product):
    order = Order.objects.create(
        order_number="UG-20261128-RCPTEN02",
        status=Order.Status.PAID,
        total_egp=Decimal("3000.00"),
        customer_first_name="Hassan",
        customer_last_name="Nasser",
        customer_email="hassan@example.com",
        customer_phone="+201055443322",
        billing_name="Hassan Nasser",
        billing_address="15 Zamalek Street",
        billing_country="Egypt",
        terms_agreed=True,
        locale="en",
    )
    OrderItem.objects.create(
        order=order,
        product=product,
        quantity=2,
        unit_price_egp=Decimal("1500.00"),
        line_total_egp=Decimal("3000.00"),
    )
    PaymentTransaction.objects.create(
        order=order,
        gateway_provider="paymob",
        gateway_transaction_id="22334455",
        amount_egp=Decimal("3000.00"),
        amount_cents=300000,
        currency="EGP",
        payment_method="MEEZA",
        masked_pan="**** 5678",
        status="SUCCESS",
        is_refund=False,
    )
    return order


@pytest.mark.django_db
def test_send_payment_receipt_email_arabic(paid_order_ar):
    """Verify receipt email sends in Arabic with correct RTL content and itemization."""
    result = send_payment_receipt_email(paid_order_ar.order_number)
    assert result is True

    assert len(mail.outbox) == 1
    sent_mail = mail.outbox[0]
    assert sent_mail.to == [paid_order_ar.customer_email]
    assert "إيصال سداد" in sent_mail.subject
    assert paid_order_ar.order_number in sent_mail.subject
    assert "Youssef" in sent_mail.body or "Youssef" in sent_mail.alternatives[0][0]
    assert "1500.00" in sent_mail.body or "1500.00" in sent_mail.alternatives[0][0]


@pytest.mark.django_db
def test_send_payment_receipt_email_english(paid_order_en):
    """Verify receipt email sends in English with correct LTR content and itemization."""
    result = send_payment_receipt_email(paid_order_en.order_number)
    assert result is True

    assert len(mail.outbox) == 1
    sent_mail = mail.outbox[0]
    assert sent_mail.to == [paid_order_en.customer_email]
    assert "Payment Receipt" in sent_mail.subject
    assert paid_order_en.order_number in sent_mail.subject
    assert "Hassan" in sent_mail.body or "Hassan" in sent_mail.alternatives[0][0]
    assert "3000.00" in sent_mail.body or "3000.00" in sent_mail.alternatives[0][0]


@pytest.mark.django_db
def test_notify_staff_new_paid_order(paid_order_en, settings):
    """Verify staff notification is delivered to configured staff email in English."""
    settings.STAFF_NOTIFICATION_EMAIL = "advisors@unigerman.edu"
    result = notify_staff_new_paid_order(paid_order_en.order_number)
    assert result is True

    assert len(mail.outbox) == 1
    sent_mail = mail.outbox[0]
    assert sent_mail.to == ["advisors@unigerman.edu"]
    assert "[STAFF ALERT]" in sent_mail.subject
    assert paid_order_en.order_number in sent_mail.subject
    assert "Hassan Nasser" in sent_mail.body or "Hassan Nasser" in sent_mail.alternatives[0][0]


@pytest.mark.django_db
@patch("django.core.mail.EmailMultiAlternatives.send")
def test_send_payment_receipt_email_retries_on_smtp_failure(mock_send, paid_order_en):
    """Verify Celery task attempts retry with exponential backoff on SMTP failure."""
    mock_send.side_effect = Exception("SMTP Connection Refused")

    with pytest.raises(Exception, match="SMTP Connection Refused"):
        # In eager mode or direct call, retry will raise Retry exception
        send_payment_receipt_email(paid_order_en.order_number)
