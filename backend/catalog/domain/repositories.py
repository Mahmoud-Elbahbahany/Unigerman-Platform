"""Domain repository interfaces (ports) for the catalog bounded context."""

from abc import ABC, abstractmethod

from catalog.domain.entities import CategoryEntity, ProductEntity


class CategoryRepositoryInterface(ABC):
    """Port for category persistence operations."""

    @abstractmethod
    def list_all(self) -> list[CategoryEntity]:
        """Return all active categories sorted by sort_order ascending."""
        raise NotImplementedError

    @abstractmethod
    def get_by_id(self, category_id: str) -> CategoryEntity | None:
        """Retrieve a single category by slug id."""
        raise NotImplementedError


class ProductRepositoryInterface(ABC):
    """Port for product persistence operations."""

    @abstractmethod
    def list_active(self, category_id: str | None = None) -> list[ProductEntity]:
        """Return active products, optionally filtered by category id."""
        raise NotImplementedError

    @abstractmethod
    def get_by_slug(self, slug: str) -> ProductEntity | None:
        """Retrieve a single active product by slug."""
        raise NotImplementedError

    @abstractmethod
    def get_image_by_slug(self, slug: str) -> tuple[bytes | None, str | None]:
        """Retrieve binary image data and mime type for an active product."""
        raise NotImplementedError
