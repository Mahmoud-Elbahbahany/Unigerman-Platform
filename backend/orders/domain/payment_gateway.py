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
