"""Authentication app configuration."""

from django.apps import AppConfig


class AuthenticationConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "authentication"
    verbose_name = "Authentication & Security Subsystem"

    def ready(self):
        from authentication.infrastructure.audit import register_audit_signals

        register_audit_signals()
