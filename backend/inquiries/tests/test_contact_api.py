import time
from decimal import Decimal
from unittest.mock import patch

import pytest
from django.core.cache import cache
from rest_framework.test import APIClient

from catalog.infrastructure.models import Category, Product
from common.models import ApplicationErrorLog
from inquiries.infrastructure.models import Inquiry
from inquiries.infrastructure.tasks import dispatch_inquiry_notification


@pytest.fixture
def client(db):
    from django.contrib.auth import get_user_model

    user = get_user_model().objects.create_user(
        email="contact.student@unigerman.edu",
        password="ValidPassword123!",
        full_name="Contact Student",
    )
    api = APIClient()
    api.defaults = {}
    api.force_authenticate(user=user)
    return api


def post(client, body, address="203.0.113.10"):
    return client.post("/api/v1/contact/", body, format="json", REMOTE_ADDR=address)


@pytest.fixture
def category(db):
    return Category.objects.create(id="language", name_en="Language", name_ar="لغة", sort_order=1)


def payload(**overrides):
    body = {
        "name": "Mona Adel",
        "email": "mona@example.com",
        "phone": "+201012345678",
        "branchId": "maadi",
        "serviceInterest": "language",
        "message": "We want an in-person consultation this month.",
        "companyWebsite": "",
    }
    body.update(overrides)
    return body


@pytest.mark.django_db(transaction=True)
def test_valid_inquiry_returns_quickly_and_enqueues(client, category):
    started = time.perf_counter()
    with patch("inquiries.infrastructure.api.dispatch_inquiry_notification.delay") as delay:
        response = post(client, payload(), "203.0.113.11")
    assert response.status_code == 201
    assert time.perf_counter() - started < 1
    assert response.json()["status"] == "received"
    inquiry = Inquiry.objects.get()
    assert inquiry.phone == "01012345678"
    assert inquiry.status == "new"
    assert inquiry.branch_id == "maadi"
    delay.assert_called_once()


@pytest.mark.django_db
def test_honeypot_is_silent(client, category):
    with patch("inquiries.infrastructure.api.dispatch_inquiry_notification.delay") as delay:
        response = post(client, payload(companyWebsite="https://spam.test"), "203.0.113.12")
    assert response.status_code == 201
    assert Inquiry.objects.count() == 0
    delay.assert_not_called()


@pytest.mark.django_db
def test_invalid_phone_is_400(client, category):
    response = post(client, payload(phone="123"), "203.0.113.13")
    assert response.status_code == 400
    assert "phone" in response.json()["fields"]
    assert Inquiry.objects.count() == 0


@pytest.mark.django_db
def test_fourth_request_is_429(client, category):
    cache.clear()
    for _ in range(3):
        post(client, payload(phone="123"), "203.0.113.14")
    response = post(client, payload(), "203.0.113.14")
    assert response.status_code == 429
    assert Inquiry.objects.count() == 0


@pytest.mark.django_db
def test_mail_failure_keeps_new_and_logs(category):
    from celery.exceptions import MaxRetriesExceededError

    inquiry = Inquiry.objects.create(
        branch_id="new-cairo",
        name="Mona Adel",
        email="mona@example.com",
        phone="01012345678",
        service_interest="language",
        message="We want an in-person consultation this month.",
    )
    with (
        patch("inquiries.infrastructure.tasks.send_mail", side_effect=OSError("down")),
        patch.object(
            dispatch_inquiry_notification, "retry", side_effect=MaxRetriesExceededError("done")
        ),
    ):
        dispatch_inquiry_notification.run(str(inquiry.id))
    inquiry.refresh_from_db()
    assert inquiry.status == "new"
    assert ApplicationErrorLog.objects.filter(logger_name="unigerman.inquiries.tasks").exists()


@pytest.mark.django_db
def test_sitemap_lists_products_and_not_category_slugs(client, category):
    Product.objects.create(
        slug="german-path",
        category=category,
        title_en="German Path",
        title_ar="مسار",
        description_en="A complete public description for search.",
        description_ar="وصف عام كامل.",
        price_egp=Decimal("650.00"),
        is_active=True,
    )
    cache.delete("unigerman:catalog:sitemap:xml")
    response = client.get("/api/v1/sitemap.xml")
    assert response.status_code == 200
    body = response.content.decode()
    assert "/en/products/german-path" in body
    assert "/ar/products/german-path" in body
    assert "<lastmod>" in body
    assert "/en/contact" in body
    assert "/categories/" not in body
