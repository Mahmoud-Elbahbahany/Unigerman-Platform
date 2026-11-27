"""Tests for Staff IP Allowlist Middleware & Administrative Access Security.

Complies with:
- Constitution Principle III: Administrative Access Restriction & Obfuscation
- Spec FR-004: Routing only non-default admin path from allowlisted staff network
"""

import pytest
from django.conf import settings
from django.test import Client, RequestFactory

from common.middleware import StaffIPAllowlistMiddleware


@pytest.fixture
def rf():
    return RequestFactory()


@pytest.fixture
def dummy_response():
    def _view(request):
        from django.http import HttpResponse

        return HttpResponse("OK: Admin View Reached", status=200)

    return _view


@pytest.mark.django_db
class TestStaffIPAllowlistMiddleware:
    """Unit tests for StaffIPAllowlistMiddleware."""

    def test_allowlisted_ip_allowed(self, rf, dummy_response):
        """Allowlisted IP (127.0.0.1) should access administrative portal."""
        middleware = StaffIPAllowlistMiddleware(dummy_response)
        admin_path = "/" + settings.ADMIN_URL_PATH.strip("/") + "/"
        request = rf.get(admin_path, REMOTE_ADDR="127.0.0.1")

        response = middleware(request)
        assert response.status_code == 200
        assert b"OK: Admin View Reached" in response.content

    def test_cidr_network_allowed(self, rf, dummy_response):
        """IP within allowlisted CIDR network (e.g. 10.0.1.50 in 10.0.0.0/8) should be permitted."""
        middleware = StaffIPAllowlistMiddleware(dummy_response)
        admin_path = "/" + settings.ADMIN_URL_PATH.strip("/") + "/"
        request = rf.get(admin_path, REMOTE_ADDR="10.0.1.50")

        response = middleware(request)
        assert response.status_code == 200

    def test_non_allowlisted_ip_forbidden(self, rf, dummy_response):
        """External/unauthorized IP (e.g. 203.0.113.195) must receive HTTP 403 Forbidden."""
        middleware = StaffIPAllowlistMiddleware(dummy_response)
        admin_path = "/" + settings.ADMIN_URL_PATH.strip("/") + "/"
        request = rf.get(admin_path, REMOTE_ADDR="203.0.113.195")

        response = middleware(request)
        assert response.status_code == 403
        assert (
            b"Access denied: Administrative portal restricted to authorized staff networks."
            in response.content
        )

    def test_x_forwarded_for_first_ip_evaluated(self, rf, dummy_response):
        """X-Forwarded-For should take first client IP into account."""
        middleware = StaffIPAllowlistMiddleware(dummy_response)
        admin_path = "/" + settings.ADMIN_URL_PATH.strip("/") + "/"

        # Spoofed/forwarded with forbidden client IP first
        request = rf.get(
            admin_path,
            REMOTE_ADDR="127.0.0.1",
            HTTP_X_FORWARDED_FOR="198.51.100.22, 10.0.0.1",
        )
        response = middleware(request)
        assert response.status_code == 403

        # Forwarded with allowed client IP first
        request_allowed = rf.get(
            admin_path,
            REMOTE_ADDR="172.18.0.2",
            HTTP_X_FORWARDED_FOR="10.5.5.5, 172.18.0.2",
        )
        response_allowed = middleware(request_allowed)
        assert response_allowed.status_code == 200

    def test_default_admin_probes_rejected_regardless_of_ip(self, rf, dummy_response):
        """Generic admin probes (/admin/, /admin) must be rejected with HTTP 404 (or 403) per FR-014.2."""
        middleware = StaffIPAllowlistMiddleware(dummy_response)
        request = rf.get("/admin/", REMOTE_ADDR="127.0.0.1")

        response = middleware(request)
        assert response.status_code in [403, 404]

    def test_public_endpoints_unaffected_by_staff_middleware(self, rf, dummy_response):
        """Public API endpoints should pass through unimpeded for all IPs."""
        middleware = StaffIPAllowlistMiddleware(dummy_response)
        request = rf.get("/api/health/", REMOTE_ADDR="203.0.113.195")

        response = middleware(request)
        assert response.status_code == 200


@pytest.mark.django_db
class TestAdminClientIntegration:
    """Integration test using Django test Client simulating live request dispatch."""

    def test_admin_portal_accessible_from_localhost(self):
        client = Client(REMOTE_ADDR="127.0.0.1")
        admin_path = "/" + settings.ADMIN_URL_PATH.strip("/") + "/"
        response = client.get(admin_path)
        # Django admin returns 302 redirect to login or 200 login page, NOT 403
        assert response.status_code in [200, 302]

    def test_admin_portal_blocked_from_external_ip(self):
        client = Client(REMOTE_ADDR="198.51.100.77")
        admin_path = "/" + settings.ADMIN_URL_PATH.strip("/") + "/"
        response = client.get(admin_path)
        assert response.status_code == 403
        assert (
            b"Access denied: Administrative portal restricted to authorized staff networks."
            in response.content
        )

    def test_generic_admin_url_is_blocked(self):
        client = Client(REMOTE_ADDR="127.0.0.1")
        response = client.get("/admin/")
        assert response.status_code in [403, 404]
