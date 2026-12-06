"""Payment Gateway Factory for dynamic provider resolution.

Citing:
- specs/008-paymob-celery-worker/plan.md §1.1, §6
- specs/008-paymob-celery-worker/research.md §6
- specs/008-paymob-celery-worker/tasks.md (T028)
"""

from django.conf import settings

from orders.domain.payment_gateway import PaymentGateway
from orders.infrastructure.gateways.paymob import PaymobGateway


class PaymentGatewayFactory:
    """Registry and factory for pluggable PaymentGateway implementations."""

    _registry: dict[str, type[PaymentGateway]] = {
        "paymob": PaymobGateway,
    }

    @classmethod
    def register(cls, name: str, gateway_cls: type[PaymentGateway]) -> None:
        """Register a new payment gateway provider."""
        cls._registry[name.lower()] = gateway_cls

    @classmethod
    def get_gateway(cls, provider: str | None = None) -> PaymentGateway:
        """Resolve and instantiate payment gateway provider.

        Defaults to settings.DEFAULT_PAYMENT_GATEWAY or 'paymob'.
        """
        if provider is None and not getattr(settings, "PAYMOB_SECRET_KEY", ""):
            from orders.application.payment_availability import resolve_checkout_gateway

            return resolve_checkout_gateway()
        provider_name = (provider or getattr(settings, "DEFAULT_PAYMENT_GATEWAY", "paymob")).lower()
        gateway_cls = cls._registry.get(provider_name)
        if not gateway_cls:
            raise ValueError(
                f"Unsupported payment gateway provider '{provider_name}'. "
                f"Available providers: {list(cls._registry.keys())}"
            )
        return gateway_cls()
