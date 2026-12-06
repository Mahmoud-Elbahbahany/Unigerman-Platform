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


_CONSOLE_EMAIL = "django.core.mail.backends.console.EmailBackend"
_KNOWN_PLACEHOLDER_PASSWORDS = frozenset({"", "test_password"})


def reject_incomplete_production_config(
    *,
    debug: bool,
    testing: bool,
    database_password: str,
    staff_ip_allowlist: list[str],
    trusted_proxy_ips: list[str],
    email_backend: str,
    paymob: dict[str, str],
) -> None:
    """Refuse to boot a production process that is still on local defaults."""
    if debug or testing:
        return
    missing: list[str] = []
    if database_password in _KNOWN_PLACEHOLDER_PASSWORDS:
        missing.append("POSTGRES_PASSWORD")
    if not staff_ip_allowlist:
        missing.append("STAFF_IP_ALLOWLIST")
    if not trusted_proxy_ips:
        missing.append("TRUSTED_PROXY_IPS")
    if not email_backend or email_backend == _CONSOLE_EMAIL:
        missing.append("DJANGO_EMAIL_BACKEND")
    for name, value in paymob.items():
        if not value or value.startswith("replace_with"):
            missing.append(name)
    if missing:
        raise ImproperlyConfigured(
            "Refusing to start with DJANGO_DEBUG=false. Set: " + ", ".join(missing) + "."
        )
