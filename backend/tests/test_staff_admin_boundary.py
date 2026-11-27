"""Integration tests for Staff Administrative Boundary Defense & IP Allowlisting.

Validating:
- FR-014: Unlinked admin portal path
- FR-014.1: HTTP 403 Forbidden on non-allowlisted IPs
- FR-014.2: HTTP 404 Not Found on generic admin probes (/admin, /wp-admin, /administrator)
- SC-002: 0% false allowance for external non-allowlisted IPs
- SC-003: 0 disclosure of infrastructure on probing paths
"""

import pytest
from django.conf import settings
from django.test import Client


@pytest.fixture
def client():
    return Client()


@pytest.mark.django_db
class TestStaffAdminBoundarySecurity:
    """Tests reverse proxy & middleware perimeter defense."""

    def test_allowlisted_ip_can_reach_admin_portal(self, client):
        """Allowlisted IPs (127.0.0.1, 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16) can reach admin login."""
        admin_login_url = f"/{settings.ADMIN_URL_PATH.strip('/')}/login/"
        for allowed_ip in ["127.0.0.1", "10.5.10.20", "172.16.1.50", "192.168.1.100"]:
            response = client.get(
                admin_login_url,
                HTTP_X_REAL_IP=allowed_ip,
                REMOTE_ADDR=allowed_ip,
            )
            # Response should not be 403 Forbidden or 404 Not Found
            assert response.status_code in [200, 302], (
                f"Expected allowlisted IP {allowed_ip} to access admin portal, got {response.status_code}"
            )

    def test_non_allowlisted_ip_rejected_with_403(self, client):
        """Non-allowlisted external IP addresses are rejected with HTTP 403 Forbidden."""
        admin_login_url = f"/{settings.ADMIN_URL_PATH.strip('/')}/login/"
        untrusted_ips = ["203.0.113.5", "198.51.100.24", "8.8.8.8", "1.1.1.1", "45.33.32.156"]
        for bad_ip in untrusted_ips:
            response = client.get(
                admin_login_url,
                HTTP_X_REAL_IP=bad_ip,
                REMOTE_ADDR=bad_ip,
            )
            assert response.status_code == 403, (
                f"Expected untrusted IP {bad_ip} to receive 403 Forbidden, got {response.status_code}"
            )

    def test_probing_traps_return_404_regardless_of_ip(self, client):
        """Generic probing paths return HTTP 404 to disclose zero hints per FR-014.2."""
        probing_paths = [
            "/admin",
            "/admin/",
            "/administrator",
            "/administrator/",
            "/wp-admin",
            "/wp-admin/",
            "/backend-admin",
            "/backend-admin/",
        ]
        for path in probing_paths:
            # Test from localhost
            res_local = client.get(path, HTTP_X_REAL_IP="127.0.0.1", REMOTE_ADDR="127.0.0.1")
            assert res_local.status_code == 404, (
                f"Probing path {path} should return 404, got {res_local.status_code}"
            )

            # Test from external IP
            res_ext = client.get(path, HTTP_X_REAL_IP="203.0.113.10", REMOTE_ADDR="203.0.113.10")
            assert res_ext.status_code == 404, (
                f"Probing path {path} from external IP should return 404, got {res_ext.status_code}"
            )

    def test_header_precedence_prefers_x_real_ip(self, client):
        """Trusted reverse proxy X-Real-IP takes precedence over spoofed X-Forwarded-For."""
        # Spoofed X-Forwarded-For claims to be 127.0.0.1, but X-Real-IP is untrusted external IP
        admin_login_url = f"/{settings.ADMIN_URL_PATH.strip('/')}/login/"
        response = client.get(
            admin_login_url,
            HTTP_X_REAL_IP="203.0.113.5",
            HTTP_X_FORWARDED_FOR="127.0.0.1",
            REMOTE_ADDR="203.0.113.5",
        )
        assert response.status_code == 403, (
            "Spoofed X-Forwarded-For must not bypass X-Real-IP check"
        )

    def test_public_api_endpoints_unaffected_by_staff_ip_restrictions(self, client):
        """Public API routes remain accessible from any IP."""
        response = client.get(
            "/api/health/",
            HTTP_X_REAL_IP="203.0.113.50",
            REMOTE_ADDR="203.0.113.50",
        )
        assert response.status_code != 403
