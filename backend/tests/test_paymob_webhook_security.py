"""Integration and security tests for Paymob HMAC-SHA512 webhook authentication.

Citing:
- specs/008-paymob-celery-worker/plan.md §1.2
- specs/008-paymob-celery-worker/research.md §2
- specs/008-paymob-celery-worker/contracts/payment-api.yaml
- specs/008-paymob-celery-worker/tasks.md (T013)
"""

import hashlib
import hmac
from datetime import UTC, datetime, timedelta
from decimal import Decimal

import pytest

from orders.infrastructure.models import Order


def compute_paymob_hmac(obj: dict, secret: str) -> str:
    """Compute Paymob canonical 20-field HMAC-SHA512."""
    source_data = obj.get("source_data") or {}
    order_data = obj.get("order") or {}

    def _val(val) -> str:
        if val is None:
            return ""
        if isinstance(val, bool):
            return "true" if val else "false"
        return str(val)

    concatenated = (
        _val(obj.get("amount_cents"))
        + _val(obj.get("created_at"))
        + _val(obj.get("currency"))
        + _val(obj.get("error_occured"))
        + _val(obj.get("has_parent_transaction"))
        + _val(obj.get("id"))
        + _val(obj.get("integration_id"))
        + _val(obj.get("is_3d_secure"))
        + _val(obj.get("is_auth"))
        + _val(obj.get("is_capture"))
        + _val(obj.get("is_refunded"))
        + _val(obj.get("is_standalone_payment"))
        + _val(obj.get("is_voided"))
        + _val(order_data.get("id"))
        + _val(obj.get("owner"))
        + _val(obj.get("pending"))
        + _val(source_data.get("pan"))
        + _val(source_data.get("sub_type"))
        + _val(source_data.get("type"))
        + _val(obj.get("success"))
    )

    return hmac.new(
        secret.encode("utf-8"),
        concatenated.encode("utf-8"),
        hashlib.sha512,
    ).hexdigest()


@pytest.fixture(autouse=True)
def configure_paymob_settings(settings):
    settings.PAYMOB_HMAC_SECRET = "test_paymob_hmac_secret_32bytes_key!"
    settings.PAYMOB_PUBLIC_KEY = "test_public_key"
    settings.PAYMOB_SECRET_KEY = "test_secret_key"


@pytest.fixture
def test_order(db):
    return Order.objects.create(
        order_number="UG-20261128-SEC12345",
        status=Order.Status.PENDING_PAYMENT,
        total_egp=Decimal("1500.00"),
        customer_first_name="Ahmed",
        customer_last_name="Ali",
        customer_email="ahmed@example.com",
        customer_phone="+201011112222",
        billing_name="Ahmed Ali",
        billing_address="10 Abbasia Square",
        billing_country="Egypt",
        terms_agreed=True,
    )


@pytest.fixture
def valid_webhook_obj(test_order):
    now_str = datetime.now(UTC).isoformat()
    return {
        "amount_cents": 150000,
        "created_at": now_str,
        "currency": "EGP",
        "error_occured": False,
        "has_parent_transaction": False,
        "id": 99881122,
        "integration_id": 123456,
        "is_3d_secure": True,
        "is_auth": False,
        "is_capture": False,
        "is_refunded": False,
        "is_standalone_payment": True,
        "is_voided": False,
        "order": {
            "id": 887766,
            "merchant_order_id": test_order.order_number,
        },
        "owner": 100,
        "pending": False,
        "source_data": {
            "pan": "5678",
            "sub_type": "Visa",
            "type": "card",
        },
        "success": True,
    }


@pytest.mark.django_db
def test_webhook_missing_hmac_rejected_401(client, valid_webhook_obj):
    """Webhook callback without HMAC signature must be rejected with HTTP 401."""
    payload = {"obj": valid_webhook_obj}
    response = client.post(
        "/api/v1/webhooks/paymob/",
        data=payload,
        content_type="application/json",
    )
    assert response.status_code == 401
    assert "Missing HMAC" in response.json()["error"]


@pytest.mark.django_db
def test_webhook_tampered_hmac_rejected_401(client, valid_webhook_obj):
    """Webhook callback with forged/tampered HMAC must be rejected with HTTP 401."""
    payload = {"obj": valid_webhook_obj}
    response = client.post(
        "/api/v1/webhooks/paymob/?hmac=deadbeefbadc0ffee" + "0" * 112,
        data=payload,
        content_type="application/json",
    )
    assert response.status_code == 401
    assert "Invalid HMAC" in response.json()["error"]


@pytest.mark.django_db
def test_webhook_missing_created_at_rejected_400(client, valid_webhook_obj, settings):
    valid_webhook_obj.pop("created_at", None)
    secret = settings.PAYMOB_HMAC_SECRET
    valid_sig = compute_paymob_hmac(valid_webhook_obj, secret)
    response = client.post(
        f"/api/v1/webhooks/paymob/?hmac={valid_sig}",
        data={"obj": valid_webhook_obj},
        content_type="application/json",
    )
    assert response.status_code == 400
    assert "created_at" in response.json()["error"]


def test_webhook_unparseable_created_at_rejected_400(client, valid_webhook_obj, settings):
    valid_webhook_obj["created_at"] = "not-a-timestamp"
    secret = settings.PAYMOB_HMAC_SECRET
    valid_sig = compute_paymob_hmac(valid_webhook_obj, secret)
    response = client.post(
        f"/api/v1/webhooks/paymob/?hmac={valid_sig}",
        data={"obj": valid_webhook_obj},
        content_type="application/json",
    )
    assert response.status_code == 400
    assert "created_at" in response.json()["error"]


def test_webhook_future_created_at_rejected_400(client, valid_webhook_obj, settings):
    valid_webhook_obj["created_at"] = (datetime.now(UTC) + timedelta(hours=2)).isoformat()
    secret = settings.PAYMOB_HMAC_SECRET
    valid_sig = compute_paymob_hmac(valid_webhook_obj, secret)
    response = client.post(
        f"/api/v1/webhooks/paymob/?hmac={valid_sig}",
        data={"obj": valid_webhook_obj},
        content_type="application/json",
    )
    assert response.status_code == 400
    assert "future" in response.json()["error"].lower()


def test_webhook_expired_payload_rejected_400(client, valid_webhook_obj, settings):
    """Webhook callback with timestamp older than 24 hours must be rejected with HTTP 400."""
    expired_time = (datetime.now(UTC) - timedelta(hours=25)).isoformat()
    valid_webhook_obj["created_at"] = expired_time

    secret = settings.PAYMOB_HMAC_SECRET
    valid_sig = compute_paymob_hmac(valid_webhook_obj, secret)

    payload = {"obj": valid_webhook_obj}
    response = client.post(
        f"/api/v1/webhooks/paymob/?hmac={valid_sig}",
        data=payload,
        content_type="application/json",
    )
    assert response.status_code == 400
    assert "expired" in response.json()["error"].lower()


@pytest.mark.django_db
def test_webhook_valid_signature_accepted_200(client, valid_webhook_obj, test_order, settings):
    """Validly signed webhook succeeds and transitions order to Paid."""
    secret = settings.PAYMOB_HMAC_SECRET
    valid_sig = compute_paymob_hmac(valid_webhook_obj, secret)

    payload = {"obj": valid_webhook_obj}
    response = client.post(
        f"/api/v1/webhooks/paymob/?hmac={valid_sig}",
        data=payload,
        content_type="application/json",
    )
    assert response.status_code == 200
    assert response.json()["status"] == "success"

    test_order.refresh_from_db()
    assert test_order.status == Order.Status.PAID
    assert test_order.paid_at is not None
