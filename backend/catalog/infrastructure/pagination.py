"""Custom pagination for catalog endpoints."""

from rest_framework.pagination import PageNumberPagination


class CatalogPagination(PageNumberPagination):
    """Standard 20-item catalog pagination with client-customizable page_size capped at 100."""

    page_size = 20
    page_size_query_param = "page_size"
    max_page_size = 100
