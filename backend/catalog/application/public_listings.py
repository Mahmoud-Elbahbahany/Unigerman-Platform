"""Public catalog reads for other modules. Does not export ORM models."""

from catalog.domain.entities import CategoryEntity, ProductEntity
from catalog.infrastructure.repositories import DjangoCategoryRepository, DjangoProductRepository


def list_published_categories() -> list[CategoryEntity]:
    return DjangoCategoryRepository().list_all()


def list_active_products() -> list[ProductEntity]:
    return DjangoProductRepository().list_active()
