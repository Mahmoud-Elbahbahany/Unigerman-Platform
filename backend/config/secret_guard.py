"""Refuse the published development secret when the process is not in debug or tests."""

from django.core.exceptions import ImproperlyConfigured

INSECURE_DEFAULT_SECRET_KEY = "django-insecure-dev-fallback-key-3.15-unigerman-local-only"


def reject_insecure_production_secret(*, debug: bool, secret_key: str, testing: bool) -> None:
    """Raise if a non-debug, non-test process is using the known fallback key."""
    if debug or testing:
        return
    if not secret_key or secret_key == INSECURE_DEFAULT_SECRET_KEY:
        raise ImproperlyConfigured(
            "DJANGO_SECRET_KEY must be set to a unique secret when DJANGO_DEBUG is false."
        )
