"""URL routing for catalog API."""

from django.urls import path

from catalog.infrastructure.sitemap_view import sitemap_xml
from catalog.infrastructure.views import (
    CategoryListView,
    ProductDetailView,
    ProductImageView,
    ProductListView,
)

app_name = "catalog"

urlpatterns = [
    path("sitemap.xml", sitemap_xml, name="sitemap"),
    path("categories/", CategoryListView.as_view(), name="category-list"),
    path("products/", ProductListView.as_view(), name="product-list"),
    path("products/<slug:slug>/", ProductDetailView.as_view(), name="product-detail"),
    path("products/<slug:slug>/image/", ProductImageView.as_view(), name="product-image"),
]
