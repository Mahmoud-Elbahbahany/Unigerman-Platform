"""DRF serializers for the catalog bounded context."""

from rest_framework import serializers

from catalog.models import Category, Product
from common.serializers import MonetaryDecimalField


class CategorySerializer(serializers.ModelSerializer):
    """Serializes Category entities with camelCase field keys matching OpenAPI."""

    nameEn = serializers.CharField(source="name_en")
    nameAr = serializers.CharField(source="name_ar")
    sortOrder = serializers.IntegerField(source="sort_order")

    class Meta:
        model = Category
        fields = ["id", "nameEn", "nameAr", "sortOrder"]


class ProductListSerializer(serializers.ModelSerializer):
    """Serializes Product list items with exact decimal strings and camelCase keys."""

    categoryId = serializers.CharField(source="category_id")
    titleEn = serializers.CharField(source="title_en")
    titleAr = serializers.CharField(source="title_ar")
    descriptionEn = serializers.CharField(source="description_en")
    descriptionAr = serializers.CharField(source="description_ar")
    priceEgp = MonetaryDecimalField(source="price_egp")
    hasImage = serializers.SerializerMethodField()
    isActive = serializers.BooleanField(source="is_active")

    class Meta:
        model = Product
        fields = [
            "id",
            "slug",
            "categoryId",
            "titleEn",
            "titleAr",
            "descriptionEn",
            "descriptionAr",
            "priceEgp",
            "hasImage",
            "isActive",
        ]

    def get_hasImage(self, obj: Product) -> bool:
        return obj.has_image


class ProductDetailSerializer(ProductListSerializer):
    """Serializes complete Product detail payload."""

    createdAt = serializers.DateTimeField(source="created_at", read_only=True)

    class Meta(ProductListSerializer.Meta):
        fields = ProductListSerializer.Meta.fields + ["createdAt"]
