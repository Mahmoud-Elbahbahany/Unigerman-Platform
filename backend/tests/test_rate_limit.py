"""Backend tests for Redis-backed authentication rate limiting (CMP-005).

Citing:
- Constitution Principle III: 5 failed attempts per account/IP within 15 minutes
- specs/005-auth-document-vault/plan.md §4
"""

import uuid

import pytest
from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APIClient

from authentication.infrastructure.rate_limiters import LoginRateLimiter

User = get_user_model()


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def unique_student():
    unique_id = uuid.uuid4().hex[:8]
    email = f"ratelimit_{unique_id}@example.com"
    return User.objects.create_user(
        email=email,
        password="ValidPassword123!",
        is_email_verified=True,
    )


@pytest.mark.django_db
class TestRateLimiter:
    """Verifies that 5 consecutive failed logins trigger HTTP 429 lockout with Retry-After header."""

    def test_rate_limiting_lockout_after_5_failed_attempts(self, api_client, unique_student):
        login_url = "/api/v1/auth/login/"
        payload = {"email": unique_student.email, "password": "WrongPassword123!"}

        # Clear any prior Redis counters for this test email
        limiter = LoginRateLimiter()
        limiter.reset(unique_student.email)

        # 5 consecutive failures should return 401 Unauthorized
        for i in range(5):
            resp = api_client.post(login_url, payload, format="json")
            assert resp.status_code == status.HTTP_401_UNAUTHORIZED, (
                f"Attempt {i + 1} failed with {resp.status_code}"
            )

        # 6th attempt must be locked out with HTTP 429 Too Many Requests
        lockout_resp = api_client.post(login_url, payload, format="json")
        assert lockout_resp.status_code == status.HTTP_429_TOO_MANY_REQUESTS
        assert "Retry-After" in lockout_resp.headers
        assert int(lockout_resp.headers["Retry-After"]) > 0
