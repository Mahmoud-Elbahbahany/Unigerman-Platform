"""Administrative views for staff security and TOTP two-factor enrollment.

Adheres to:
- specs/006-staff-admin-2fa/data-model.md §2.2
- specs/006-staff-admin-2fa/contracts/staff-admin-security.json §admin_totp_setup_view & §admin_totp_confirm
- Constitution Principle VII: Auditability & Security
"""

import base64
import logging

from django.contrib import messages
from django.http import HttpRequest, HttpResponse, HttpResponseRedirect
from django.shortcuts import render
from django.urls import reverse
from django_otp import login as otp_login
from django_otp.plugins.otp_totp.models import TOTPDevice

from authentication.application.totp_service import TOTPService

logger = logging.getLogger("unigerman.security")


def staff_totp_setup_view(request: HttpRequest, admin_site=None) -> HttpResponse:
    """Guided enrollment view displaying QR code and Base32 key for unconfirmed staff.

    Citing contracts/staff-admin-security.json §admin_totp_setup_view and §admin_totp_confirm.
    """
    site_name = getattr(admin_site, "name", "staff_admin") if admin_site else "staff_admin"
    user = request.user
    if not user.is_authenticated or not (user.is_staff or user.is_superuser):
        return HttpResponseRedirect(reverse(f"{site_name}:login"))

    # If already confirmed, redirect directly to admin index
    if TOTPDevice.objects.filter(user=user, confirmed=True).exists():
        return HttpResponseRedirect(reverse(f"{site_name}:index"))

    totp_service = TOTPService()
    device, _ = totp_service.get_or_create_unconfirmed_device(user)

    error_message = None
    if request.method == "POST":
        token = request.POST.get("token", "").strip()
        if totp_service.verify_and_confirm_device(user, token):
            otp_login(request, device)
            logger.info("Staff user %s successfully enrolled TOTP device %s", user.email, device.id)
            messages.success(request, "Two-factor authentication device verified and activated.")
            each_ctx = admin_site.each_context(request) if admin_site else {}
            context = {
                **each_ctx,
                "title": "Save Your Backup Recovery Codes",
                "recovery_codes": totp_service.last_generated_recovery_codes,
                "admin_index_url": reverse(f"{site_name}:index"),
            }
            return render(request, "admin/totp_setup.html", context)
        else:
            error_message = "Invalid 6-digit code. Please verify the code in your authenticator app and try again."

    qr_b64 = totp_service.generate_qr_code_b64(device)
    base32_secret = base64.b32encode(device.bin_key).decode("utf-8")

    each_ctx = admin_site.each_context(request) if admin_site else {}
    context = {
        **each_ctx,
        "title": "Set Up Two-Factor Authentication (TOTP)",
        "device": device,
        "secret_key": base32_secret,
        "qr_image_b64": qr_b64,
        "error_message": error_message,
    }
    return render(request, "admin/totp_setup.html", context)
