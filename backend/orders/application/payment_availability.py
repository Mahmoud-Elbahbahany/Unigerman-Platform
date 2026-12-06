"""Decide whether checkout may talk to Paymob or must use the local simulator."""

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured


class PaymentNotConfiguredError(ImproperlyConfigured):
    """Raised when a non-debug process has no Paymob credentials."""


def paymob_configured() -> bool:
    required = (
        "PAYMOB_API_KEY",
        "PAYMOB_PUBLIC_KEY",
        "PAYMOB_SECRET_KEY",
        "PAYMOB_HMAC_SECRET",
        "PAYMOB_INTEGRATION_ID",
    )
    return all(str(getattr(settings, name, "") or "").strip() for name in required)


def resolve_checkout_gateway():
    """Return Paymob when configured, the dev fake gateway when DEBUG, otherwise refuse."""
    if paymob_configured():
        from orders.infrastructure.gateways.paymob import PaymobGateway

        return PaymobGateway()
    if settings.DEBUG:
        from orders.infrastructure.gateways.fake_dev import FakeDevPaymentGateway

        return FakeDevPaymentGateway()
    raise PaymentNotConfiguredError(
        "Payment is not configured. Set Paymob credentials before accepting checkout."
    )
