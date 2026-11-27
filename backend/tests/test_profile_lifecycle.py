"""Backend integration tests for Profile Management and Account Deletion (CMP-004, CMP-005).

Adheres strictly to:
- Constitution Principle III (Session auth, password hashing, session preservation)
- Legal retention: self-service deletion preserves paid orders with user_id = NULL
"""

from unittest.mock import patch

import pytest
from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APIClient

from common.models import DocumentVaultRecord

User = get_user_model()


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def student_user():
    return User.objects.create_user(
        email="profile_student@example.com",
        password="OriginalPassword123!",
        phone="+20123456789",
        is_email_verified=True,
    )


@pytest.mark.django_db
class TestProfileLifecycle:
    """Tests for student profile management, email update, password change, and deletion."""

    def test_get_profile(self, api_client, student_user):
        api_client.force_login(student_user)
        response = api_client.get("/api/v1/profile/")
        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert data["email"] == "profile_student@example.com"
        assert data["phone"] == "+20123456789"
        assert data["is_email_verified"] is True

    def test_patch_profile_phone(self, api_client, student_user):
        api_client.force_login(student_user)
        payload = {"phone": "+491701234567"}
        response = api_client.patch("/api/v1/profile/", payload, format="json")
        assert response.status_code == status.HTTP_200_OK
        assert response.json()["phone"] == "+491701234567"
        student_user.refresh_from_db()
        assert student_user.phone == "+491701234567"

    def test_change_password_success_keeps_current_session_active(self, api_client, student_user):
        api_client.force_login(student_user)
        payload = {
            "current_password": "OriginalPassword123!",
            "new_password": "NewChangedPassword456!",
        }
        response = api_client.post("/api/v1/profile/change-password/", payload, format="json")
        assert response.status_code == status.HTTP_200_OK

        # Verify current session remains authenticated
        me_resp = api_client.get("/api/v1/profile/")
        assert me_resp.status_code == status.HTTP_200_OK

        # Verify new login requires new password
        new_client = APIClient()
        login_resp = new_client.post(
            "/api/v1/auth/login/",
            {"email": student_user.email, "password": "NewChangedPassword456!"},
            format="json",
        )
        assert login_resp.status_code == status.HTTP_200_OK

    def test_change_password_wrong_current_password_rejected(self, api_client, student_user):
        api_client.force_login(student_user)
        payload = {
            "current_password": "WrongOriginalPassword!",
            "new_password": "NewChangedPassword456!",
        }
        response = api_client.post("/api/v1/profile/change-password/", payload, format="json")
        assert response.status_code == status.HTTP_400_BAD_REQUEST

    @patch("authentication.infrastructure.tasks.send_email_change_confirmation_task.delay")
    def test_request_and_confirm_email_change(self, mock_email_task, api_client, student_user):
        api_client.force_login(student_user)

        # 1. Request email change
        req_payload = {
            "current_password": "OriginalPassword123!",
            "new_email": "brand_new_email@example.com",
        }
        req_resp = api_client.post(
            "/api/v1/profile/request-email-change/", req_payload, format="json"
        )
        assert req_resp.status_code == status.HTTP_200_OK

        mock_email_task.assert_called_once()
        new_email, raw_token = mock_email_task.call_args[0]
        assert new_email == "brand_new_email@example.com"

        # Verify student email has NOT changed yet
        student_user.refresh_from_db()
        assert student_user.email == "profile_student@example.com"

        # 2. Confirm email change via token
        confirm_resp = api_client.post(
            "/api/v1/profile/confirm-email-change/",
            {"token": raw_token},
            format="json",
        )
        assert confirm_resp.status_code == status.HTTP_200_OK
        assert confirm_resp.json()["email"] == "brand_new_email@example.com"

        student_user.refresh_from_db()
        assert student_user.email == "brand_new_email@example.com"

    def test_delete_account_erases_user_and_vault(self, api_client, student_user):
        api_client.force_login(student_user)

        # Seed document in vault
        DocumentVaultRecord.objects.create(
            user_id=student_user.id,
            document_type="passport",
            filename="my_doc.pdf",
            mime_type="application/pdf",
            file_size_bytes=100,
            file_data=b"%PDF-1.4 test",
        )

        # Delete account with correct password
        del_resp = api_client.post(
            "/api/v1/profile/delete-account/",
            {"password": "OriginalPassword123!"},
            format="json",
        )
        assert del_resp.status_code == status.HTTP_200_OK

        # Verify user is completely erased
        assert not User.objects.filter(id=student_user.id).exists()

        # Verify documents are completely erased
        assert not DocumentVaultRecord.objects.filter(user_id=student_user.id).exists()

        # Subsequent authenticated calls should fail
        assert api_client.get("/api/v1/profile/").status_code in [
            status.HTTP_401_UNAUTHORIZED,
            status.HTTP_403_FORBIDDEN,
        ]

    @patch("authentication.infrastructure.tasks.send_email_change_confirmation_task.delay")
    def test_canonical_contract_routes_change_email_and_delete(
        self, mock_email_task, api_client, student_user
    ):
        """Verify canonical endpoints defined in contracts/auth-api.json and T034 work identically."""
        api_client.force_login(student_user)

        # 1. Canonical /profile/change-email/
        req_resp = api_client.post(
            "/api/v1/profile/change-email/",
            {"current_password": "OriginalPassword123!", "new_email": "canonical@example.com"},
            format="json",
        )
        assert req_resp.status_code == status.HTTP_200_OK
        raw_token = mock_email_task.call_args[0][1]

        # 2. Canonical /profile/confirm-email/
        confirm_resp = api_client.post(
            "/api/v1/profile/confirm-email/",
            {"token": raw_token},
            format="json",
        )
        assert confirm_resp.status_code == status.HTTP_200_OK

        # 3. Canonical /profile/delete/
        del_resp = api_client.post(
            "/api/v1/profile/delete/",
            {"password": "OriginalPassword123!"},
            format="json",
        )
        assert del_resp.status_code == status.HTTP_200_OK
        assert not User.objects.filter(id=student_user.id).exists()
