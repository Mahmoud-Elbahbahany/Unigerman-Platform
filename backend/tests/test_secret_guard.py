"""Production must not boot with the published development secret."""

import pytest
from django.core.exceptions import ImproperlyConfigured

from config.secret_guard import INSECURE_DEFAULT_SECRET_KEY, reject_insecure_production_secret


def test_production_rejects_published_secret_key():
    with pytest.raises(ImproperlyConfigured):
        reject_insecure_production_secret(
            debug=False,
            secret_key=INSECURE_DEFAULT_SECRET_KEY,
            testing=False,
        )


def test_debug_and_tests_may_use_published_secret_key():
    reject_insecure_production_secret(
        debug=True, secret_key=INSECURE_DEFAULT_SECRET_KEY, testing=False
    )
    reject_insecure_production_secret(
        debug=False, secret_key=INSECURE_DEFAULT_SECRET_KEY, testing=True
    )
