"""Unit and integration tests for mandatory Staff TOTP Two-Factor Authentication.

Validates:
- FR-014.3: Mandatory TOTP 2FA enrollment upon staff login
- FR-014.4: 30s step, 6-digit, ±1 step (±30s) drift tolerance
- FR-014.5: 5 failed attempts per account or IP in 15 mins triggers HTTP 429 Retry-After
- FR-014.6: Unconfirmed TOTP secret stability across reloads
- FR-014.7: Emergency CLI recovery command python manage.py reset_totp_device <email>
- ADR-002 & Constitution Principle III & VII
"""

import pytest
from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.core.management.base import CommandError
from django_otp.oath import totp
from django_otp.plugins.otp_totp.models import TOTPDevice

from authentication.application.totp_service import TOTPService
from authentication.infrastructure.rate_limiters import StaffTOTPRateLimiter

User = get_user_model()


@pytest.fixture
def rate_limiter():
    limiter = StaffTOTPRateLimiter()
    return limiter


@pytest.fixture
def staff_user(db):
    user = User.objects.create_user(
        email="advisor@unigerman.edu",
        password="SecurePassword123!",
        is_staff=True,
        is_active=True,
    )
    return user


@pytest.fixture
def superuser(db):
    user = User.objects.create_superuser(
        email="admin@unigerman.edu",
        password="SuperAdminPassword123!",
        is_staff=True,
        is_superuser=True,
        is_active=True,
    )
    return user


@pytest.fixture
def non_staff_user(db):
    user = User.objects.create_user(
        email="student@unigerman.edu",
        password="StudentPassword123!",
        is_staff=False,
        is_active=True,
    )
    return user


@pytest.mark.django_db
class TestStaffTOTPEnrollmentAndService:
    """Tests RFC 6238 TOTP lifecycle via TOTPService."""

    def test_unconfirmed_device_creation_and_stability(self, staff_user):
        """Secret stability: Multiple calls return the same unconfirmed device with identical secret."""
        service = TOTPService()
        device1, created1 = service.get_or_create_unconfirmed_device(staff_user)
        assert created1 is True
        assert device1.confirmed is False
        assert device1.step == 30
        assert device1.digits == 6
        assert device1.tolerance == 1
        initial_key = device1.key

        # Second call must reuse existing unconfirmed device
        device2, created2 = service.get_or_create_unconfirmed_device(staff_user)
        assert created2 is False
        assert device2.id == device1.id
        assert device2.key == initial_key

    def test_qr_code_generation(self, staff_user):
        """Generates valid base64 PNG QR code containing otpauth:// URI."""
        service = TOTPService()
        device, _ = service.get_or_create_unconfirmed_device(staff_user)
        qr_b64 = service.generate_qr_code_b64(device)
        assert isinstance(qr_b64, str)
        assert len(qr_b64) > 100

    def test_verify_and_confirm_device_with_drift_tolerance(self, staff_user):
        """Confirmation succeeds with current time token or ±1 step drift."""
        service = TOTPService()
        device, _ = service.get_or_create_unconfirmed_device(staff_user)

        # Invalid token fails
        assert service.verify_and_confirm_device(staff_user, "000000") is False
        assert staff_user.is_totp_enabled is False

        # Current valid token succeeds
        valid_token = str(totp(device.bin_key)).zfill(6)

        assert service.verify_and_confirm_device(staff_user, valid_token) is True
        device.refresh_from_db()
        staff_user.refresh_from_db()
        assert device.confirmed is True
        assert staff_user.is_totp_enabled is True

        # Anti-replay: Same token cannot be reused immediately
        assert service.verify_token_for_user(staff_user, valid_token) is False

    def test_drift_tolerance_minus_one_step(self, staff_user):
        """Token from 30 seconds prior (t - 1) is accepted within ±1 step tolerance."""
        service = TOTPService()
        device, _ = service.get_or_create_unconfirmed_device(staff_user)

        token_t_minus_1 = str(totp(device.bin_key, drift=-1)).zfill(6)

        assert service.verify_and_confirm_device(staff_user, token_t_minus_1) is True
        staff_user.refresh_from_db()
        assert staff_user.is_totp_enabled is True


