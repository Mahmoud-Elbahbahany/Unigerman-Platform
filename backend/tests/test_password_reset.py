"""Backend integration tests for Password Recovery via Celery Asynchronous Email.

Adheres strictly to:
- Constitution Principle III: 30-minute expiration, Argon2 hashing, silent email enumeration prevention
- User Story 2
"""

from datetime import timedelta
from unittest.mock import patch

import pytest
from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from authentication.application.use_cases import _hash_token
from authentication.domain.entities import TokenType
from authentication.infrastructure.models import AuthToken

User = get_user_model()


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def active_user():
    return User.objects.create_user(
        email="reset_student@example.com",
        password="InitialPassword123!",
    )


@pytest.mark.django_db
class TestPasswordRecovery:
    """Tests for forgot password and reset password flows."""

    @patch("authentication.infrastructure.tasks.send_password_reset_email_task.delay")
    def test_forgot_password_valid_email_dispatches_task(
        self, mock_email_task, api_client, active_user
    ):
        payload = {"email": "reset_student@example.com"}
        response = api_client.post("/api/v1/auth/forgot-password/", payload, format="json")
        assert response.status_code == status.HTTP_200_OK

        mock_email_task.assert_called_once()
        recipient_email, raw_token = mock_email_task.call_args[0]
        assert recipient_email == "reset_student@example.com"

        # Verify token in database has 30-minute expiration window per Principle III
        token_record = AuthToken.objects.get(
            user_id=active_user.id, token_type=TokenType.PASSWORD_RESET.value
        )
        assert token_record.token_hash == _hash_token(raw_token)
        delta = token_record.expires_at - token_record.created_at
        assert delta.total_seconds() <= 1801  # 30 mins approx

    @patch("authentication.infrastructure.tasks.send_password_reset_email_task.delay")
    def test_forgot_password_unknown_email_silent_return(self, mock_email_task, api_client):
        payload = {"email": "nonexistent_student@example.com"}
        response = api_client.post("/api/v1/auth/forgot-password/", payload, format="json")
        assert response.status_code == status.HTTP_200_OK
        # Email task should NOT be called to prevent enumeration
        mock_email_task.assert_not_called()

    @patch("authentication.infrastructure.tasks.send_password_reset_email_task.delay")
    def test_reset_password_success(self, mock_email_task, api_client, active_user):
        api_client.post(
            "/api/v1/auth/forgot-password/", {"email": active_user.email}, format="json"
        )
        _, raw_token = mock_email_task.call_args[0]

        # Reset password with new 12+ character password
        reset_payload = {
            "token": raw_token,
            "new_password": "BrandNewSecurePassword456!",
        }
        reset_resp = api_client.post("/api/v1/auth/reset-password/", reset_payload, format="json")
        assert reset_resp.status_code == status.HTTP_200_OK

        # Verify new password works and old password fails
        login_old = api_client.post(
            "/api/v1/auth/login/",
            {"email": active_user.email, "password": "InitialPassword123!"},
            format="json",
        )
        assert login_old.status_code == status.HTTP_401_UNAUTHORIZED

        login_new = api_client.post(
            "/api/v1/auth/login/",
            {"email": active_user.email, "password": "BrandNewSecurePassword456!"},
            format="json",
        )
        assert login_new.status_code == status.HTTP_200_OK

        # Verify token consumed
        token_record = AuthToken.objects.get(
            user_id=active_user.id, token_type=TokenType.PASSWORD_RESET.value
        )
        assert token_record.consumed_at is not None

    def test_reset_password_short_password_rejected(self, api_client, active_user):
        raw_token = "some_sample_valid_token_string_here"
        AuthToken.objects.create(
            user_id=active_user.id,
            token_hash=_hash_token(raw_token),
            token_type=TokenType.PASSWORD_RESET.value,
            expires_at=timezone.now() + timedelta(minutes=30),
        )
        reset_payload = {
            "token": raw_token,
            "new_password": "short",
        }
        response = api_client.post("/api/v1/auth/reset-password/", reset_payload, format="json")
        assert response.status_code == status.HTTP_400_BAD_REQUEST

    def test_reset_password_expired_token_rejected(self, api_client, active_user):
        raw_token = "expired_token_sample_string"
        AuthToken.objects.create(
            user_id=active_user.id,
            token_hash=_hash_token(raw_token),
            token_type=TokenType.PASSWORD_RESET.value,
            expires_at=timezone.now() - timedelta(minutes=5),  # expired
        )
        reset_payload = {
            "token": raw_token,
            "new_password": "ValidNewPassword123!",
        }
        response = api_client.post("/api/v1/auth/reset-password/", reset_payload, format="json")
        assert response.status_code == status.HTTP_400_BAD_REQUEST
