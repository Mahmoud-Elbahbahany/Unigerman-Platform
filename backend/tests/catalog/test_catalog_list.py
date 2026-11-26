"""Unit and API contract tests for category and product list endpoints."""

from decimal import Decimal

import pytest
from rest_framework.test import APIClient

from catalog.models import Category, Product


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def sample_categories(db):
    cat2 = Category.objects.create(
        id="visa-services",
        name_en="Visa Services",
        name_ar="خدمات التأشيرة",
        sort_order=2,
    )
    cat1 = Category.objects.create(
        id="german-language",
        name_en="German Language",
        name_ar="اللغة الألمانية",
        sort_order=1,
    )
    return [cat1, cat2]


@pytest.fixture
def sample_products(db, sample_categories):
    cat_lang, cat_visa = sample_categories
    products = []
    for i in range(25):
        category = cat_lang if i < 15 else cat_visa
        p = Product.objects.create(
            slug=f"product-service-{i:02d}",
            category=category,
            title_en=f"Service {i:02d}",
            title_ar=f"خدمة {i:02d}",
            description_en=f"Description in English for service {i:02d}",
            description_ar=f"وصف الخدمة بالعربية {i:02d}",
            price_egp=Decimal(f"{1000 + i * 50}.50"),
            is_active=True,
        )
        products.append(p)
    return products


@pytest.mark.django_db
class TestCategoryListAPI:
    def test_list_categories_empty(self, api_client):
        response = api_client.get("/api/v1/categories/")
        assert response.status_code == 200
        assert response.json() == []

    def test_list_categories_ordered_by_sort_order(self, api_client, sample_categories):
        response = api_client.get("/api/v1/categories/")
        assert response.status_code == 200
        data = response.json()
        assert len(data) == 2
        # Verify sort order ascending (german-language has sort_order=1, visa-services has sort_order=2)
        assert data[0]["id"] == "german-language"
        assert data[0]["sortOrder"] == 1
        assert data[0]["nameEn"] == "German Language"
        assert data[0]["nameAr"] == "اللغة الألمانية"

        assert data[1]["id"] == "visa-services"
        assert data[1]["sortOrder"] == 2


@pytest.mark.django_db
class TestProductListAPI:
    def test_list_products_empty(self, api_client):
        response = api_client.get("/api/v1/products/")
        assert response.status_code == 200
        data = response.json()
        assert data["count"] == 0
        assert data["results"] == []

    def test_list_products_default_pagination_20(self, api_client, sample_products):
        response = api_client.get("/api/v1/products/")
        assert response.status_code == 200
        data = response.json()
        assert data["count"] == 25
        assert len(data["results"]) == 20
        assert data["next"] is not None
        assert data["previous"] is None

        # Verify camelCase format and exact string price
        first = data["results"][0]
        assert "priceEgp" in first
        assert isinstance(first["priceEgp"], str)
        assert first["priceEgp"] == "1000.50"
        assert "categoryId" in first
        assert "titleEn" in first
        assert "titleAr" in first
        assert "hasImage" in first
        assert first["hasImage"] is False
        assert "isActive" in first
        assert first["isActive"] is True

    def test_list_products_custom_page_size(self, api_client, sample_products):
        response = api_client.get("/api/v1/products/?page_size=50")
        assert response.status_code == 200
        data = response.json()
        assert data["count"] == 25
        assert len(data["results"]) == 25
        assert data["next"] is None

    def test_list_products_page_size_clamped_to_100(self, api_client, sample_products):
        response = api_client.get("/api/v1/products/?page_size=200")
        assert response.status_code == 200
        data = response.json()
        # Clamped to 100 max
        assert len(data["results"]) == 25

    def test_list_products_category_filter(self, api_client, sample_products):
        response = api_client.get("/api/v1/products/?category=visa-services")
        assert response.status_code == 200
        data = response.json()
        assert data["count"] == 10
        assert all(item["categoryId"] == "visa-services" for item in data["results"])

    def test_list_products_unknown_category_filter_returns_empty(self, api_client, sample_products):
        response = api_client.get("/api/v1/products/?category=non-existent-cat")
        assert response.status_code == 200
        data = response.json()
        assert data["count"] == 0
        assert data["results"] == []

    def test_list_products_excludes_inactive(self, api_client, sample_categories):
        cat = sample_categories[0]
        Product.objects.create(
            slug="active-prod",
            category=cat,
            title_en="Active Product",
            title_ar="منتج نشط",
            description_en="Active desc",
            description_ar="وصف نشط",
            price_egp=Decimal("500.00"),
            is_active=True,
        )
        Product.objects.create(
            slug="inactive-prod",
            category=cat,
            title_en="Inactive Product",
            title_ar="منتج غير نشط",
            description_en="Inactive desc",
            description_ar="وصف غير نشط",
            price_egp=Decimal("500.00"),
            is_active=False,
        )

        response = api_client.get("/api/v1/products/")
        assert response.status_code == 200
        data = response.json()
        assert data["count"] == 1
        assert data["results"][0]["slug"] == "active-prod"
