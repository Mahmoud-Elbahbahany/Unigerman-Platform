"""Orders app configuration."""

import contextlib

from django.apps import AppConfig


class OrdersConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "orders"
    verbose_name = "Orders & Payments Subsystem"

    def ready(self):
        with contextlib.suppress(ImportError):
            import orders.tasks  # noqa: F401
