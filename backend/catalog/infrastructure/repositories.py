"""Django ORM implementations of domain repository ports for the catalog context."""

from django.db import models

from catalog.domain.entities import CategoryEntity, ProductEntity
from catalog.domain.repositories import (
    CategoryRepositoryInterface,
    ProductRepositoryInterface,
)
from catalog.infrastructure.models import Category, Product


class DjangoCategoryRepository(CategoryRepositoryInterface):
    """Adapter implementing CategoryRepositoryInterface using Django ORM."""

    def list_all(self) -> list[CategoryEntity]:
        categories = Category.objects.all().order_by("sort_order", "id")
        return [
            CategoryEntity(
                id=cat.id,
                name_en=cat.name_en,
                name_ar=cat.name_ar,
                sort_order=cat.sort_order,
            )
            for cat in categories
        ]

    def get_by_id(self, category_id: str) -> CategoryEntity | None:
        try:
            cat = Category.objects.get(id=category_id)
            return CategoryEntity(
                id=cat.id,
                name_en=cat.name_en,
                name_ar=cat.name_ar,
                sort_order=cat.sort_order,
            )
        except Category.DoesNotExist:
            return None


class DjangoProductRepository(ProductRepositoryInterface):
    """Adapter implementing ProductRepositoryInterface using Django ORM."""

    def list_active(self, category_id: str | None = None) -> list[ProductEntity]:
        qs = (
            Product.objects.filter(is_active=True)
            .defer("image_data")
            .annotate(
                has_img=models.Case(
                    models.When(image_data__isnull=False, then=True),
                    default=False,
                )
            )
        )
        if category_id:
            qs = qs.filter(category_id=category_id)
        qs = qs.order_by("category__sort_order", "created_at")

        return [
            ProductEntity(
                id=prod.id,
                slug=prod.slug,
                category_id=prod.category_id,
                title_en=prod.title_en,
                title_ar=prod.title_ar,
                description_en=prod.description_en,
                description_ar=prod.description_ar,
                price_egp=prod.price_egp,
                image_data=None,  # deferred in list queries
                image_mime_type=prod.image_mime_type,
                has_image=prod.has_img,
                is_active=prod.is_active,
                created_at=prod.created_at,
            )
            for prod in qs
        ]

    def get_by_slug(self, slug: str) -> ProductEntity | None:
        try:
            prod = (
                Product.objects.filter(is_active=True)
                .defer("image_data")
                .annotate(
                    has_img=models.Case(
                        models.When(image_data__isnull=False, then=True),
                        default=False,
                    )
                )
                .get(slug=slug)
            )
            return ProductEntity(
                id=prod.id,
                slug=prod.slug,
                category_id=prod.category_id,
                title_en=prod.title_en,
                title_ar=prod.title_ar,
                description_en=prod.description_en,
                description_ar=prod.description_ar,
                price_egp=prod.price_egp,
                image_data=None,
                image_mime_type=prod.image_mime_type,
                has_image=prod.has_img,
                is_active=prod.is_active,
                created_at=prod.created_at,
            )
        except Product.DoesNotExist:
            return None

    def get_image_by_slug(self, slug: str) -> tuple[bytes | None, str | None]:
        try:
            prod = Product.objects.only("image_data", "image_mime_type", "is_active").get(
                slug=slug, is_active=True
            )
            if not prod.image_data:
                return None, None
            return bytes(prod.image_data), prod.image_mime_type
        except Product.DoesNotExist:
            return None, None