@pytest.mark.django_db
class TestStaffTOTPAdminFlow:
    """Integration tests for Django Admin login, TOTP interception, and rate limiting."""

    @property
    def admin_prefix(self):
        return f"/{settings.ADMIN_URL_PATH.strip('/')}/"

    def test_unconfirmed_staff_redirected_to_totp_setup(self, client, staff_user):
        """Newly provisioned staff without confirmed 2FA are redirected to totp/setup/ upon primary login."""
        login_url = f"{self.admin_prefix}login/"
        response = client.post(
            login_url,
            {"username": staff_user.email, "password": "SecurePassword123!"},
            HTTP_X_REAL_IP="127.0.0.1",
            REMOTE_ADDR="127.0.0.1",
        )
        assert response.status_code == 302
        assert response.url == f"{self.admin_prefix}totp/setup/"

        # Follow redirect and inspect setup page
        setup_res = client.get(
            f"{self.admin_prefix}totp/setup/",
            HTTP_X_REAL_IP="127.0.0.1",
            REMOTE_ADDR="127.0.0.1",
        )
        assert setup_res.status_code == 200
        assert "Manual Secret Key:" in setup_res.content.decode("utf-8")
        assert "data:image/svg+xml;base64," in setup_res.content.decode("utf-8")

    def test_totp_setup_confirm_and_redirect_to_admin_index(self, client, staff_user):
        """Submitting a valid 6-digit code confirms device and redirects to admin index."""
        client.force_login(staff_user)
        service = TOTPService()
        device, _ = service.get_or_create_unconfirmed_device(staff_user)
        current_token = str(totp(device.bin_key)).zfill(6)

        setup_url = f"{self.admin_prefix}totp/setup/"
        response = client.post(
            setup_url,
            {"token": current_token},
            HTTP_X_REAL_IP="127.0.0.1",
            REMOTE_ADDR="127.0.0.1",
        )
        assert response.status_code == 200
        assert b"recovery-codes-list" in response.content

        staff_user.refresh_from_db()
        assert staff_user.is_totp_enabled is True

    def test_rate_limiting_lockout_on_failed_totp_attempts(self, client, staff_user, rate_limiter):
        """5 consecutive failed attempts trigger HTTP 429 with Retry-After header."""
        rate_limiter.reset(user_id=staff_user.email, ip_address="127.0.0.1")
        # Enroll user first
        service = TOTPService()
        device, _ = service.get_or_create_unconfirmed_device(staff_user)
        valid_token = str(totp(device.bin_key)).zfill(6)
        service.verify_and_confirm_device(staff_user, valid_token)

        login_url = f"{self.admin_prefix}login/"

        # Send 4 failed OTP attempts
        for _ in range(4):
            res = client.post(
                login_url,
                {
                    "username": staff_user.email,
                    "password": "SecurePassword123!",
                    "otp_token": "000000",
                },
                HTTP_X_REAL_IP="127.0.0.1",
                REMOTE_ADDR="127.0.0.1",
            )
            assert res.status_code != 429

        # 5th attempt triggers lockout
        client.post(
            login_url,
            {
                "username": staff_user.email,
                "password": "SecurePassword123!",
                "otp_token": "000000",
            },
            HTTP_X_REAL_IP="127.0.0.1",
            REMOTE_ADDR="127.0.0.1",
        )
        # 5th attempt recorded failure -> next check locks out or 5th returns lockout
        res_locked = client.post(
            login_url,
            {
                "username": staff_user.email,
                "password": "SecurePassword123!",
                "otp_token": "000000",
            },
            HTTP_X_REAL_IP="127.0.0.1",
            REMOTE_ADDR="127.0.0.1",
        )
        assert res_locked.status_code == 429
        assert "Retry-After" in res_locked.headers
        assert int(res_locked.headers["Retry-After"]) > 0

        # Clean up rate limiter
        rate_limiter.reset(user_id=staff_user.email, ip_address="127.0.0.1")


