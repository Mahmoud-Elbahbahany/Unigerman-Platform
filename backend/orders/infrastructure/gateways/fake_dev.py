"""Local-only payment gateway used when Paymob credentials are absent and DEBUG is on."""

from datetime import UTC, datetime
from decimal import Decimal
from typing import Any

from orders.domain.payment_gateway import (
    PaymentGateway,
    PaymentIntentionResult,
    PaymentTransactionResult,
    RefundTransactionResult,
    TransactionInquiryResult,
)


class FakeDevPaymentGateway(PaymentGateway):
    """Returns a marker URL. The simulate-payment endpoint marks the order paid."""

    def create_intention(self, order: Any) -> PaymentIntentionResult:
        return PaymentIntentionResult(
            intention_id=f"dev-{order.order_number}",
            checkout_url="dev-simulate",
            client_token="dev",
            amount_cents=int(order.total_egp * 100),
        )

    def verify_webhook(self, request_data: dict[str, Any], hmac_signature: str) -> bool:
        return False

    def process_webhook_payload(self, payload: dict[str, Any]) -> PaymentTransactionResult:
        return PaymentTransactionResult(
            gateway_transaction_id="",
            order_number="",
            is_success=False,
            amount_egp=Decimal("0.00"),
            amount_cents=0,
            currency="EGP",
            payment_method="CARD",
            masked_pan="",
            timestamp=datetime.now(UTC),
            raw_payload=payload,
        )

    def refund_transaction(self, transaction_id: str, amount_cents: int) -> RefundTransactionResult:
        return RefundTransactionResult(
            gateway_refund_id=f"dev-refund-{transaction_id}",
            is_success=True,
            amount_cents=amount_cents,
            raw_status="dev-refunded",
        )

    def inquire_transaction(self, transaction_id: str) -> TransactionInquiryResult:
        return TransactionInquiryResult(known=True, already_refunded=False, gateway_refund_id="")
