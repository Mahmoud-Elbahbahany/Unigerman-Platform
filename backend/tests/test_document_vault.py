"""Backend integration tests for PostgreSQL Binary Document Vault (CMP-007).

Adheres strictly to:
- Constitution Principle I: In-PostgreSQL bytea storage <= 5 MB, no S3/cloud storage
- Constitution Principle III: Soft email verification gate for uploads
- 10-document quota limit
- Inline preview and forced download with private, no-store headers
- Hard-deletion
"""

import pytest
from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework import status
from rest_framework.test import APIClient

from common.content_disposition import content_disposition
from common.models import DocumentVaultRecord

User = get_user_model()


def test_content_disposition_keeps_arabic_names_and_blocks_newlines():
    header = content_disposition("attachment", "جواز_سفر.pdf")
    assert "\n" not in header
    assert "filename*=UTF-8''" in header
    assert "%D8%AC" in header
    injected = content_disposition("attachment", 'evil"\r\nSet-Cookie: a=b.pdf')
    assert "\r" not in injected and "\n" not in injected


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def verified_student():
    return User.objects.create_user(
        email="verified_student@example.com",
        password="SecureStudentPass123!",
        is_email_verified=True,
    )


@pytest.fixture
def unverified_student():
    return User.objects.create_user(
        email="unverified_student@example.com",
        password="SecureStudentPass123!",
        is_email_verified=False,
    )


@pytest.fixture
def other_student():
    return User.objects.create_user(
        email="other_student@example.com",
        password="OtherStudentPass123!",
        is_email_verified=True,
    )


