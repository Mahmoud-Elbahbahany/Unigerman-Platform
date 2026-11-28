from decimal import Decimal

import pytest
from django.core.cache import cache
from rest_framework.test import APIClient

from catalog.infrastructure.models import Category, Product


@pytest.mark.django_db
def test_sitemap_lists_products_and_not_category_slugs():
    category = Category.objects.create(
        id="language", name_en="Language", name_ar="لغة", sort_order=1
    )
    Product.objects.create(
        slug="german-path",
        category=category,
        title_en="German Path",
        title_ar="مسار",
        description_en="A complete public description for search.",
        description_ar="وصف عام كامل.",
        price_egp=Decimal("650.00"),
        is_active=True,
    )
    cache.delete("unigerman:catalog:sitemap:xml")
    response = APIClient().get("/api/v1/sitemap.xml")
    assert response.status_code == 200
    body = response.content.decode()
    assert "/en/products/german-path" in body
    assert "/ar/products/german-path" in body
    assert "<lastmod>" in body
    assert "/en/contact" in body
    assert "/categories/" not in body
