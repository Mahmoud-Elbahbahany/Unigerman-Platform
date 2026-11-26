import contextlib

from django.apps import AppConfig


class CatalogConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "catalog"
    verbose_name = "Catalog"

    def ready(self):
        with contextlib.suppress(ImportError):
            import catalog.infrastructure.signals  # noqa: F401