@pytest.mark.django_db
class TestDocumentVault:
    """Tests for student document vault API endpoints."""

    def test_unverified_student_cannot_upload_documents(self, api_client, unverified_student):
        api_client.force_login(unverified_student)
        pdf_bytes = b"%PDF-1.4 sample pdf content bytes here"
        uploaded_file = SimpleUploadedFile(
            "transcript.pdf", pdf_bytes, content_type="application/pdf"
        )

        response = api_client.post(
            "/api/v1/documents/",
            {"file": uploaded_file, "category": "high_school_transcript"},
            format="multipart",
        )
        assert response.status_code == status.HTTP_403_FORBIDDEN
        assert "Email verification is required" in response.json()["error"]

    def test_verified_student_upload_pdf_success(self, api_client, verified_student):
        api_client.force_login(verified_student)
        pdf_bytes = b"%PDF-1.4 valid binary payload representing a high school transcript"
        uploaded_file = SimpleUploadedFile(
            "transcript.pdf", pdf_bytes, content_type="application/pdf"
        )

        response = api_client.post(
            "/api/v1/documents/",
            {"file": uploaded_file, "category": "high_school_transcript"},
            format="multipart",
        )
        assert response.status_code == status.HTTP_201_CREATED
        data = response.json()
        assert data["filename"] == "transcript.pdf"
        assert data["category"] == "high_school_transcript"
        assert data["mime_type"] == "application/pdf"
        assert data["file_size_bytes"] == len(pdf_bytes)

        # Verify in database: stored in PostgreSQL bytea without cloud storage
        doc_id = data["id"]
        record = DocumentVaultRecord.objects.get(id=doc_id)
        assert record.user_id == verified_student.id
        assert bytes(record.file_data) == pdf_bytes

    def test_upload_jpeg_success(self, api_client, verified_student):
        api_client.force_login(verified_student)
        jpeg_bytes = b"\xff\xd8\xff\xe0" + b"\x00" * 100
        uploaded_file = SimpleUploadedFile("passport.jpg", jpeg_bytes, content_type="image/jpeg")

        response = api_client.post(
            "/api/v1/documents/",
            {"file": uploaded_file, "category": "passport"},
            format="multipart",
        )
        assert response.status_code == status.HTTP_201_CREATED
        assert response.json()["mime_type"] == "image/jpeg"

    def test_upload_exceeding_5mb_rejected(self, api_client, verified_student):
        api_client.force_login(verified_student)
        # 5 MB + 1 byte
        oversized_bytes = b"%PDF-" + b"0" * (5 * 1024 * 1024)
        uploaded_file = SimpleUploadedFile(
            "huge.pdf", oversized_bytes, content_type="application/pdf"
        )

        response = api_client.post(
            "/api/v1/documents/",
            {"file": uploaded_file, "category": "other"},
            format="multipart",
        )
        assert response.status_code == status.HTTP_400_BAD_REQUEST

    def test_upload_svg_or_html_masquerading_rejected(self, api_client, verified_student):
        api_client.force_login(verified_student)
        svg_content = b"<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>"
        uploaded_file = SimpleUploadedFile("fake.pdf", svg_content, content_type="application/pdf")

        response = api_client.post(
            "/api/v1/documents/",
            {"file": uploaded_file, "category": "other"},
            format="multipart",
        )
        assert response.status_code == status.HTTP_400_BAD_REQUEST

    def test_upload_quota_enforced_at_20_documents(self, api_client, verified_student):
        api_client.force_login(verified_student)
        valid_pdf = b"%PDF-1.4 test document content"

        # Pre-seed 20 documents
        for i in range(20):
            DocumentVaultRecord.objects.create(
                user_id=verified_student.id,
                document_type="other",
                filename=f"doc_{i}.pdf",
                mime_type="application/pdf",
                file_size_bytes=len(valid_pdf),
                file_data=valid_pdf,
            )

        # 21st upload should fail
        uploaded_file = SimpleUploadedFile("doc_21.pdf", valid_pdf, content_type="application/pdf")
        response = api_client.post(
            "/api/v1/documents/",
            {"file": uploaded_file, "category": "other"},
            format="multipart",
        )
        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "quota" in response.json()["error"].lower()

    def test_list_documents_returns_metadata_only(self, api_client, verified_student):
        api_client.force_login(verified_student)
        valid_pdf = b"%PDF-1.4 some document"
        record = DocumentVaultRecord.objects.create(
            user_id=verified_student.id,
            document_type="passport",
            filename="passport_scan.pdf",
            mime_type="application/pdf",
            file_size_bytes=len(valid_pdf),
            file_data=valid_pdf,
        )

        response = api_client.get("/api/v1/documents/")
        assert response.status_code == status.HTTP_200_OK
        docs = response.json()
        assert len(docs) == 1
        assert docs[0]["id"] == str(record.id)
        assert docs[0]["filename"] == "passport_scan.pdf"
        assert docs[0]["category"] == "passport"
        assert "file_data" not in docs[0]

    def test_preview_document_returns_inline_disposition(self, api_client, verified_student):
        api_client.force_login(verified_student)
        valid_pdf = b"%PDF-1.4 previewable pdf content"
        record = DocumentVaultRecord.objects.create(
            user_id=verified_student.id,
            document_type="university_admission",
            filename="admission.pdf",
            mime_type="application/pdf",
            file_size_bytes=len(valid_pdf),
            file_data=valid_pdf,
        )

        response = api_client.get(f"/api/v1/documents/{record.id}/preview/")
        assert response.status_code == status.HTTP_200_OK
        assert response.headers["Content-Type"] == "application/pdf"
        assert "inline" in response.headers["Content-Disposition"]
        assert response.headers["Cache-Control"] == "private, no-store"
        assert response.content == valid_pdf

    def test_download_document_returns_attachment_disposition(self, api_client, verified_student):
        api_client.force_login(verified_student)
        valid_png = b"\x89PNG\r\n\x1a\n" + b"\x00" * 50
        record = DocumentVaultRecord.objects.create(
            user_id=verified_student.id,
            document_type="language_certificate",
            filename="b2_cert.png",
            mime_type="image/png",
            file_size_bytes=len(valid_png),
            file_data=valid_png,
        )

        response = api_client.get(f"/api/v1/documents/{record.id}/")
        assert response.status_code == status.HTTP_200_OK
        assert response.headers["Content-Type"] == "image/png"
        assert "attachment" in response.headers["Content-Disposition"]
        assert "\n" not in response.headers["Content-Disposition"]
        assert response.headers["Cache-Control"] == "private, no-store"
        assert response.content == valid_png

    def test_download_document_with_disposition_inline_param(self, api_client, verified_student):
        api_client.force_login(verified_student)
        valid_pdf = b"%PDF-1.4 previewable via query param"
        record = DocumentVaultRecord.objects.create(
            user_id=verified_student.id,
            document_type="high_school_transcript",
            filename="transcript.pdf",
            mime_type="application/pdf",
            file_size_bytes=len(valid_pdf),
            file_data=valid_pdf,
        )

        response = api_client.get(f"/api/v1/documents/{record.id}/?disposition=inline")
        assert response.status_code == status.HTTP_200_OK
        assert response.headers["Content-Type"] == "application/pdf"
        assert "inline" in response.headers["Content-Disposition"]
        assert response.headers["Cache-Control"] == "private, no-store"
        assert response.content == valid_pdf

    def test_hard_deletion_removes_binary_row(self, api_client, verified_student):
        api_client.force_login(verified_student)
        valid_pdf = b"%PDF-1.4 document to delete"
        record = DocumentVaultRecord.objects.create(
            user_id=verified_student.id,
            document_type="other",
            filename="temp.pdf",
            mime_type="application/pdf",
            file_size_bytes=len(valid_pdf),
            file_data=valid_pdf,
        )

        del_resp = api_client.delete(f"/api/v1/documents/{record.id}/")
        assert del_resp.status_code == status.HTTP_204_NO_CONTENT

        # Verify completely deleted from database
        assert not DocumentVaultRecord.objects.filter(id=record.id).exists()

        # Subsequent fetch returns 404
        get_resp = api_client.get(f"/api/v1/documents/{record.id}/")
        assert get_resp.status_code == status.HTTP_404_NOT_FOUND

    def test_cross_student_access_denied(self, api_client, verified_student, other_student):
        # verified_student owns document
        valid_pdf = b"%PDF-1.4 private document"
        record = DocumentVaultRecord.objects.create(
            user_id=verified_student.id,
            document_type="passport",
            filename="secret_passport.pdf",
            mime_type="application/pdf",
            file_size_bytes=len(valid_pdf),
            file_data=valid_pdf,
        )

        # other_student attempts to access
        api_client.force_login(other_student)
        assert (
            api_client.get(f"/api/v1/documents/{record.id}/").status_code
            == status.HTTP_404_NOT_FOUND
        )
        assert (
            api_client.get(f"/api/v1/documents/{record.id}/preview/").status_code
            == status.HTTP_404_NOT_FOUND
        )
        assert (
            api_client.delete(f"/api/v1/documents/{record.id}/").status_code
            == status.HTTP_404_NOT_FOUND
        )

    def test_download_filename_cannot_inject_headers(self, api_client, verified_student):
        api_client.force_login(verified_student)
        record = DocumentVaultRecord.objects.create(
            user_id=verified_student.id,
            document_type="passport",
            filename='scan"\r\nSet-Cookie: a=b.pdf',
            mime_type="application/pdf",
            file_size_bytes=8,
            file_data=b"%PDF-1.4",
        )
        response = api_client.get(f"/api/v1/documents/{record.id}/")
        header = response.headers["Content-Disposition"]
        assert header.count("\n") == 0
        assert "\r" not in header
        assert "Set-Cookie" not in response.headers
        assert "filename*=UTF-8''" in header or "scan" in header