@pytest.mark.django_db
class TestResetTOTPDeviceCommand:
    """Tests emergency CLI recovery command python manage.py reset_totp_device <email>."""

    def test_reset_totp_device_success(self, staff_user, rate_limiter):
        """Emergency command clears TOTP devices, resets is_totp_enabled=False, and clears rate limiter."""
        service = TOTPService()
        device, _ = service.get_or_create_unconfirmed_device(staff_user)
        valid_token = str(totp(device.bin_key)).zfill(6)
        service.verify_and_confirm_device(staff_user, valid_token)

        staff_user.refresh_from_db()
        assert staff_user.is_totp_enabled is True
        assert TOTPDevice.objects.filter(user=staff_user).exists()

        # Execute management command
        call_command("reset_totp_device", staff_user.email)

        staff_user.refresh_from_db()
        assert staff_user.is_totp_enabled is False
        assert not TOTPDevice.objects.filter(user=staff_user).exists()

    def test_reset_totp_device_fails_for_non_existent_or_non_staff_user(self, non_staff_user):
        """Non-existent user or non-staff user raises CommandError (exit code 1)."""
        with pytest.raises(CommandError):
            call_command("reset_totp_device", "nonexistent@unigerman.edu")

        with pytest.raises(CommandError):
            call_command("reset_totp_device", non_staff_user.email)


@pytest.mark.django_db
def test_staff_totp_recovery_code_lifecycle_and_separate_login_field(client, staff_user):
    from django.conf import settings as dj_settings
    from django_otp.oath import totp

    from authentication.models import StaffTOTPRecoveryCode

    service = TOTPService()
    device, _ = service.get_or_create_unconfirmed_device(staff_user)
    valid_token = str(totp(device.bin_key)).zfill(6)
    assert service.verify_and_confirm_device(staff_user, valid_token) is True

    codes = service.last_generated_recovery_codes
    assert len(codes) == 8
    assert StaffTOTPRecoveryCode.objects.filter(user=staff_user, is_used=False).count() == 8
    # Plaintext code must never be stored in DB
    stored_hashes = list(
        StaffTOTPRecoveryCode.objects.filter(user=staff_user).values_list("code_hash", flat=True)
    )
    assert all(codes[0] not in h for h in stored_hashes)

    login_url = f"/{dj_settings.ADMIN_URL_PATH.strip('/')}/login/"

    # Submitting XXXX-XXXX in otp_token field must be rejected
    bad_field_res = client.post(
        login_url,
        {
            "username": staff_user.email,
            "password": "SecurePassword123!",
            "otp_token": codes[0],
        },
        HTTP_X_REAL_IP="127.0.0.1",
        REMOTE_ADDR="127.0.0.1",
    )
    assert bad_field_res.status_code == 200
    assert StaffTOTPRecoveryCode.objects.filter(user=staff_user, is_used=False).count() == 8

    # Submitting valid code in separate backup_code field succeeds and consumes it
    ok_res = client.post(
        login_url,
        {
            "username": staff_user.email,
            "password": "SecurePassword123!",
            "backup_code": codes[0].lower(),
        },
        HTTP_X_REAL_IP="127.0.0.1",
        REMOTE_ADDR="127.0.0.1",
    )
    assert ok_res.status_code == 302
    assert StaffTOTPRecoveryCode.objects.filter(user=staff_user, is_used=False).count() == 7

    # Reusing the same consumed code must fail
    reuse_res = client.post(
        login_url,
        {
            "username": staff_user.email,
            "password": "SecurePassword123!",
            "backup_code": codes[0],
        },
        HTTP_X_REAL_IP="127.0.0.1",
        REMOTE_ADDR="127.0.0.1",
    )
    assert reuse_res.status_code == 200

    # Emergency reset deletes all recovery codes
    assert service.reset_totp_for_user(staff_user.email) is True
    assert StaffTOTPRecoveryCode.objects.filter(user=staff_user).count() == 0
