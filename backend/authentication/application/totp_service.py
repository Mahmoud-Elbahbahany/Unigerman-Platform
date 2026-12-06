"""Application service for staff TOTP two-factor authentication and backup recovery codes.

Adheres to:
- RFC 6238 TOTP specification
- specs/006-staff-admin-2fa/data-model.md §2.2 (TOTPDevice & User.is_totp_enabled)
- specs/014-paymob-refunds-totp-recovery/data-model.md §2 (StaffTOTPRecoveryCode)
- Constitution Principle III & VII: Argon2-hashed single-use recovery codes, atomic consumption
"""

import base64
import logging
import secrets

import qrcode
import qrcode.image.svg
from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import check_password, make_password
from django.db import transaction
from django.utils import timezone
from django_otp.plugins.otp_totp.models import TOTPDevice

from authentication.infrastructure.models import StaffTOTPRecoveryCode
from authentication.infrastructure.rate_limiters import StaffTOTPRateLimiter

logger = logging.getLogger("unigerman.security")
User = get_user_model()

RECOVERY_CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"
RECOVERY_CODE_COUNT = 8


def _normalize_recovery_code(raw_code: str) -> str:
    return raw_code.strip().upper().replace("-", "").replace(" ", "")


def _generate_single_recovery_code() -> str:
    chars = "".join(secrets.choice(RECOVERY_CODE_ALPHABET) for _ in range(8))
    return f"{chars[:4]}-{chars[4:]}"


class TOTPService:
    """Manages staff TOTP enrollment, validation, QR generation, recovery codes, and device reset."""

    def __init__(self, rate_limiter: StaffTOTPRateLimiter | None = None):
        self.rate_limiter = rate_limiter or StaffTOTPRateLimiter()
        self.last_generated_recovery_codes: list[str] = []

    def get_or_create_unconfirmed_device(self, user) -> tuple[TOTPDevice, bool]:
        """Fetch existing unconfirmed device or create a new one."""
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

    def generate_recovery_codes_for_user(self, user) -> list[str]:
        """Generate 8 unique XXXX-XXXX recovery codes, store Argon2 hashes, return plaintext once."""
        plaintext_codes: list[str] = []
        seen: set[str] = set()
        while len(plaintext_codes) < RECOVERY_CODE_COUNT:
            code = _generate_single_recovery_code()
            if code not in seen:
                seen.add(code)
                plaintext_codes.append(code)

        with transaction.atomic():
            StaffTOTPRecoveryCode.objects.filter(user=user).delete()
            StaffTOTPRecoveryCode.objects.bulk_create(
                [
                    StaffTOTPRecoveryCode(
                        user=user,
                        code_hash=make_password(_normalize_recovery_code(code)),
                        is_used=False,
                    )
                    for code in plaintext_codes
                ]
            )

        self.last_generated_recovery_codes = list(plaintext_codes)
        return plaintext_codes

    def verify_and_confirm_device(self, user, token: str) -> bool:
        """Verify 6-digit TOTP token against unconfirmed device, activate 2FA, and issue 8 codes."""
        self.last_generated_recovery_codes = []
        if not token or len(token.strip()) != 6 or not token.strip().isdigit():
            return False

        device = TOTPDevice.objects.filter(user=user, confirmed=False).first()
        if not device:
            return False

        if device.verify_token(token.strip()):
            with transaction.atomic():
                device.confirmed = True
                device.save(update_fields=["confirmed", "last_t"])
                user.is_totp_enabled = True
                user.save(update_fields=["is_totp_enabled"])
                self.generate_recovery_codes_for_user(user)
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

    def consume_recovery_code(self, user, raw_code: str) -> tuple[bool, int]:
        """Verify and atomically consume a single-use backup recovery code.

        Uses atomic conditional UPDATE (is_used=False -> True, requiring updated == 1)
        to eliminate concurrent replay races.
        """
        normalized = _normalize_recovery_code(raw_code or "")
        if len(normalized) != 8 or any(ch not in RECOVERY_CODE_ALPHABET for ch in normalized):
            return False, 0

        candidates = list(StaffTOTPRecoveryCode.objects.filter(user=user, is_used=False))
        matched = None
        for candidate in candidates:
            if check_password(normalized, candidate.code_hash):
                matched = candidate
                break

        if not matched:
            return False, 0

        updated = StaffTOTPRecoveryCode.objects.filter(pk=matched.pk, is_used=False).update(
            is_used=True,
            used_at=timezone.now(),
        )
        if updated != 1:
            return False, 0

        remaining = StaffTOTPRecoveryCode.objects.filter(user=user, is_used=False).count()
        logger.info(
            "Staff user %s consumed a TOTP backup recovery code (%d remaining)",
            user.email,
            remaining,
        )
        return True, remaining

    def reset_totp_for_user(self, email: str) -> bool:
        """CLI Emergency recovery command backend: deletes TOTP devices and all recovery codes."""
        try:
            target_user = User.objects.get(email=email.strip().lower())
        except User.DoesNotExist:
            logger.warning("Emergency TOTP reset failed: user %s does not exist", email)
            return False

        if not (target_user.is_staff or target_user.is_superuser):
            logger.warning("Emergency TOTP reset failed: user %s is not staff", email)
            return False

        with transaction.atomic():
            deleted_count, _ = TOTPDevice.objects.filter(user=target_user).delete()
            codes_deleted, _ = StaffTOTPRecoveryCode.objects.filter(user=target_user).delete()
            target_user.is_totp_enabled = False
            target_user.save(update_fields=["is_totp_enabled"])

        self.rate_limiter.reset(user_id=target_user.email)
        logger.info(
            "Emergency TOTP reset completed for staff user %s (%d devices, %d recovery codes removed)",
            email,
            deleted_count,
            codes_deleted,
        )
        return True
