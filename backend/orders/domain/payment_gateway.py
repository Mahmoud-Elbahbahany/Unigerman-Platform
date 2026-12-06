"""Domain abstraction port for payment gateways adhering to Constitution Principles IV & VII.

Citing specs/008-paymob-celery-worker/data-model.md §4.1
"""

from abc import ABC, abstractmethod
from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from typing import Any


@dataclass(frozen=True)
class PaymentIntentionResult:
    """Value object returned when initiating payment intention with gateway."""

    intention_id: str
    checkout_url: str
    client_token: str
    amount_cents: int


@dataclass(frozen=True)
class PaymentTransactionResult:
    """Value object produced after parsing and verifying webhook payload."""

    gateway_transaction_id: str
    order_number: str
    is_success: bool
    amount_egp: Decimal
    amount_cents: int
    currency: str
    payment_method: str
    masked_pan: str
    timestamp: datetime
    raw_payload: dict[str, Any]


@dataclass(frozen=True)
class RefundTransactionResult:
    """Value object returned after executing a full refund with the gateway."""

    gateway_refund_id: str
    is_success: bool
    amount_cents: int
    raw_status: str
    error_message: str = ""


@dataclass(frozen=True)
class TransactionInquiryResult:
    """Value object returned when inquiring whether a settled payment is already refunded."""

    known: bool
    already_refunded: bool
    gateway_refund_id: str = ""
    error_message: str = ""


class PaymentGateway(ABC):
    """Abstract port for payment gateway adapters adhering to Principle IV & VII."""

    @abstractmethod
    def create_intention(self, order: Any) -> PaymentIntentionResult:
        """Initiate payment session and obtain unified checkout URL."""
        pass

    @abstractmethod
    def verify_webhook(self, request_data: dict[str, Any], hmac_signature: str) -> bool:
        """Cryptographically verify callback authenticity using HMAC-SHA512."""
        pass

    @abstractmethod
    def process_webhook_payload(self, payload: dict[str, Any]) -> PaymentTransactionResult:
        """Normalize external webhook payload into standardized domain result."""
        pass

    @abstractmethod
    def refund_transaction(self, transaction_id: str, amount_cents: int) -> RefundTransactionResult:
        """Execute a full refund. Confirmation is this call's own success response."""
        pass

    @abstractmethod
    def inquire_transaction(self, transaction_id: str) -> TransactionInquiryResult:
        """Report whether the settled payment is already refunded. Unknown must not be treated as not refunded."""
        pass
