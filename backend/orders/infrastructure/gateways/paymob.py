"""Paymob concrete gateway adapter adhering to Constitution Principles I, IV, VII.

Citing:
- specs/008-paymob-celery-worker/plan.md §1.1, §7.1, §7.2
- specs/008-paymob-celery-worker/research.md §1 & §2
- specs/008-paymob-celery-worker/data-model.md §4.1
"""

import contextlib
import hashlib
import hmac
import logging
from datetime import UTC, datetime
from decimal import Decimal
from typing import Any

import requests
from django.conf import settings

from orders.domain.payment_gateway import (
    PaymentGateway,
    PaymentIntentionResult,
    PaymentTransactionResult,
)

logger = logging.getLogger("unigerman.orders.paymob")


class PaymobGateway(PaymentGateway):
    """Concrete Paymob gateway adapter interfacing with Paymob's Unified Checkout APIs."""

    def __init__(
        self,
        api_key: str | None = None,
        public_key: str | None = None,
        secret_key: str | None = None,
        hmac_secret: str | None = None,
        integration_id: str | None = None,
        base_url: str | None = None,
    ):
        self.api_key = api_key or getattr(settings, "PAYMOB_API_KEY", "")
        self.public_key = public_key or getattr(settings, "PAYMOB_PUBLIC_KEY", "")
        self.secret_key = secret_key or getattr(settings, "PAYMOB_SECRET_KEY", "")
        self.hmac_secret = hmac_secret or getattr(settings, "PAYMOB_HMAC_SECRET", "")
        self.integration_id = integration_id or getattr(settings, "PAYMOB_INTEGRATION_ID", "")
        self.base_url = (
            base_url or getattr(settings, "PAYMOB_API_BASE_URL", "https://accept.paymob.com")
        ).rstrip("/")

    def create_intention(self, order: Any) -> PaymentIntentionResult:
        """Create payment intention on Paymob and obtain Unified Checkout URL.

        Converts NUMERIC(10, 2) total_egp to integer piasters (amount_cents).
        """
        amount_cents = int(Decimal(str(order.total_egp)) * 100)

        # Build integration IDs list if specified
        methods = []
        if self.integration_id:
            with contextlib.suppress(ValueError, TypeError):
                methods = [int(self.integration_id)]

        frontend_url = getattr(settings, "FRONTEND_URL", "http://localhost:5173").rstrip("/")
        order_locale = getattr(order, "locale", "en") or "en"
        if order_locale not in ("en", "ar"):
            order_locale = "en"
        redirection_url = f"{frontend_url}/{order_locale}/orders/{order.order_number}/"
        notification_url = f"{getattr(settings, 'BACKEND_URL', 'http://localhost:8000').rstrip('/')}/api/v1/webhooks/paymob/"

        billing_data = {
            "first_name": order.customer_first_name or "Applicant",
            "last_name": order.customer_last_name or "Student",
            "email": order.customer_email or "student@example.com",
            "phone_number": order.customer_phone or "+201000000000",
            "country": "Egypt",
            "street": order.billing_address or "Main St",
            "building": "1",
            "floor": "1",
            "apartment": "1",
            "state": "Cairo",
            "postal_code": "11511",
            "city": "Cairo",
        }

        payload = {
            "amount": amount_cents,
            "currency": "EGP",
            "payment_methods": methods,
            "billing_data": billing_data,
            "special_reference": order.order_number,
            "notification_url": notification_url,
            "redirection_url": redirection_url,
        }

        headers = {
            "Authorization": f"Bearer {self.secret_key}",
            "Content-Type": "application/json",
        }

        url = f"{self.base_url}/v1/intention/"

        try:
            session = getattr(self, "_session", None)
            if session is None:
                session = requests.Session()
                self._session = session
            response = session.post(url, json=payload, headers=headers, timeout=(3, 7))
            if response.status_code in (200, 201):
                data = response.json()
                client_secret = data.get("client_secret", "")
                public_key = self.public_key
                checkout_url = f"{self.base_url}/unifiedcheckout/?publicKey={public_key}&clientSecret={client_secret}"
                intention_id = str(data.get("id", ""))
                return PaymentIntentionResult(
                    intention_id=intention_id,
                    checkout_url=checkout_url,
                    client_token=client_secret,
                    amount_cents=amount_cents,
                )
            else:
                logger.warning(
                    "Paymob Intention API returned status %s: %.500s",
                    response.status_code,
                    response.text,
                )
        except Exception as e:
            logger.error("Exception communicating with Paymob Intention API: %s", e)

        # Fallback relative payment retry URL per spec Clarification Q3
        return PaymentIntentionResult(
            intention_id="",
            checkout_url=f"/orders/{order.order_number}/pay/",
            client_token="",
            amount_cents=amount_cents,
        )

    def verify_webhook(self, request_data: dict[str, Any], hmac_signature: str) -> bool:
        """Verify callback authenticity using HMAC-SHA512 over Paymob's 20 fields."""
        if not hmac_signature or not self.hmac_secret:
            return False

        # Support payload wrapped in {"obj": {...}} or direct dict
        data = request_data.get("obj", request_data) if isinstance(request_data, dict) else {}

        # 20 Concatenated attributes in exact Paymob canonical order per research.md §2
        source_data = data.get("source_data") or {}
        order_data = data.get("order") or {}

        def _val(val: Any) -> str:
            if val is None:
                return ""
            if isinstance(val, bool):
                return "true" if val else "false"
            return str(val)

        concatenated_values = (
            _val(data.get("amount_cents"))
            + _val(data.get("created_at"))
            + _val(data.get("currency"))
            + _val(data.get("error_occured"))
            + _val(data.get("has_parent_transaction"))
            + _val(data.get("id"))
            + _val(data.get("integration_id"))
            + _val(data.get("is_3d_secure"))
            + _val(data.get("is_auth"))
            + _val(data.get("is_capture"))
            + _val(data.get("is_refunded"))
            + _val(data.get("is_standalone_payment"))
            + _val(data.get("is_voided"))
            + _val(order_data.get("id"))
            + _val(data.get("owner"))
            + _val(data.get("pending"))
            + _val(source_data.get("pan"))
            + _val(source_data.get("sub_type"))
            + _val(source_data.get("type"))
            + _val(data.get("success"))
        )

        expected_hmac = hmac.new(
            self.hmac_secret.encode("utf-8"),
            concatenated_values.encode("utf-8"),
            hashlib.sha512,
        ).hexdigest()

        return hmac.compare_digest(expected_hmac.lower(), hmac_signature.strip().lower())

    def process_webhook_payload(self, payload: dict[str, Any]) -> PaymentTransactionResult:
        """Parse Paymob transaction callback payload into normalized domain result."""
        data = payload.get("obj", payload) if isinstance(payload, dict) else {}

        gateway_tx_id = str(data.get("id", ""))
        order_dict = data.get("order") or {}
        order_number = str(order_dict.get("merchant_order_id") or "")

        is_success = bool(
            data.get("success") is True
            and not data.get("is_voided")
            and not data.get("is_refunded")
        )
        amount_cents = int(data.get("amount_cents") or 0)
        amount_egp = Decimal(amount_cents) / Decimal("100.00")
        currency = str(data.get("currency") or "EGP")

        source_data = data.get("source_data") or {}
        raw_type = str(source_data.get("type") or "card").upper()
        if "WALLET" in raw_type or "WALLET" in str(source_data.get("sub_type", "")).upper():
            payment_method = "WALLET"
        elif "MEEZA" in str(source_data.get("sub_type", "")).upper():
            payment_method = "MEEZA"
        elif "FAWRY" in raw_type or "FAWRY" in str(source_data.get("sub_type", "")).upper():
            payment_method = "FAWRY"
        else:
            payment_method = "CARD"

        raw_pan = str(source_data.get("pan") or "")
        masked_pan = f"**** {raw_pan[-4:]}" if len(raw_pan) >= 4 else raw_pan

        # Parse timestamp
        created_at_str = data.get("created_at")
        timestamp = datetime.now(UTC)
        if created_at_str:
            with contextlib.suppress(ValueError):
                # Handle ISO format
                timestamp = datetime.fromisoformat(created_at_str.replace("Z", "+00:00"))

        return PaymentTransactionResult(
            gateway_transaction_id=gateway_tx_id,
            order_number=order_number,
            is_success=is_success,
            amount_egp=amount_egp,
            amount_cents=amount_cents,
            currency=currency,
            payment_method=payment_method,
            masked_pan=masked_pan,
            timestamp=timestamp,
            raw_payload=payload,
        )

    def query_transaction(self, intention_or_reference: str) -> dict[str, Any] | None:
        """Query Paymob Intention / Transaction Inquiry API for reconciliation (CRIT-05).

        Queries ``GET /v1/intention/{id}/`` with the secret-key Bearer token and
        verifies EGP currency before returning the normalized transaction payload.
        """
        url = f"{self.base_url}/v1/intention/{intention_or_reference}/"
        headers = {
            "Authorization": f"Token {self.secret_key}",
            "Content-Type": "application/json",
        }
        try:
            session = getattr(self, "_session", None)
            if session is None:
                session = requests.Session()
                self._session = session
            response = session.get(url, headers=headers, timeout=(3, 7))
            if response.status_code == 200:
                data = response.json()
                if not isinstance(data, dict):
                    return None
                currency = str(
                    data.get("intention_detail", {}).get("currency") or data.get("currency") or ""
                ).upper()
                if currency and currency != "EGP":
                    logger.error(
                        "Paymob reconciliation currency mismatch for %s: %s",
                        intention_or_reference,
                        currency,
                    )
                    return None
                return data
            logger.warning(
                "Paymob intention inquiry returned %s for %s: %.500s",
                response.status_code,
                intention_or_reference,
                response.text,
            )
        except Exception as e:
            logger.error("Paymob query_transaction error for %s: %s", intention_or_reference, e)
        return None
