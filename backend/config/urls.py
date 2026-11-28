"""URL configuration for unigerman backend."""

from django.conf import settings
from django.http import Http404
from django.urls import include, path, re_path

from authentication.infrastructure.admin_site import staff_admin_site


def generic_probe_trap(request, *args, **kwargs):
    """Reject administrative discovery and probing scans with 404 per FR-014.2."""
    raise Http404("Resource not found")


urlpatterns = [
    # Allowlisted staff admin path configured from environment variable
    path(settings.ADMIN_URL_PATH, staff_admin_site.urls),
    # Common probing traps returning immediate HTTP 404 per FR-014.2
    re_path(r"^(admin|administrator|wp-admin|backend-admin)(/.*)?$", generic_probe_trap),
    # Core foundational and common API routes
    path("api/", include("common.urls")),
    # Course catalog and educational services API routes
    path("api/v1/", include("catalog.urls")),
    # Authentication, profile, and document vault API routes
    path("api/v1/", include("authentication.urls")),
    # Orders and checkout API routes
    path("api/v1/", include("orders.infrastructure.urls")),
    path("api/v1/", include("inquiries.urls")),
]
