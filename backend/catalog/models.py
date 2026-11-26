"""Django models discovery entrypoint for the catalog app."""

from catalog.infrastructure.models import Category, Product

__all__ = ["Category", "Product"]
