"""Backend integration tests for Student Registration, Argon2 Session Auth, and Rate Limiting.

Adheres strictly to:
- Constitution Principle III (Session cookies, Argon2 hashing, 15-min lockout, zero localStorage tokens)
- User Story 1 (P1 MVP)
"""

from unittest.mock import patch

import pytest
from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import identify_hasher
from rest_framework import status
from rest_framework.test import APIClient

from authentication.domain.entities import TokenType
from authentication.infrastructure.models import AuthToken
from authentication.infrastructure.rate_limiters import LoginRateLimiter

User = get_user_model()


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture(autouse=True)
def clear_rate_limits():
    """Clear rate limiting keys in Redis before each test."""
    limiter = LoginRateLimiter()
    if limiter.client:
        try:
            keys = limiter.client.keys("auth:ratelimit:login:*")
            if keys:
                limiter.client.delete(*keys)
        except Exception:
            pass
    yield


@pytest.mark.django_db
class TestRegistration:
    """Tests for student registration endpoint /api/v1/auth/register/."""

    @patch("authentication.infrastructure.tasks.send_verification_email_task.delay")
    def test_register_student_success(self, mock_email_task, api_client):
        payload = {
            "full_name": "Test Student",
            "email": "student@example.com",
            "password": "SecurePassword123!",
            "phone": "+201234567890",
        }
        response = api_client.post("/api/v1/auth/register/", payload, format="json")
        assert response.status_code == status.HTTP_201_CREATED
        data = response.json()
        assert data["email"] == "student@example.com"
        assert data["phone"] == "+201234567890"
        assert data["is_email_verified"] is False
        assert "password" not in data

        # Verify password is saved using Argon2
        user = User.objects.get(email="student@example.com")
        hasher = identify_hasher(user.password)
        assert "argon2" in hasher.algorithm.lower()

        # Verify session is created (soft email verification gate)
        assert "sessionid" in response.cookies

        # Verify verification token generated and email task dispatched
        token_record = AuthToken.objects.filter(
            user_id=user.id, token_type=TokenType.SIGNUP_VERIFICATION.value
        ).first()
        assert token_record is not None
        assert mock_email_task.called

    def test_register_password_under_12_chars_rejected(self, api_client):
        payload = {
            "email": "short@example.com",
            "password": "short",
        }
        response = api_client.post("/api/v1/auth/register/", payload, format="json")
        assert response.status_code == status.HTTP_400_BAD_REQUEST

    def test_register_duplicate_email_rejected_with_409(self, api_client):
        User.objects.create_user(email="duplicate@example.com", password="ValidPassword123!")
        payload = {
            "full_name": "Duplicate Student",
            "email": "duplicate@example.com",
            "password": "AnotherValidPassword123!",
        }
        response = api_client.post("/api/v1/auth/register/", payload, format="json")
        assert response.status_code == status.HTTP_409_CONFLICT


@pytest.mark.django_db
class TestSessionLoginAndLogout:
    """Tests for login /api/v1/auth/login/, /me/, and logout /api/v1/auth/logout/."""

    @pytest.fixture
    def student_user(self):
        return User.objects.create_user(
            email="login_student@example.com",
            password="StrongPassword123!",
            phone="+20111222333",
        )

    def test_login_success_sets_session_cookie(self, api_client, student_user):
        payload = {
            "email": "login_student@example.com",
            "password": "StrongPassword123!",
        }
        response = api_client.post("/api/v1/auth/login/", payload, format="json")
        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert data["email"] == "login_student@example.com"
        assert "sessionid" in response.cookies

        # Verify /auth/me/ returns authenticated user
        me_resp = api_client.get("/api/v1/auth/me/")
        assert me_resp.status_code == status.HTTP_200_OK
        assert me_resp.json()["email"] == "login_student@example.com"

    def test_login_invalid_password_returns_401(self, api_client, student_user):
        payload = {
            "email": "login_student@example.com",
            "password": "WrongPassword123!",
        }
        response = api_client.post("/api/v1/auth/login/", payload, format="json")
        assert response.status_code == status.HTTP_401_UNAUTHORIZED
        assert "sessionid" not in response.cookies

    def test_rate_limiting_lockout_after_5_failed_attempts(self, api_client, student_user):
        payload = {
            "email": "login_student@example.com",
            "password": "WrongPassword!",
        }
        # 5 consecutive failed attempts
        for _ in range(5):
            resp = api_client.post("/api/v1/auth/login/", payload, format="json")
            assert resp.status_code == status.HTTP_401_UNAUTHORIZED

        # 6th attempt triggers 429 Too Many Requests
        resp_blocked = api_client.post("/api/v1/auth/login/", payload, format="json")
        assert resp_blocked.status_code == status.HTTP_429_TOO_MANY_REQUESTS
        assert "Retry-After" in resp_blocked.headers

    def test_logout_invalidates_session(self, api_client, student_user):
        api_client.force_login(student_user)
        me_resp = api_client.get("/api/v1/auth/me/")
        assert me_resp.status_code == status.HTTP_200_OK

        logout_resp = api_client.post("/api/v1/auth/logout/")
        assert logout_resp.status_code == status.HTTP_204_NO_CONTENT

        # Following /me/ should return 401
        me_after = api_client.get("/api/v1/auth/me/")
        assert me_after.status_code == status.HTTP_401_UNAUTHORIZED


@pytest.mark.django_db
class TestEmailVerification:
    """Tests for email verification endpoint /api/v1/auth/verify-email/."""

    @patch("authentication.infrastructure.tasks.send_verification_email_task.delay")
    def test_verify_email_success(self, mock_email_task, api_client):
        # Register user
        reg_resp = api_client.post(
            "/api/v1/auth/register/",
            {
                "full_name": "Verify Student",
                "email": "verify@example.com",
                "password": "Password12345!",
            },
            format="json",
        )
        assert reg_resp.status_code == status.HTTP_201_CREATED
        user = User.objects.get(email="verify@example.com")
        assert user.is_email_verified is False

        # Extract raw token passed to celery task
        mock_email_task.assert_called_once()
        _, raw_token = mock_email_task.call_args[0]

        # Submit verification token
        verify_resp = api_client.post(
            "/api/v1/auth/verify-email/", {"token": raw_token}, format="json"
        )
        assert verify_resp.status_code == status.HTTP_200_OK
        user.refresh_from_db()
        assert user.is_email_verified is True

    def test_verify_invalid_token_returns_400(self, api_client):
        response = api_client.post(
            "/api/v1/auth/verify-email/",
            {"token": "invalid_or_expired_token_value_here"},
            format="json",
        )
        assert response.status_code == status.HTTP_400_BAD_REQUEST
