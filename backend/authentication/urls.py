"""URL dispatcher for authentication app."""

from django.urls import include, path

urlpatterns = [
    path("", include("authentication.infrastructure.urls")),
]
