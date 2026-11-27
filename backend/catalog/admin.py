"""Django admin discovery alias delegating to catalog infrastructure implementation."""

from catalog.infrastructure.admin import CategoryAdmin, ProductAdmin

__all__ = ["CategoryAdmin", "ProductAdmin"]
