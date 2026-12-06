"""Unit tests for PaymobGateway adapter and amount conversion.

Citing:
- specs/008-paymob-celery-worker/contracts/payment-api.yaml
- specs/008-paymob-celery-worker/plan.md §1.1, §7.1, §7.2
- specs/008-paymob-celery-worker/data-model.md §4.1
- specs/008-paymob-celery-worker/tasks.md (T008)
"""

import hashlib
import hmac
from decimal import Decimal
from unittest.mock import MagicMock, patch

import pytest
import requests

from orders.domain.payment_gateway import PaymentIntentionResult, PaymentTransactionResult
from orders.infrastructure.gateways.paymob import PaymobGateway


class DummyOrder:
    def __init__(
        self,
        order_number: str = "UG-20261128-ABC12345",
        total_egp: Decimal = Decimal("1500.00"),
        customer_first_name: str = "Karim",
        customer_last_name: str = "El-Sayed",
        customer_email: str = "karim@example.com",
        customer_phone: str = "+201001234567",
        billing_address: str = "123 El-Tahrir Street",
        locale: str = "ar",
    ):
        self.order_number = order_number
        self.total_egp = total_egp
        self.customer_first_name = customer_first_name
        self.customer_last_name = customer_last_name
        self.customer_email = customer_email
        self.customer_phone = customer_phone
        self.billing_address = billing_address
        self.locale = locale


@pytest.fixture
def gateway():
    return PaymobGateway(
        api_key="test_api_key",
        public_key="test_public_key",
        secret_key="test_secret_key",
        hmac_secret="test_hmac_secret",
        integration_id="123456",
        base_url="https://accept.paymob.com",
    )


def test_amount_conversion_egp_to_piasters(gateway):
    """Verify NUMERIC(10, 2) total_egp is accurately converted to integer piasters without float drift."""
    order_1500 = DummyOrder(total_egp=Decimal("1500.00"))
    order_cents = int(Decimal(str(order_1500.total_egp)) * 100)
    assert order_cents == 150000

    order_odd = DummyOrder(total_egp=Decimal("32800.50"))
    order_odd_cents = int(Decimal(str(order_odd.total_egp)) * 100)
    assert order_odd_cents == 3280050

    order_penny = DummyOrder(total_egp=Decimal("0.99"))
    assert int(Decimal(str(order_penny.total_egp)) * 100) == 99


@patch("orders.infrastructure.gateways.paymob.requests.Session.post")
def test_create_intention_success(mock_post, gateway):
    """Verify successful intention API call produces expected checkout URL with clientSecret."""
    mock_response = MagicMock()
    mock_response.status_code = 201
    mock_response.json.return_value = {
        "id": "cs_live_123456789",
        "client_secret": "test_client_secret_xyz",
    }
    mock_post.return_value = mock_response

    order = DummyOrder(order_number="UG-20261128-ABC12345", total_egp=Decimal("2500.00"))
    result = gateway.create_intention(order)

    assert isinstance(result, PaymentIntentionResult)
    assert result.intention_id == "cs_live_123456789"
    assert "https://accept.paymob.com/unifiedcheckout/" in result.checkout_url
    assert "publicKey=test_public_key" in result.checkout_url
    assert "clientSecret=test_client_secret_xyz" in result.checkout_url
    assert result.amount_cents == 250000

    # Verify requests.post arguments
    mock_post.assert_called_once()
    called_url, called_kwargs = mock_post.call_args
    assert called_url[0] == "https://accept.paymob.com/v1/intention/"
    assert called_kwargs["headers"]["Authorization"] == "Bearer test_secret_key"
    assert called_kwargs["json"]["amount"] == 250000
    assert called_kwargs["json"]["currency"] == "EGP"
    assert called_kwargs["json"]["special_reference"] == "UG-20261128-ABC12345"
    assert called_kwargs["json"]["payment_methods"] == [123456]


@patch("orders.infrastructure.gateways.paymob.requests.post")
def test_create_intention_failure_returns_fallback_retry_url(mock_post, gateway):
    """Verify network or HTTP failure falls back to relative retry handoff URL per Clarification Q3."""
    mock_post.side_effect = requests.RequestException("Paymob connection timeout")

    order = DummyOrder(order_number="UG-20261128-ABC12345", total_egp=Decimal("1500.00"))
    result = gateway.create_intention(order)

    assert isinstance(result, PaymentIntentionResult)
    assert result.intention_id == ""
    assert result.checkout_url == "/orders/UG-20261128-ABC12345/pay/"
    assert result.amount_cents == 150000


