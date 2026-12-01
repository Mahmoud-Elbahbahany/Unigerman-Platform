"""Tests for Redis cache-aside caching, graceful PostgreSQL fallback, and signal invalidation."""

from decimal import Decimal
from unittest.mock import patch

import pytest
from django.core.cache import cache
from rest_framework.test import APIClient

from catalog.infrastructure.cache import CatalogCacheService
from catalog.models import Category, Product


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture(autouse=True)
def clean_redis_cache():
    """Ensure clean Redis cache before each test."""
    CatalogCacheService.invalidate_all()
    yield
    CatalogCacheService.invalidate_all()


@pytest.fixture
def sample_category(db):
    return Category.objects.create(
        id="german-language",
        name_en="German Language",
        name_ar="اللغة الألمانية",
        sort_order=1,
    )


@pytest.fixture
def sample_product(db, sample_category):
    return Product.objects.create(
        slug="test-language-course",
        category=sample_category,
        title_en="Initial Course Title",
        title_ar="عنوان أولي",
        description_en="Initial desc",
        description_ar="وصف أولي",
        price_egp=Decimal("1500.00"),
        is_active=True,
    )


@pytest.mark.django_db(transaction=True)
class TestCatalogCacheAndSignals:
    def test_categories_cache_aside_and_signal_invalidation(self, api_client, sample_category):
        # 1. Cold cache request
        res1 = api_client.get("/api/v1/categories/")
        assert res1.status_code == 200
        assert res1.json()[0]["nameEn"] == "German Language"

        # Verify key exists in cache
        cached = cache.get(CatalogCacheService.CATEGORIES_ALL_KEY)
        assert cached is not None
        assert cached[0]["nameEn"] == "German Language"

        # 2. Update category in database (triggers post_save signal)
        sample_category.name_en = "German Language Advanced"
        sample_category.save()

        # Cache key should now be purged by signal
        assert cache.get(CatalogCacheService.CATEGORIES_ALL_KEY) is None

        # 3. Subsequent request serves fresh data and repopulates cache
        res2 = api_client.get("/api/v1/categories/")
        assert res2.status_code == 200
        assert res2.json()[0]["nameEn"] == "German Language Advanced"

    def test_product_list_cache_aside_and_signal_invalidation(self, api_client, sample_product):
        list_key = CatalogCacheService.PRODUCTS_ALL_KEY

        # 1. Cold request
        res1 = api_client.get("/api/v1/products/")
        assert res1.status_code == 200
        assert res1.json()["results"][0]["priceEgp"] == "1500.00"

        # Key exists
        assert cache.get(list_key) is not None

        # 2. Modify product price (triggers post_save signal)
        sample_product.price_egp = Decimal("1850.00")
        sample_product.save()

        # Cache key is purged
        assert cache.get(list_key) is None

        # 3. Subsequent request returns updated price
        res2 = api_client.get("/api/v1/products/")
        assert res2.status_code == 200
        assert res2.json()["results"][0]["priceEgp"] == "1850.00"

    def test_product_detail_cache_aside_and_invalidation(self, api_client, sample_product):
        detail_key = CatalogCacheService.get_product_detail_key("test-language-course")

        # 1. Cold request
        res1 = api_client.get("/api/v1/products/test-language-course/")
        assert res1.status_code == 200
        assert res1.json()["titleEn"] == "Initial Course Title"
        assert cache.get(detail_key) is not None

        # 2. Modify title
        sample_product.title_en = "Updated Course Title"
        sample_product.save()

        # Cache key is purged
        assert cache.get(detail_key) is None

        # 3. Next request serves updated title
        res2 = api_client.get("/api/v1/products/test-language-course/")
        assert res2.status_code == 200
        assert res2.json()["titleEn"] == "Updated Course Title"

    def test_product_delete_purges_cache(self, api_client, sample_product):
        # Populate cache
        api_client.get("/api/v1/products/")
        list_key = CatalogCacheService.PRODUCTS_ALL_KEY
        assert cache.get(list_key) is not None

        # Delete product
        sample_product.delete()

        # Cache is purged
        assert cache.get(list_key) is None

        # Subsequent list query returns 0 items
        res = api_client.get("/api/v1/products/")
        assert res.status_code == 200
        assert res.json()["count"] == 0

    def test_redis_outage_graceful_fallback(self, api_client, sample_product):
        # Simulate Redis connection failure during cache.get
        with patch.object(cache, "get", side_effect=Exception("Redis connection timed out")):
            response = api_client.get("/api/v1/products/")
            # Must return HTTP 200 with database results despite Redis failure
            assert response.status_code == 200
            data = response.json()
            assert data["count"] == 1
            assert data["results"][0]["slug"] == "test-language-course"
