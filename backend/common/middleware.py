import ipaddress
import logging
from collections.abc import Callable

from django.conf import settings
from django.http import HttpRequest, HttpResponse, HttpResponseForbidden

logger = logging.getLogger("unigerman.security")


class StaffIPAllowlistMiddleware:
    """Middleware to enforce staff IP allowlist on administrative portal endpoints.

    Complies with Constitution Principle III & FR-004:
    - Obfuscated administrative URL path
    - Rejection of administrative requests originating from non-allowlisted IPs
    - Rejection of default/generic admin endpoints
    """

    def __init__(self, get_response: Callable[[HttpRequest], HttpResponse]) -> None:
        self.get_response = get_response
        self._admin_path = (
            "/" + getattr(settings, "ADMIN_URL_PATH", "secure-admin-portal/").strip("/") + "/"
        )
        self._generic_admin_paths = {"/admin/", "/admin", "/administrator/", "/administrator"}
        self._compiled_allowlist = []
        raw_allowlist = getattr(settings, "STAFF_IP_ALLOWLIST", ["127.0.0.1", "::1"])
        for entry in raw_allowlist:
            clean_entry = str(entry).strip()
            if clean_entry:
                try:
                    self._compiled_allowlist.append(ipaddress.ip_network(clean_entry, strict=False))
                except ValueError:
                    logger.error(
                        "Invalid IP or CIDR network in STAFF_IP_ALLOWLIST: %s", clean_entry
                    )

    def _get_client_ip(self, request: HttpRequest) -> str:
        x_forwarded_for = request.META.get("HTTP_X_FORWARDED_FOR")
        if x_forwarded_for:
            # Client IP is the first entry in X-Forwarded-For chain
            return x_forwarded_for.split(",")[0].strip()
        x_real_ip = request.META.get("HTTP_X_REAL_IP")
        if x_real_ip:
            return x_real_ip.strip()
        return request.META.get("REMOTE_ADDR", "").strip()

    def _is_ip_allowed(self, ip_str: str) -> bool:
        if not ip_str:
            return False
        try:
            client_ip = ipaddress.ip_address(ip_str)
        except ValueError:
            return False

        return any(client_ip in network for network in self._compiled_allowlist)

    def __call__(self, request: HttpRequest) -> HttpResponse:
        path = request.path

        # Reject probes targeting default/generic admin paths
        if path in self._generic_admin_paths or path.startswith("/admin/"):
            return HttpResponseForbidden(
                "Access denied: Administrative portal restricted to authorized staff networks."
            )

        # Check if request targets the configured admin portal
        if path == self._admin_path.rstrip("/") or path.startswith(self._admin_path):
            client_ip = self._get_client_ip(request)
            if not self._is_ip_allowed(client_ip):
                logger.warning(
                    "Unauthorized admin access attempt from IP %s to path %s",
                    client_ip,
                    path,
                )
                return HttpResponseForbidden(
                    "Access denied: Administrative portal restricted to authorized staff networks."
                )

        return self.get_response(request)
