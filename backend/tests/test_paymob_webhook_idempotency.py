"""Integration tests for Paymob webhook idempotency and price tampering assertions.

Citing:
- specs/008-paymob-celery-worker/plan.md §1.2 & §7.2
- specs/008-paymob-celery-worker/spec.md (US3)
- specs/008-paymob-celery-worker/data-model.md §2.1 & §2.2
- specs/008-paymob-celery-worker/tasks.md (T016)
"""

import hashlib
import hmac
from datetime import UTC, datetime
from decimal import Decimal

import pytest

from orders.infrastructure.models import Order, PaymentTransaction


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
def order_3200(db):
    return Order.objects.create(
        order_number="UG-20261128-IDEM1234",
        status=Order.Status.PENDING_PAYMENT,
        total_egp=Decimal("3200.00"),
        customer_first_name="Sara",
        customer_last_name="Hassan",
        customer_email="sara@example.com",
        customer_phone="+201022334455",
        billing_name="Sara Hassan",
        billing_address="5 Dokki Street",
        billing_country="Egypt",
        terms_agreed=True,
    )


@pytest.fixture
def webhook_payload_factory(order_3200):
    def _create(
        tx_id: int = 77112233,
        amount_cents: int = 320000,
        currency: str = "EGP",
        success: bool = True,
    ):
        now_str = datetime.now(UTC).isoformat()
        return {
            "amount_cents": amount_cents,
            "created_at": now_str,
            "currency": currency,
            "error_occured": not success,
            "has_parent_transaction": False,
            "id": tx_id,
            "integration_id": 123456,
            "is_3d_secure": True,
            "is_auth": False,
            "is_capture": False,
            "is_refunded": False,
            "is_standalone_payment": True,
            "is_voided": False,
            "order": {
                "id": 990011,
                "merchant_order_id": order_3200.order_number,
            },
            "owner": 100,
            "pending": False,
            "source_data": {
                "pan": "9876",
                "sub_type": "Meeza",
                "type": "card",
            },
            "success": success,
        }

    return _create


@pytest.mark.django_db
def test_webhook_idempotency_duplicate_calls(client, order_3200, webhook_payload_factory, settings):
    """Sending the exact same webhook payload twice results in zero duplicate records and returns HTTP 200."""
    obj = webhook_payload_factory(tx_id=55001122)
    secret = settings.PAYMOB_HMAC_SECRET
    sig = compute_paymob_hmac(obj, secret)
    payload = {"obj": obj}

    # First call: Processes payment and transitions to PAID
    resp1 = client.post(
        f"/api/v1/webhooks/paymob/?hmac={sig}",
        data=payload,
        content_type="application/json",
    )
    assert resp1.status_code == 200
    assert resp1.json()["status"] == "success"

    order_3200.refresh_from_db()
    assert order_3200.status == Order.Status.PAID
    initial_tx_count = PaymentTransaction.objects.filter(order=order_3200).count()
    assert initial_tx_count == 1

    tx = PaymentTransaction.objects.get(gateway_transaction_id="55001122")
    assert tx.status == "SUCCESS"
    assert tx.amount_cents == 320000
    assert tx.amount_egp == Decimal("3200.00")
    assert tx.payment_method == "MEEZA"
    assert tx.masked_pan == "**** 9876"

    # Second call (duplicate): Must detect idempotency, return 200, and commit ZERO new records
    resp2 = client.post(
        f"/api/v1/webhooks/paymob/?hmac={sig}",
        data=payload,
        content_type="application/json",
    )
    assert resp2.status_code == 200

    order_3200.refresh_from_db()
    assert order_3200.status == Order.Status.PAID
    assert PaymentTransaction.objects.filter(order=order_3200).count() == 1


@pytest.mark.django_db
def test_webhook_price_tampering_amount_mismatch_rejected_400(
    client, order_3200, webhook_payload_factory, settings
):
    """Tampered amount_cents (e.g. paying 100 piasters instead of 320000) is rejected with HTTP 400 and logged."""
    # Attempt to pay 100 piasters (1.00 EGP) instead of 3200.00 EGP
    tampered_obj = webhook_payload_factory(tx_id=66002233, amount_cents=100)
    secret = settings.PAYMOB_HMAC_SECRET
    sig = compute_paymob_hmac(tampered_obj, secret)
    payload = {"obj": tampered_obj}

    resp = client.post(
        f"/api/v1/webhooks/paymob/?hmac={sig}",
        data=payload,
        content_type="application/json",
    )
    assert resp.status_code == 400
    assert "Amount mismatch" in resp.json()["error"]

    # Order must NOT be marked Paid
    order_3200.refresh_from_db()
    assert order_3200.status == Order.Status.PENDING_PAYMENT

    # Audit record for AMOUNT_MISMATCH must be persisted
    tx = PaymentTransaction.objects.get(gateway_transaction_id="66002233")
    assert tx.status == "AMOUNT_MISMATCH"
    assert tx.amount_cents == 100


@pytest.mark.django_db
def test_webhook_currency_tampering_rejected_400(
    client, order_3200, webhook_payload_factory, settings
):
    """Tampered currency (e.g. USD instead of EGP) is rejected with HTTP 400."""
    tampered_obj = webhook_payload_factory(tx_id=77003344, currency="USD")
    secret = settings.PAYMOB_HMAC_SECRET
    sig = compute_paymob_hmac(tampered_obj, secret)
    payload = {"obj": tampered_obj}

    resp = client.post(
        f"/api/v1/webhooks/paymob/?hmac={sig}",
        data=payload,
        content_type="application/json",
    )
    assert resp.status_code == 400

    order_3200.refresh_from_db()
    assert order_3200.status == Order.Status.PENDING_PAYMENT


@pytest.mark.django_db
def test_refund_shaped_webhook_does_not_overwrite_confirmed_refund(
    client, order_3200, webhook_payload_factory, settings
):
    """A later refund-shaped Paymob webhook must not create a second refund or change a Confirmed reference."""
    from orders.models import OrderRefundRecord

    order_3200.status = Order.Status.REFUNDED
    order_3200.save(update_fields=["status"])
    record = OrderRefundRecord.objects.create(
        order=order_3200,
        amount_egp=order_3200.total_egp,
        reason="Student withdrawal under Law 181/2018",
        settlement_type="paymob",
        status=OrderRefundRecord.Status.CONFIRMED,
        gateway_refund_id="gw_ref_confirmed_001",
    )

    refund_obj = webhook_payload_factory(tx_id=77003344, success=True)
    refund_obj["is_refunded"] = True
    sig = compute_paymob_hmac(refund_obj, settings.PAYMOB_HMAC_SECRET)

    client.post(
        f"/api/v1/webhooks/paymob/?hmac={sig}",
        data={"obj": refund_obj},
        content_type="application/json",
    )

    record.refresh_from_db()
    assert OrderRefundRecord.objects.filter(order=order_3200).count() == 1
    assert record.status == OrderRefundRecord.Status.CONFIRMED
    assert record.gateway_refund_id == "gw_ref_confirmed_001"
