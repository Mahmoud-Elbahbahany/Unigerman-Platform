import contextlib

import pytest
from django.core.cache import cache


@pytest.fixture(autouse=True)
def paymob_credentials_for_existing_checkout_tests(settings):
    """Keep historical checkout tests on the configured-Paymob path.

    A production process with empty keys is covered separately and must not
    create an order. These placeholders are not live secrets.
    """
    settings.PAYMOB_API_KEY = settings.PAYMOB_API_KEY or "test-api-key"
    settings.PAYMOB_PUBLIC_KEY = settings.PAYMOB_PUBLIC_KEY or "test-public-key"
    settings.PAYMOB_SECRET_KEY = settings.PAYMOB_SECRET_KEY or "test-secret-key"
    settings.PAYMOB_HMAC_SECRET = settings.PAYMOB_HMAC_SECRET or "test-hmac-secret"
    settings.PAYMOB_INTEGRATION_ID = settings.PAYMOB_INTEGRATION_ID or "1"


@pytest.fixture(autouse=True)
def clear_cache_between_tests():
    """Clear cache before/after each test when the cache backend is reachable."""
    with contextlib.suppress(Exception):
        cache.clear()
    yield
    with contextlib.suppress(Exception):
        cache.clear()
