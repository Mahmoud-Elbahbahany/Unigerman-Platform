"""Unit tests for Converge 1 Remediation (012-converge-1-remediation)."""

from datetime import UTC, datetime
from pathlib import Path
from unittest.mock import MagicMock, patch
from uuid import uuid4

import pytest
from django.urls import NoReverseMatch, reverse

from authentication.application.document_use_cases import UploadDocumentUseCase
from authentication.domain.entities import DocumentMetadataEntity, UserEntity
from authentication.domain.exceptions import DocumentQuotaExceededError, UnverifiedEmailError
from authentication.infrastructure.serializers import RegisterRequestSerializer
from inquiries.application.submit_inquiry import submit

VALID_PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 64


class FakeUserRepo:
    def __init__(self, verified: bool):
        self.user = UserEntity(
            id=uuid4(),
            email="student@example.com",
            phone="",
            is_email_verified=verified,
            is_active=True,
            is_staff=False,
            is_totp_enabled=False,
            date_joined=datetime.now(UTC),
        )

    def get_by_id(self, user_id):
        return self.user if user_id == self.user.id else None


class FakeDocVaultRepo:
    def __init__(self, count: int = 0, total_bytes: int = 0):
        self.count = count
        self.total_bytes = total_bytes
        self.locked = False

    def count_user_documents(self, user_id):
        return self.count

    def get_user_storage_bytes(self, user_id):
        return self.total_bytes

    def lock_student_for_upload(self, user_id):
        self.locked = True

    def save_document(self, user_id, category, filename, mime_type, file_bytes):
        self.lock_student_for_upload(user_id)
        self.count += 1
        self.total_bytes += len(file_bytes)
        return DocumentMetadataEntity(
            id=uuid4(),
            user_id=user_id,
            category=category,
            filename=filename,
            mime_type=mime_type,
            file_size_bytes=len(file_bytes),
            uploaded_at=datetime.now(UTC),
        )


def test_unverified_student_cannot_upload_document():
    user_repo = FakeUserRepo(verified=False)
    doc_repo = FakeDocVaultRepo()
    use_case = UploadDocumentUseCase(user_repo=user_repo, doc_repo=doc_repo)

    with pytest.raises(UnverifiedEmailError):
        use_case.execute(
            user_id=user_repo.user.id,
            category="passport",
            filename="id.png",
            file_bytes=VALID_PNG,
        )


def test_verified_student_enforces_20_file_and_50mb_quotas():
    user_repo = FakeUserRepo(verified=True)

    # 20th file already stored -> 21st rejected
    doc_repo_full = FakeDocVaultRepo(count=20, total_bytes=1024)
    uc_full = UploadDocumentUseCase(user_repo=user_repo, doc_repo=doc_repo_full)
    with pytest.raises(DocumentQuotaExceededError) as exc_count:
        uc_full.execute(user_repo.user.id, "passport", "id.png", VALID_PNG)
    assert exc_count.value.code == "file_count_quota_exceeded"

    # 50 MB cap exceeded -> rejected
    doc_repo_bytes = FakeDocVaultRepo(count=5, total_bytes=50 * 1024 * 1024)
    uc_bytes = UploadDocumentUseCase(user_repo=user_repo, doc_repo=doc_repo_bytes)
    with pytest.raises(DocumentQuotaExceededError) as exc_bytes:
        uc_bytes.execute(user_repo.user.id, "passport", "id.png", VALID_PNG)
    assert exc_bytes.value.code == "storage_quota_exceeded"

    # Valid upload succeeds and invokes per-student lock
    doc_repo_ok = FakeDocVaultRepo(count=19, total_bytes=1024)
    uc_ok = UploadDocumentUseCase(user_repo=user_repo, doc_repo=doc_repo_ok)
    result = uc_ok.execute(user_repo.user.id, "passport", "id.png", VALID_PNG)
    assert result.filename == "id.png"
    assert doc_repo_ok.locked is True


def test_register_serializer_requires_full_name_2_to_150_chars():
    s_missing = RegisterRequestSerializer(
        data={"email": "a@example.com", "password": "a-secure-twelve-char-pass"}
    )
    assert not s_missing.is_valid()
    assert "full_name" in s_missing.errors

    s_short = RegisterRequestSerializer(
        data={"full_name": "A", "email": "a@example.com", "password": "a-secure-twelve-char-pass"}
    )
    assert not s_short.is_valid()

    s_ok = RegisterRequestSerializer(
        data={
            "full_name": "  Ahmed Hassan  ",
            "email": "a@example.com",
            "password": "a-secure-twelve-char-pass",
        }
    )
    assert s_ok.is_valid(), s_ok.errors
    assert s_ok.validated_data["full_name"] == "Ahmed Hassan"


def test_contact_submit_normalizes_empty_to_general_inquiry():
    fake_inquiry = MagicMock(id=uuid4(), service_interest="general-inquiry")
    with (
        patch("inquiries.application.submit_inquiry.list_published_categories", return_value=[]),
        patch(
            "inquiries.application.submit_inquiry.Inquiry.objects.create", return_value=fake_inquiry
        ) as mock_create,
    ):
        submit(
            name="Ahmed Hassan",
            email="ahmed@example.com",
            phone="01012345678",
            branch_id="new-cairo",
            service_interest="",
            message="I would like to learn more about German A1 courses.",
        )
        assert mock_create.call_args.kwargs["service_interest"] == "general-inquiry"


def test_duplicate_profile_aliases_removed_and_dead_modules_deleted():
    assert reverse("profile-change-email")
    assert reverse("profile-confirm-email")
    assert reverse("profile-delete")
    for removed in (
        "profile-request-email-change",
        "profile-confirm-email-change",
        "profile-delete-account",
    ):
        with pytest.raises(NoReverseMatch):
            reverse(removed)

    backend_root = Path(__file__).resolve().parent.parent
    assert not (backend_root / "catalog" / "infrastructure" / "pagination.py").exists()
    assert not (backend_root / "inquiries" / "infrastructure" / "sitemap_view.py").exists()
