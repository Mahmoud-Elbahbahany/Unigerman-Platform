"""Refuse the published development secret when the process is not in debug or tests."""

from django.core.exceptions import ImproperlyConfigured

INSECURE_DEFAULT_SECRET_KEY = "django-insecure-dev-fallback-key-3.15-unigerman-local-only"


def running_under_test_runner(argv: list[str]) -> bool:
    """True only when this process was started as pytest or Django's test command."""
    if not argv:
        return False
    program = argv[0].replace("\\", "/").rsplit("/", 1)[-1]
    if program.startswith("pytest"):
        return True
    return len(argv) > 1 and argv[1] in {"test", "pytest"}


def reject_insecure_production_secret(*, debug: bool, secret_key: str, testing: bool) -> None:
    """Raise if a non-debug, non-test process is using the known fallback key."""
    if debug or testing:
        return
    if not secret_key or secret_key == INSECURE_DEFAULT_SECRET_KEY:
        raise ImproperlyConfigured(
            "DJANGO_SECRET_KEY must be set to a unique secret when DJANGO_DEBUG is false."
        )
