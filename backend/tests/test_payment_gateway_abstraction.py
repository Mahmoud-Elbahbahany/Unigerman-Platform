"""Unit tests for PaymentGateway abstraction and dynamic factory swappability.

Citing:
- specs/008-paymob-celery-worker/plan.md §1.1, §6
- specs/008-paymob-celery-worker/research.md §6
- specs/008-paymob-celery-worker/tasks.md (T027)
"""

from datetime import UTC
from decimal import Decimal
from typing import Any

import pytest

from orders.domain.payment_gateway import (
    PaymentGateway,
    PaymentIntentionResult,
    PaymentTransactionResult,
    RefundTransactionResult,
    TransactionInquiryResult,
)
from orders.infrastructure.gateways.factory import PaymentGatewayFactory
from orders.infrastructure.gateways.paymob import PaymobGateway


class MockAlternativeGateway(PaymentGateway):
    """Secondary dummy gateway implementing PaymentGateway ABC."""

    def create_intention(self, order: Any) -> PaymentIntentionResult:
        return PaymentIntentionResult(
            intention_id="mock_alt_intent_999",
            checkout_url="https://mockpsp.example.com/checkout/999",
            client_token="mock_tok",
            amount_cents=int(Decimal(str(order.total_egp)) * 100),
        )

    def verify_webhook(self, request_data: dict[str, Any], hmac_signature: str) -> bool:
        return hmac_signature == "valid_mock_signature"

    def process_webhook_payload(self, payload: dict[str, Any]) -> PaymentTransactionResult:
        from datetime import datetime

        return PaymentTransactionResult(
            gateway_transaction_id="mock_tx_999",
            order_number=str(payload.get("orderNumber", "")),
            is_success=True,
            amount_egp=Decimal("1500.00"),
            amount_cents=150000,
            currency="EGP",
            payment_method="CARD",
            masked_pan="**** 9999",
            timestamp=datetime.now(UTC),
            raw_payload=payload,
        )

    def query_transaction(self, transaction_id: str) -> dict[str, Any] | None:
        return {"id": transaction_id, "success": True}

    def refund_transaction(self, transaction_id: str, amount_cents: int) -> RefundTransactionResult:
        return RefundTransactionResult(
            gateway_refund_id=f"mock_refund_{transaction_id}",
            is_success=True,
            amount_cents=amount_cents,
            raw_status="200",
        )

    def inquire_transaction(self, transaction_id: str) -> TransactionInquiryResult:
        return TransactionInquiryResult(
            known=True,
            already_refunded=False,
        )


def test_default_factory_returns_paymob():
    """Verify PaymentGatewayFactory defaults to PaymobGateway."""
    gateway = PaymentGatewayFactory.get_gateway()
    assert isinstance(gateway, PaymobGateway)


def test_register_and_resolve_alternative_gateway():
    """Verify registration and resolution of alternative gateway provider without modifying Order model."""
    PaymentGatewayFactory.register("mock_psp", MockAlternativeGateway)

    gateway = PaymentGatewayFactory.get_gateway("mock_psp")
    assert isinstance(gateway, MockAlternativeGateway)

    # Test interface execution
    class DummyOrder:
        total_egp = Decimal("1500.00")
        order_number = "UG-20261128-ALT001"

    result = gateway.create_intention(DummyOrder())
    assert result.intention_id == "mock_alt_intent_999"
    assert result.checkout_url == "https://mockpsp.example.com/checkout/999"
    assert gateway.verify_webhook({}, "valid_mock_signature") is True
    assert gateway.verify_webhook({}, "invalid_sig") is False

    refund_res = gateway.refund_transaction("tx_1", 150000)
    assert refund_res.is_success is True
    assert refund_res.gateway_refund_id == "mock_refund_tx_1"

    inquiry_res = gateway.inquire_transaction("tx_1")
    assert inquiry_res.known is True
    assert inquiry_res.already_refunded is False


def test_unsupported_gateway_raises_value_error():
    """Verify unsupported provider name raises informative ValueError."""
    with pytest.raises(ValueError) as exc:
        PaymentGatewayFactory.get_gateway("non_existent_provider")
    assert "Unsupported payment gateway provider" in str(exc.value)
