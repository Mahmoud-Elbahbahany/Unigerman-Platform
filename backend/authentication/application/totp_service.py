"""Application service for staff TOTP two-factor authentication.

Adheres to:
- RFC 6238 TOTP specification
- specs/006-staff-admin-2fa/data-model.md §2.2 (TOTPDevice & User.is_totp_enabled)
- Constitution Principle VII: Auditability & Security
"""

import base64
import logging

import qrcode
import qrcode.image.svg
from django.contrib.auth import get_user_model
from django_otp.plugins.otp_totp.models import TOTPDevice

from authentication.infrastructure.rate_limiters import StaffTOTPRateLimiter

logger = logging.getLogger("unigerman.security")
User = get_user_model()


class TOTPService:
    """Manages staff TOTP enrollment, validation, QR generation, and device reset."""

    def __init__(self, rate_limiter: StaffTOTPRateLimiter | None = None):
        self.rate_limiter = rate_limiter or StaffTOTPRateLimiter()

    def get_or_create_unconfirmed_device(self, user) -> tuple[TOTPDevice, bool]:
        """Fetch existing unconfirmed device or create a new one.

        Citing data-model.md §2.2:
        - name: "default"
        - step: 30 seconds
        - digits: 6
        - tolerance: 1 (±30s drift)
        - confirmed: False
        Secret stability: Reloading setup does NOT generate a new secret.
        """
        existing = TOTPDevice.objects.filter(user=user, confirmed=False).first()
        if existing:
            return existing, False

        device = TOTPDevice.objects.create(
            user=user,
            name="default",
            step=30,
            digits=6,
            tolerance=1,
            confirmed=False,
        )
        return device, True

    def generate_qr_code_b64(self, device: TOTPDevice) -> str:
        """Generate base64 encoded SVG QR code for the otpauth:// URI."""
        otp_uri = device.config_url
        qr = qrcode.QRCode(
            version=1,
            error_correction=qrcode.constants.ERROR_CORRECT_L,
            box_size=6,
            border=2,
            image_factory=qrcode.image.svg.SvgPathImage,
        )
        qr.add_data(otp_uri)
        qr.make(fit=True)
        img = qr.make_image()
        svg_bytes = img.to_string()
        return base64.b64encode(svg_bytes).decode("utf-8")

    def verify_and_confirm_device(self, user, token: str) -> bool:
        """Verify 6-digit TOTP token against unconfirmed device and activate 2FA.

        Citing data-model.md §2.2:
        - tolerance: 1 window step (±30 seconds)
        - On success: device.confirmed = True, User.is_totp_enabled = True
        """
        if not token or len(token.strip()) != 6 or not token.strip().isdigit():
            return False

        device = TOTPDevice.objects.filter(user=user, confirmed=False).first()
        if not device:
            return False

        # verify_token handles step=30, tolerance=1, and anti-replay (last_t)
        if device.verify_token(token.strip()):
            device.confirmed = True
            device.save(update_fields=["confirmed", "last_t"])
            user.is_totp_enabled = True
            user.save(update_fields=["is_totp_enabled"])
            logger.info("User %s successfully confirmed TOTP device %s", user.email, device.id)
            return True

        return False

    def verify_token_for_user(self, user, token: str) -> bool:
        """Verify 6-digit TOTP token for staff member with confirmed device."""
        if not token or len(token.strip()) != 6 or not token.strip().isdigit():
            return False

        device = TOTPDevice.objects.filter(user=user, confirmed=True).first()
        if not device:
            return False

        return bool(device.verify_token(token.strip()))

    def reset_totp_for_user(self, email: str) -> bool:
        """CLI Emergency recovery command backend.

        Citing contracts/staff-admin-security.json §cli_commands.reset_totp_device:
        - Deletes all TOTP devices for user
        - Sets user.is_totp_enabled = False
        - Resets rate limit counters
        """
        try:
            target_user = User.objects.get(email=email.strip().lower())
        except User.DoesNotExist:
            logger.warning("Emergency TOTP reset failed: user %s does not exist", email)
            return False

        if not (target_user.is_staff or target_user.is_superuser):
            logger.warning("Emergency TOTP reset failed: user %s is not staff", email)
            return False

        # Delete all devices
        deleted_count, _ = TOTPDevice.objects.filter(user=target_user).delete()
        target_user.is_totp_enabled = False
        target_user.save(update_fields=["is_totp_enabled"])

        # Reset rate limiter
        self.rate_limiter.reset(user_id=target_user.email)
        logger.info(
            "Emergency TOTP reset completed for staff user %s (%d devices removed)",
            email,
            deleted_count,
        )
        return True