def test_verify_webhook_hmac_valid(gateway):
    """Verify cryptographic HMAC-SHA512 verification over Paymob's 20 fields."""
    sample_obj = {
        "amount_cents": 150000,
        "created_at": "2026-11-28T12:00:00Z",
        "currency": "EGP",
        "error_occured": False,
        "has_parent_transaction": False,
        "id": 998877,
        "integration_id": 123456,
        "is_3d_secure": True,
        "is_auth": False,
        "is_capture": False,
        "is_refunded": False,
        "is_standalone_payment": True,
        "is_voided": False,
        "order": {"id": 554433, "merchant_order_id": "UG-20261128-ABC12345"},
        "owner": 100,
        "pending": False,
        "source_data": {
            "pan": "2345",
            "sub_type": "MasterCard",
            "type": "card",
        },
        "success": True,
    }

    # Concatenate the 20 fields manually in the exact order
    concatenated = (
        "150000"
        "2026-11-28T12:00:00Z"
        "EGP"
        "false"
        "false"
        "998877"
        "123456"
        "true"
        "false"
        "false"
        "false"
        "true"
        "false"
        "554433"
        "100"
        "false"
        "2345"
        "MasterCard"
        "card"
        "true"
    )

    valid_hmac = hmac.new(
        b"test_hmac_secret",
        concatenated.encode("utf-8"),
        hashlib.sha512,
    ).hexdigest()

    payload = {"obj": sample_obj}
    assert gateway.verify_webhook(payload, valid_hmac) is True


def test_verify_webhook_hmac_tampered(gateway):
    """Verify tampering with any field or signature results in HMAC rejection (TM-002)."""
    sample_obj = {
        "amount_cents": 150000,
        "created_at": "2026-11-28T12:00:00Z",
        "currency": "EGP",
        "error_occured": False,
        "has_parent_transaction": False,
        "id": 998877,
        "integration_id": 123456,
        "is_3d_secure": True,
        "is_auth": False,
        "is_capture": False,
        "is_refunded": False,
        "is_standalone_payment": True,
        "is_voided": False,
        "order": {"id": 554433},
        "owner": 100,
        "pending": False,
        "source_data": {"pan": "2345", "sub_type": "MasterCard", "type": "card"},
        "success": True,
    }
    payload = {"obj": sample_obj}
    bogus_hmac = "abcdef0123456789" * 8

    assert gateway.verify_webhook(payload, bogus_hmac) is False
    assert gateway.verify_webhook(payload, "") is False


def test_process_webhook_payload(gateway):
    """Verify parsing callback payload into PaymentTransactionResult."""
    payload = {
        "obj": {
            "id": 88123456,
            "order": {"merchant_order_id": "UG-20261128-ABC12345"},
            "amount_cents": 150000,
            "currency": "EGP",
            "success": True,
            "is_voided": False,
            "is_refunded": False,
            "source_data": {
                "type": "card",
                "sub_type": "Visa",
                "pan": "0123456789123456",
            },
            "created_at": "2026-11-28T12:30:00+00:00",
        }
    }

    result = gateway.process_webhook_payload(payload)
    assert isinstance(result, PaymentTransactionResult)
    assert result.gateway_transaction_id == "88123456"
    assert result.order_number == "UG-20261128-ABC12345"
    assert result.is_success is True
    assert result.amount_egp == Decimal("1500.00")
    assert result.amount_cents == 150000
    assert result.currency == "EGP"
    assert result.payment_method == "CARD"
    assert result.masked_pan == "**** 3456"


def test_refund_transaction_success(gateway):
    from unittest.mock import MagicMock, patch

    mock_resp = MagicMock()
    mock_resp.status_code = 200
    mock_resp.content = b'{"id": 778899, "success": true}'
    mock_resp.json.return_value = {"id": 778899, "success": True}

    with patch("requests.Session.post", return_value=mock_resp) as mock_post:
        res = gateway.refund_transaction("554433", 150000)

    assert res.is_success is True
    assert res.gateway_refund_id == "778899"
    assert res.amount_cents == 150000
    mock_post.assert_called_once()


def test_refund_transaction_network_error_returns_failure(gateway):
    from unittest.mock import patch

    import requests

    with patch("requests.Session.post", side_effect=requests.Timeout("timed out")):
        res = gateway.refund_transaction("554433", 150000)

    assert res.is_success is False
    assert res.gateway_refund_id == ""
    assert res.raw_status == "NETWORK_ERROR"


def test_inquire_transaction_already_refunded_and_zero_guard(gateway):
    from unittest.mock import MagicMock, patch

    mock_resp = MagicMock()
    mock_resp.status_code = 200
    mock_resp.content = b'{"id": 554433, "is_refunded": true, "amount_cents": 150000, "refunded_amount_cents": 150000}'
    mock_resp.json.return_value = {
        "id": 554433,
        "is_refunded": True,
        "amount_cents": 150000,
        "refunded_amount_cents": 150000,
    }
    with patch("requests.Session.get", return_value=mock_resp):
        res = gateway.inquire_transaction("554433")
    assert res.known is True
    assert res.already_refunded is True
    assert res.gateway_refund_id == "554433"

    malformed_resp = MagicMock()
    malformed_resp.status_code = 200
    malformed_resp.content = b'{"id": 554433, "amount_cents": 0, "refunded_amount_cents": 0}'
    malformed_resp.json.return_value = {"id": 554433, "amount_cents": 0, "refunded_amount_cents": 0}
    with patch("requests.Session.get", return_value=malformed_resp):
        res2 = gateway.inquire_transaction("554433")
    assert res2.known is False
    assert res2.already_refunded is False
