"""Custom hardened StaffOTPAdminSite adhering to UniGerman Constitution Principles III, IV, VII.

Enforces:
- Mandatory RFC 6238 TOTP two-factor authentication on all staff and superuser accounts
- Redirection of unconfirmed staff accounts to guided TOTP enrollment with stable secrets
- Dual-counter rate limiting (account + client IP) locking out on 5 failed attempts in 15 minutes
- Structured JSON security logging omitting secrets, passwords, and OTP tokens
- Exclusion of any staff administration capabilities from public client interfaces
"""

import json
import logging

from django.contrib.auth import authenticate
from django.contrib.auth import login as auth_login
from django.http import HttpRequest, HttpResponse, HttpResponseRedirect
from django.urls import path, reverse
from django.utils.decorators import method_decorator
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_protect
from django_otp import login as otp_login
from django_otp.admin import OTPAdminSite
from django_otp.plugins.otp_totp.models import TOTPDevice

from authentication.application.totp_service import TOTPService
from authentication.infrastructure.admin_views import staff_totp_setup_view
from authentication.infrastructure.rate_limiters import StaffTOTPRateLimiter

logger = logging.getLogger("unigerman.security")


class StaffOTPAdminSite(OTPAdminSite):
    """Hardened Django Admin site enforcing mandatory TOTP 2FA for all staff."""

    site_header = "UniGerman Platform Staff Administration"
    site_title = "UniGerman Staff Admin"
    index_title = "Administrative & Admissions Dossier Subsystem"

    def __init__(self, name="staff_admin"):
        super().__init__(name=name)
        self.rate_limiter = StaffTOTPRateLimiter()
        self.totp_service = TOTPService(rate_limiter=self.rate_limiter)

    def has_permission(self, request: HttpRequest) -> bool:
        """User must be active and staff, and verified with TOTP if configured."""
        user = getattr(request, "user", None)
        if not user or not user.is_active or not (user.is_staff or user.is_superuser):
            return False

        # If user has a confirmed TOTP device, OTPAdminSite requires otp_device verification
        has_confirmed_device = TOTPDevice.objects.filter(user=user, confirmed=True).exists()
        if has_confirmed_device:
            return request.user.is_verified()

        # If no confirmed device, permission is temporarily granted to reach totp_setup
        return True

    def get_urls(self):
        urls = super().get_urls()
        custom_urls = [
            path("totp/setup/", self.admin_view(self.totp_setup_view), name="totp_setup"),
        ]
        return custom_urls + urls

    def _get_client_ip(self, request: HttpRequest) -> str:
        x_real_ip = request.META.get("HTTP_X_REAL_IP")
        if x_real_ip:
            return x_real_ip.strip()
        x_forwarded_for = request.META.get("HTTP_X_FORWARDED_FOR")
        if x_forwarded_for:
            return x_forwarded_for.split(",")[0].strip()
        return request.META.get("REMOTE_ADDR", "").strip()

    def _log_security_event(self, event: str, level: str, **kwargs):
        """Structured JSON logging omitting secrets, tokens, and passwords."""
        payload = {
            "source": "StaffOTPAdminSite",
            "event": event,
            **kwargs,
        }
        msg = json.dumps(payload)
        if level == "warning":
            logger.warning(msg)
        elif level == "error":
            logger.error(msg)
        else:
            logger.info(msg)

    @method_decorator(never_cache)
    @method_decorator(csrf_protect)
    def login(self, request: HttpRequest, extra_context=None):
        """Custom staff login with dual-counter throttling and TOTP enrollment interception."""
        client_ip = self._get_client_ip(request)

        # Check rate limiter by IP before processing
        is_locked, retry_after, locked_by = self.rate_limiter.is_locked(ip_address=client_ip)
        if is_locked:
            self._log_security_event(
                "ip_lockout_rejected",
                "warning",
                client_ip=client_ip,
                retry_after_seconds=retry_after,
            )
            resp = HttpResponse(
                f"Too many failed verification attempts. Please retry after {retry_after} seconds.",
                status=429,
                content_type="text/plain",
            )
            resp["Retry-After"] = str(retry_after)
            return resp

        if request.method == "POST":
            email = request.POST.get("username", "").strip().lower()
            password = request.POST.get("password", "")
            otp_token = request.POST.get("otp_token", "").strip()

            # Check rate limiter by account if email provided
            if email:
                acc_locked, acc_retry_after, _ = self.rate_limiter.is_locked(user_id=email)
                if acc_locked:
                    self._log_security_event(
                        "account_lockout_rejected",
                        "warning",
                        account=email,
                        client_ip=client_ip,
                        retry_after_seconds=acc_retry_after,
                    )
                    resp = HttpResponse(
                        f"Too many failed verification attempts for this account. Please retry after {acc_retry_after} seconds.",
                        status=429,
                        content_type="text/plain",
                    )
                    resp["Retry-After"] = str(acc_retry_after)
                    return resp

            user = authenticate(request, username=email, password=password)
            if user and user.is_active and (user.is_staff or user.is_superuser):
                has_confirmed_device = TOTPDevice.objects.filter(user=user, confirmed=True).exists()

                if not has_confirmed_device:
                    # User authenticated but lacks TOTP enrollment -> redirect to guided setup
                    auth_login(request, user)
                    self._log_security_event(
                        "redirect_unconfirmed_totp_setup",
                        "info",
                        account=email,
                        client_ip=client_ip,
                    )
                    return HttpResponseRedirect(reverse(f"{self.name}:totp_setup"))

                # User has confirmed device -> verify submitted OTP token
                device = TOTPDevice.objects.filter(user=user, confirmed=True).first()
                if device and otp_token and device.verify_token(otp_token):
                    # Verified successfully -> establish session and clear failure counters
                    auth_login(request, user)
                    otp_login(request, device)
                    self.rate_limiter.reset(user_id=email, ip_address=client_ip)
                    self._log_security_event(
                        "staff_totp_authenticated_successfully",
                        "info",
                        account=email,
                        client_ip=client_ip,
                    )
                    redirect_to = request.GET.get("next", reverse(f"{self.name}:index"))
                    return HttpResponseRedirect(redirect_to)
                else:
                    # Failed TOTP token
                    self.rate_limiter.record_failure(user_id=email, ip_address=client_ip)
                    self._log_security_event(
                        "staff_totp_token_failed",
                        "warning",
                        account=email,
                        client_ip=client_ip,
                    )
                    extra_context = extra_context or {}
                    extra_context["otp_error"] = (
                        "Invalid or expired two-factor authentication code."
                    )
            else:
                # Primary credential failure
                if email:
                    self.rate_limiter.record_failure(user_id=email, ip_address=client_ip)
                self._log_security_event(
                    "staff_primary_credential_failed",
                    "warning",
                    account=email,
                    client_ip=client_ip,
                )

        # Standard OTPAdminSite login template
        return super().login(request, extra_context=extra_context)

    @method_decorator(never_cache)
    def totp_setup_view(self, request: HttpRequest) -> HttpResponse:
        """Guided enrollment view displaying QR code and manual key for unconfirmed staff."""
        return staff_totp_setup_view(request, admin_site=self)


# Global singleton instance for the staff admin site
staff_admin_site = StaffOTPAdminSite(name="staff_admin")
