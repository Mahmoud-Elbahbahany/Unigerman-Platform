"""Production processes must not boot on local database, mail, network, or Paymob defaults."""

import pytest
from django.core.exceptions import ImproperlyConfigured

from config.secret_guard import reject_incomplete_production_config


def _complete(**overrides):
    payload = {
        "debug": False,
        "testing": False,
        "database_password": "a-real-password-value",
        "staff_ip_allowlist": ["203.0.113.10"],
        "trusted_proxy_ips": ["10.0.0.8"],
        "email_backend": "django.core.mail.backends.smtp.EmailBackend",
        "paymob": {
            "PAYMOB_API_KEY": "live-api",
            "PAYMOB_PUBLIC_KEY": "live-public",
            "PAYMOB_SECRET_KEY": "live-secret",
            "PAYMOB_HMAC_SECRET": "live-hmac",
            "PAYMOB_INTEGRATION_ID": "123",
        },
    }
    payload.update(overrides)
    return payload


def test_complete_production_config_is_accepted():
    reject_incomplete_production_config(**_complete())


def test_debug_and_tests_keep_local_defaults():
    reject_incomplete_production_config(
        **_complete(
            debug=True,
            database_password="test_password",
            staff_ip_allowlist=[],
            email_backend="django.core.mail.backends.console.EmailBackend",
            paymob={"PAYMOB_API_KEY": ""},
        )
    )
    reject_incomplete_production_config(
        **_complete(testing=True, database_password="test_password")
    )


@pytest.mark.parametrize(
    "overrides",
    [
        {"database_password": "test_password"},
        {"database_password": ""},
        {"staff_ip_allowlist": []},
        {"trusted_proxy_ips": []},
        {"email_backend": "django.core.mail.backends.console.EmailBackend"},
        {"paymob": {"PAYMOB_API_KEY": ""}},
        {"paymob": {"PAYMOB_SECRET_KEY": "replace_with_paymob_secret_key"}},
    ],
)
def test_production_rejects_each_local_default(overrides):
    with pytest.raises(ImproperlyConfigured):
        reject_incomplete_production_config(**_complete(**overrides))
