"""Domain entities for the catalog bounded context."""

from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from uuid import UUID


@dataclass(frozen=True)
class CategoryEntity:
    """Pure domain entity representing an educational service category."""

    id: str
    name_en: str
    name_ar: str
    sort_order: int = 0

    def __post_init__(self):
        if not self.id or not isinstance(self.id, str):
            raise ValueError("CategoryEntity id must be a non-empty string slug.")
        if not self.name_en or not self.name_ar:
            raise ValueError("CategoryEntity requires both English and Arabic names.")


@dataclass(frozen=True)
class ProductEntity:
    """Pure domain entity representing a standardized educational service offering."""

    id: UUID
    slug: str
    category_id: str
    title_en: str
    title_ar: str
    description_en: str
    description_ar: str
    price_egp: Decimal
    image_data: bytes | None = None
    image_mime_type: str | None = None
    has_image: bool = False
    is_active: bool = True
    created_at: datetime | None = None

    def __post_init__(self):
        if not self.slug or not isinstance(self.slug, str):
            raise ValueError("ProductEntity slug must be a non-empty string.")
        if not isinstance(self.price_egp, Decimal) or self.price_egp < Decimal("0.00"):
            raise ValueError("ProductEntity price_egp must be a non-negative Decimal.")
        if self.image_data and not self.has_image:
            object.__setattr__(self, "has_image", True)
