import pytest
from rest_framework.test import APIClient


@pytest.mark.django_db
def test_guest_checkout_and_orders_return_401():
    client = APIClient()

    assert client.post("/api/v1/checkout/", {}, format="json").status_code == 401
    assert client.get("/api/v1/orders/UG-2026-0001/").status_code == 401
    assert client.post("/api/v1/orders/UG-2026-0001/pay/", {}, format="json").status_code == 401
    assert client.post("/api/v1/orders/UG-2026-0001/cancel/", {}, format="json").status_code == 401


@pytest.mark.django_db
def test_guest_contact_and_leads_return_401():
    client = APIClient()

    assert client.post("/api/v1/contact/", {}, format="json").status_code == 401
    assert client.post("/api/v1/leads/", {}, format="json").status_code == 401


@pytest.mark.django_db
def test_paymob_webhook_remains_unauthenticated_hmac_checked():
    client = APIClient()
    # Missing HMAC returns 401 from HMAC check, NOT Django session auth
    resp = client.post("/api/v1/webhooks/paymob/", {}, format="json")
    assert resp.status_code == 401
    assert "HMAC" in str(resp.data)
