"""Authentication & staff administration security middleware.

Adhering to:
- Constitution Principle III (Amended v2.1.0): 60-minute staff administrative idle timeout
- FR-014 & FR-014.7: Staff session termination after 60 minutes without requests
- FR-014.1 & TM-005: Defense-in-depth IP allowlist assertion behind Nginx
"""

import ipaddress
import logging
import time
from collections.abc import Callable

from django.conf import settings
from django.http import (
    HttpRequest,
    HttpResponse,
    HttpResponseForbidden,
    HttpResponseNotFound,
    HttpResponseRedirect,
)

logger = logging.getLogger("authentication.security")


class StaffSessionIdleTimeoutMiddleware:
    """Enforces 60-minute inactivity timeout exclusively on staff administrative sessions.

    Student sessions in the React SPA strictly preserve the 14-day default session lifetime.
    """

    IDLE_TIMEOUT_SECONDS = 3600  # 60 minutes per FR-014.7 & Constitution Principle III
    WRITE_THROTTLE_SECONDS = (
        300  # 300s write-throttling per plan.md §4.1 to prevent session DB bloat
    )

    def __init__(self, get_response: Callable[[HttpRequest], HttpResponse]) -> None:
        self.get_response = get_response
        self._admin_path = (
            "/" + getattr(settings, "ADMIN_URL_PATH", "secure-admin-portal/").strip("/") + "/"
        )

    def __call__(self, request: HttpRequest) -> HttpResponse:
        from authentication.infrastructure.audit import clear_current_request, set_current_request

        set_current_request(request)
        try:
            path = request.path

            # Apply timeout checks only for requests under the admin portal path
            if path == self._admin_path.rstrip("/") or path.startswith(self._admin_path):
                user = getattr(request, "user", None)
                if user and user.is_authenticated and (user.is_staff or user.is_superuser):
                    now = int(time.time())
                    last_activity = request.session.get("last_staff_activity")

                    if last_activity and (now - last_activity) > self.IDLE_TIMEOUT_SECONDS:
                        logger.info(
                            "Staff session for %s expired due to 60-minute inactivity timeout.",
                            user.email,
                        )
                        request.session.flush()
                        # Redirect to admin login with expiration warning
                        login_url = self._admin_path + "login/?timed_out=1"
                        return HttpResponseRedirect(login_url)

                    # Record current activity timestamp with 300-second write-throttling
                    if not last_activity or (now - last_activity) >= self.WRITE_THROTTLE_SECONDS:
                        request.session["last_staff_activity"] = now

            return self.get_response(request)
        finally:
            clear_current_request()


class StaffIPDefenseMiddleware:
    """Defense-in-depth middleware verifying client IP against STAFF_IP_ALLOWLIST.

    Acts as secondary protection behind Nginx reverse proxy.
    """

    def __init__(self, get_response: Callable[[HttpRequest], HttpResponse]) -> None:
        self.get_response = get_response
        self._admin_path = (
            "/" + getattr(settings, "ADMIN_URL_PATH", "secure-admin-portal/").strip("/") + "/"
        )
        self._generic_probes = {
            "/admin",
            "/admin/",
            "/administrator",
            "/administrator/",
            "/wp-admin",
            "/wp-admin/",
            "/backend-admin",
        }
        self._compiled_allowlist = []
        raw_allowlist = getattr(
            settings,
            "STAFF_IP_ALLOWLIST",
            ["127.0.0.1", "10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16"],
        )
        for entry in raw_allowlist:
            clean_entry = str(entry).strip()
            if clean_entry:
                try:
                    self._compiled_allowlist.append(ipaddress.ip_network(clean_entry, strict=False))
                except ValueError:
                    logger.error("Invalid CIDR network in STAFF_IP_ALLOWLIST: %s", clean_entry)

    def _get_client_ip(self, request: HttpRequest) -> str:
        # Prefer X-Real-IP set by trusted Nginx reverse proxy
        x_real_ip = request.META.get("HTTP_X_REAL_IP")
        if x_real_ip:
            return x_real_ip.strip()
        x_forwarded_for = request.META.get("HTTP_X_FORWARDED_FOR")
        if x_forwarded_for:
            return x_forwarded_for.split(",")[0].strip()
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

        # Reject generic administrative probing paths immediately with 404 per FR-014.2
        if path in self._generic_probes or path.startswith("/admin/"):
            return HttpResponseNotFound("Resource not found")

        # Check admin portal path
        if path == self._admin_path.rstrip("/") or path.startswith(self._admin_path):
            client_ip = self._get_client_ip(request)
            if not self._is_ip_allowed(client_ip):
                logger.warning(
                    "Staff admin access blocked for untrusted IP: %s (path: %s)", client_ip, path
                )
                return HttpResponseForbidden(
                    "Access denied: Administrative portal restricted to authorized staff networks."
                )

        return self.get_response(request)
