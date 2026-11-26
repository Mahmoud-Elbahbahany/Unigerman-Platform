"""Django ORM models for the catalog bounded context."""

import uuid
from decimal import Decimal

from django.core.validators import MinValueValidator
from django.db import models


class Category(models.Model):
    """Educational service category entity citing data-model.md.

    Fields: Category.id, Category.name_en, Category.name_ar, Category.sort_order.
    """

    id = models.SlugField(
        max_length=64, primary_key=True, help_text="Unique slug identifier (e.g. german-language)"
    )
    name_en = models.CharField(max_length=128)
    name_ar = models.CharField(max_length=128)
    sort_order = models.PositiveIntegerField(default=0, db_index=True)

    class Meta:
        db_table = "categories"
        ordering = ["sort_order"]
        verbose_name = "Category"
        verbose_name_plural = "Categories"

    def __str__(self) -> str:
        return f"{self.name_en} ({self.id})"


class Product(models.Model):
    """Standardized educational product entity citing data-model.md.

    Fields: Product.id, Product.slug, Product.category_id, Product.title_en,
    Product.title_ar, Product.description_en, Product.description_ar,
    Product.price_egp, Product.image_data, Product.image_mime_type,
    Product.is_active, Product.created_at.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    slug = models.SlugField(max_length=255, unique=True, db_index=True)
    category = models.ForeignKey(
        Category,
        on_delete=models.PROTECT,
        related_name="products",
        db_column="category_id",
    )
    title_en = models.CharField(max_length=255)
    title_ar = models.CharField(max_length=255)
    description_en = models.TextField()
    description_ar = models.TextField()
    price_egp = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.00"))],
        help_text="Exact price in EGP (fixed-scale NUMERIC(10, 2))",
    )
    image_data = models.BinaryField(
        null=True,
        blank=True,
        help_text="Binary image bytes stored in PostgreSQL bytea (max 5 MB)",
    )
    image_mime_type = models.CharField(
        max_length=64,
        blank=True,
        null=True,
        help_text="Image MIME type (image/jpeg or image/png)",
    )
    is_active = models.BooleanField(default=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        db_table = "products"
        ordering = ["category__sort_order", "created_at"]
        verbose_name = "Product"
        verbose_name_plural = "Products"
        constraints = [
            models.CheckConstraint(
                condition=models.Q(price_egp__gte=Decimal("0.00")),
                name="check_positive_price",
            )
        ]
        indexes = [
            models.Index(
                fields=["is_active", "category", "created_at"],
                name="products_listing_idx",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.title_en} ({self.price_egp} EGP)"

    @property
    def has_image(self) -> bool:
        """Indicates whether binary image bytes exist for this product."""
        return bool(self.image_data)
