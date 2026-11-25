"""URL configuration for unigerman backend."""

from django.conf import settings
from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    # Allowlisted staff admin path configured from environment variable
    path(settings.ADMIN_URL_PATH, admin.site.urls),
    # Core foundational and common API routes
    path("api/", include("common.urls")),
]
