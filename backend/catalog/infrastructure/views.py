"""DRF view controllers for the catalog bounded context."""

import hashlib
import urllib.parse

from django.http import HttpResponse
from rest_framework import generics
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from catalog.application.use_cases import (
    GetProductDetailUseCase,
    GetProductImageUseCase,
    ListCategoriesUseCase,
    ListProductsUseCase,
)
from catalog.infrastructure.cache import CatalogCacheService
from catalog.infrastructure.repositories import (
    DjangoCategoryRepository,
    DjangoProductRepository,
)
from catalog.infrastructure.serializers import (
    CategorySerializer,
    ProductDetailSerializer,
    ProductListSerializer,
)


class CategoryListView(generics.GenericAPIView):
    """Public endpoint listing operational categories sorted by display order.

    Unauthenticated GET /api/v1/categories/ with Redis single-collection caching.
    """

    permission_classes = [AllowAny]
    serializer_class = CategorySerializer

    def get(self, request, *args, **kwargs):
        def fetch_categories():
            use_case = ListCategoriesUseCase(DjangoCategoryRepository())
            categories = use_case.execute()
            serializer = self.get_serializer(categories, many=True)
            return serializer.data

        data = CatalogCacheService.get_or_set(
            CatalogCacheService.CATEGORIES_ALL_KEY,
            fetch_categories,
        )
        return Response(data)


class ProductListView(generics.GenericAPIView):
    """Public endpoint listing active educational products with pagination and category filtering.

    Unauthenticated GET /api/v1/products/?category=<id>&page=1&page_size=20
    backed by single-collection Redis cache-aside caching and in-process slicing per FR-010.
    """

    permission_classes = [AllowAny]
    serializer_class = ProductListSerializer

    def get(self, request, *args, **kwargs):
        category_param = request.query_params.get("category")

        # 1. Fetch or load full active product collection from single-collection cache
        def fetch_all_products():
            use_case = ListProductsUseCase(DjangoProductRepository())
            entities = use_case.execute()
            serializer = self.get_serializer(entities, many=True)
            return serializer.data

        all_products = CatalogCacheService.get_or_set(
            CatalogCacheService.PRODUCTS_ALL_KEY,
            fetch_all_products,
        )

        # 2. In-process category filtering
        if category_param:
            filtered_products = [
                prod for prod in all_products if prod.get("categoryId") == category_param
            ]
        else:
            filtered_products = all_products

        # 3. In-process pagination parameters parsing and clamping
        raw_page_size = request.query_params.get("page_size", 20)
        try:
            page_size = int(raw_page_size)
            if page_size < 1:
                page_size = 20
            elif page_size > 100:
                page_size = 100
        except (ValueError, TypeError):
            page_size = 20

        raw_page = request.query_params.get("page", 1)
        try:
            page = int(raw_page)
            if page < 1:
                page = 1
        except (ValueError, TypeError):
            page = 1

        total_count = len(filtered_products)
        start_idx = (page - 1) * page_size
        end_idx = start_idx + page_size
        page_results = filtered_products[start_idx:end_idx]

        # 4. Construct pagination URLs
        def build_page_url(target_page: int) -> str:
            url_str = request.build_absolute_uri()
            parsed = urllib.parse.urlparse(url_str)
            q_dict = urllib.parse.parse_qs(parsed.query)
            q_dict["page"] = [str(target_page)]
            if str(raw_page_size) != "20":
                q_dict["page_size"] = [str(page_size)]
            if category_param:
                q_dict["category"] = [category_param]
            new_query = urllib.parse.urlencode({k: v[0] for k, v in q_dict.items()})
            return urllib.parse.urlunparse(parsed._replace(query=new_query))

        next_url = build_page_url(page + 1) if end_idx < total_count else None
        prev_url = build_page_url(page - 1) if page > 1 else None

        return Response(
            {
                "count": total_count,
                "next": next_url,
                "previous": prev_url,
                "results": page_results,
            }
        )


class ProductDetailView(generics.GenericAPIView):
    """Public endpoint resolving full product details by unique slug.

    Unauthenticated GET /api/v1/products/{slug}/ with Redis cache-aside caching.
    """

    permission_classes = [AllowAny]
    serializer_class = ProductDetailSerializer

    def get(self, request, slug: str, *args, **kwargs):
        key = CatalogCacheService.get_product_detail_key(slug)

        def fetch_detail():
            use_case = GetProductDetailUseCase(DjangoProductRepository())
            entity = use_case.execute(slug)
            if not entity or not entity.is_active:
                return None
            serializer = self.get_serializer(entity)
            return serializer.data

        data = CatalogCacheService.get_or_set(key, fetch_detail)
        if data is None:
            return Response({"error": "Product not found"}, status=404)
        return Response(data)


class ProductImageView(APIView):
    """Public endpoint streaming raw binary product image bytes directly from PostgreSQL bytea.

    Unauthenticated GET /api/v1/products/{slug}/image/ with conditional ETag validation per plan.md.
    """

    permission_classes = [AllowAny]

    def get(self, request, slug: str):
        use_case = GetProductImageUseCase(DjangoProductRepository())
        image_bytes, mime_type = use_case.execute(slug)

        if not image_bytes:
            return Response({"error": "Product not found"}, status=404)

        etag = f'"{hashlib.md5(image_bytes).hexdigest()}"'
        if_none_match = request.headers.get("If-None-Match")
        if if_none_match and if_none_match.strip() == etag:
            response = HttpResponse(status=304)
            response["ETag"] = etag
            response["Cache-Control"] = "public, max-age=86400"
            return response

        mime = mime_type or "image/jpeg"
        response = HttpResponse(image_bytes, content_type=mime)
        response["ETag"] = etag
        response["Cache-Control"] = "public, max-age=86400"
        return response
