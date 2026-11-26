"""Application use cases for the catalog bounded context."""

from catalog.domain.entities import CategoryEntity, ProductEntity
from catalog.domain.repositories import (
    CategoryRepositoryInterface,
    ProductRepositoryInterface,
)


class ListCategoriesUseCase:
    """Use case for retrieving all active educational categories."""

    def __init__(self, category_repo: CategoryRepositoryInterface):
        self.category_repo = category_repo

    def execute(self) -> list[CategoryEntity]:
        return self.category_repo.list_all()


class ListProductsUseCase:
    """Use case for retrieving active catalog products with optional category filtering."""

    def __init__(self, product_repo: ProductRepositoryInterface):
        self.product_repo = product_repo

    def execute(self, category_id: str | None = None) -> list[ProductEntity]:
        return self.product_repo.list_active(category_id=category_id)


class GetProductDetailUseCase:
    """Use case for resolving a single active product by slug."""

    def __init__(self, product_repo: ProductRepositoryInterface):
        self.product_repo = product_repo

    def execute(self, slug: str) -> ProductEntity | None:
        return self.product_repo.get_by_slug(slug)


class GetProductImageUseCase:
    """Use case for retrieving raw binary image bytes and mime type by product slug."""

    def __init__(self, product_repo: ProductRepositoryInterface):
        self.product_repo = product_repo

    def execute(self, slug: str) -> tuple[bytes | None, str | None]:
        return self.product_repo.get_image_by_slug(slug)
