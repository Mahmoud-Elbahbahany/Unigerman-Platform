"""Unit and contract tests for single product detail and binary image streaming endpoints."""

from decimal import Decimal

import pytest
from rest_framework.test import APIClient

from catalog.models import Category, Product


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def sample_category(db):
    return Category.objects.create(
        id="german-language",
        name_en="German Language",
        name_ar="اللغة الألمانية",
        sort_order=1,
    )


@pytest.fixture
def sample_product_with_image(db, sample_category):
    # Minimal 1x1 JPEG bytes
    jpeg_bytes = (
        b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x01\x00H\x00H\x00\x00"
        b"\xff\xdb\x00C\x00\x08\x06\x06\x07\x06\x05\x08\x07\x07\x07\t\t"
        b"\xff\xc0\x00\x0b\x08\x00\x01\x00\x01\x01\x01\x11\x00\xff\xc4\x00"
        b"\x1f\x00\x00\x01\x05\x01\x01\x01\x01\x01\x01\x00\x00\x00\x00\x00"
        b"\x00\x00\x00\x01\x02\x03\x04\x05\x06\x07\x08\t\n\x0b\xff\xda\x00"
        b"\x08\x01\x01\x00\x00?\x00\xbf\x00\xff\xd9"
    )
    return Product.objects.create(
        slug="complete-language-support-program",
        category=sample_category,
        title_en="Complete Language Support Program",
        title_ar="برنامج دعم اللغة الشامل",
        description_en="All-inclusive tutoring and mentoring from A1 beginner through B2/C1 fluency.",
        description_ar="برنامج تدريس وإرشاد شامل من مبتدئ A1 حتى طلاقة B2/C1.",
        price_egp=Decimal("32800.00"),
        image_data=jpeg_bytes,
        image_mime_type="image/jpeg",
        is_active=True,
    )


@pytest.fixture
def sample_product_without_image(db, sample_category):
    return Product.objects.create(
        slug="german-proficiency-assessment",
        category=sample_category,
        title_en="German Proficiency Assessment",
        title_ar="تقييم الكفاءة اللغوية الألمانية",
        description_en="Comprehensive diagnostic exam assessing CEFR level.",
        description_ar="امتحان تشخيصي شامل لتقييم المستوى.",
        price_egp=Decimal("650.00"),
        image_data=None,
        image_mime_type=None,
        is_active=True,
    )


@pytest.mark.django_db
class TestProductDetailAPI:
    def test_get_product_detail_success(self, api_client, sample_product_with_image):
        response = api_client.get("/api/v1/products/complete-language-support-program/")
        assert response.status_code == 200
        data = response.json()
        assert data["slug"] == "complete-language-support-program"
        assert data["categoryId"] == "german-language"
        assert data["titleEn"] == "Complete Language Support Program"
        assert data["titleAr"] == "برنامج دعم اللغة الشامل"
        assert data["priceEgp"] == "32800.00"
        assert data["hasImage"] is True
        assert data["isActive"] is True
        assert "createdAt" in data

    def test_get_product_detail_not_found(self, api_client):
        response = api_client.get("/api/v1/products/non-existent-course/")
        assert response.status_code == 404
        assert response.json() == {"error": "Product not found"}

    def test_get_product_detail_inactive_returns_404(self, api_client, sample_category):
        Product.objects.create(
            slug="hidden-archived-course",
            category=sample_category,
            title_en="Archived Course",
            title_ar="دورة مؤرشفة",
            description_en="Archived",
            description_ar="مؤرشفة",
            price_egp=Decimal("1200.00"),
            is_active=False,
        )
        response = api_client.get("/api/v1/products/hidden-archived-course/")
        assert response.status_code == 404
        assert response.json() == {"error": "Product not found"}


@pytest.mark.django_db
class TestProductImageStreamingAPI:
    def test_get_product_image_success(self, api_client, sample_product_with_image):
        response = api_client.get("/api/v1/products/complete-language-support-program/image/")
        assert response.status_code == 200
        assert response.headers["Content-Type"] == "image/jpeg"
        assert "Cache-Control" in response.headers
        assert response.headers["Cache-Control"] == "public, max-age=86400"
        assert "ETag" in response.headers
        assert response.content == bytes(sample_product_with_image.image_data)

        # Conditional GET with matching ETag returns 304 Not Modified
        etag = response.headers["ETag"]
        cond_response = api_client.get(
            "/api/v1/products/complete-language-support-program/image/",
            HTTP_IF_NONE_MATCH=etag,
        )
        assert cond_response.status_code == 304

    def test_get_product_image_png_success(self, api_client, sample_category):
        png_bytes = (
            b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
            b"\x08\x06\x00\x00\x00\x1f\x15c4\x00\x00\x00\nIDATx\x9cc\x00\x01"
            b"\x00\x00\x05\x00\x01\r\n-\xb4\x00\x00\x00\x00IEND\xaeB`\x82"
        )
        Product.objects.create(
            slug="png-course",
            category=sample_category,
            title_en="PNG Course",
            title_ar="دورة",
            description_en="Desc",
            description_ar="وصف",
            price_egp=Decimal("950.00"),
            image_data=png_bytes,
            image_mime_type="image/png",
            is_active=True,
        )
        response = api_client.get("/api/v1/products/png-course/image/")
        assert response.status_code == 200
        assert response.headers["Content-Type"] == "image/png"
        assert response.content == png_bytes

    def test_get_product_image_missing_returns_404(self, api_client, sample_product_without_image):
        response = api_client.get("/api/v1/products/german-proficiency-assessment/image/")
        assert response.status_code == 404
        assert response.json() == {"error": "Product not found"}

    def test_get_product_image_not_found(self, api_client):
        response = api_client.get("/api/v1/products/non-existent-course/image/")
        assert response.status_code == 404
        assert response.json() == {"error": "Product not found"}

    def test_get_product_image_inactive_returns_404(self, api_client, sample_category):
        Product.objects.create(
            slug="inactive-course-with-img",
            category=sample_category,
            title_en="Inactive",
            title_ar="غير نشط",
            description_en="Desc",
            description_ar="وصف",
            price_egp=Decimal("950.00"),
            image_data=b"dummy",
            image_mime_type="image/jpeg",
            is_active=False,
        )
        response = api_client.get("/api/v1/products/inactive-course-with-img/image/")
        assert response.status_code == 404
        assert response.json() == {"error": "Product not found"}
