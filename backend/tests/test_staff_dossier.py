"""Integration tests for Student Application Dossier & Binary Document Streaming.

Validates:
- FR-015: Admissions advisor dossier view with profile, orders, and documents
- FR-015.1: Memory-safe chunked PostgreSQL bytea streaming
- FR-015.2: Preview (Content-Disposition: inline) vs Download (Content-Disposition: attachment)
- FR-015.3: Cache-Control: private, no-store
- Audit log exclusion: Read-only dossier inspection records 0 AuditLogEntry mutations
"""

import uuid

import pytest
from django.conf import settings
from django.contrib.auth import get_user_model
from django.test import Client
from django_otp.plugins.otp_totp.models import TOTPDevice

from authentication.models import AuditLogEntry
from common.models import DocumentVaultRecord
from orders.models import Order

User = get_user_model()


@pytest.fixture
def staff_client(db):
    user = User.objects.create_user(
        email="advisor@unigerman.edu",
        password="SecureStaffPassword123!",
        is_staff=True,
        is_active=True,
        is_totp_enabled=True,
    )
    # Create confirmed TOTP device
    device = TOTPDevice.objects.create(
        user=user,
        name="default",
        confirmed=True,
    )
    client = Client()
    client.force_login(user)
    # Mark session as verified with OTP
    session = client.session
    import django_otp

    session[django_otp.DEVICE_ID_SESSION_KEY] = device.persistent_id
    session.save()
    client.user = user
    return client


@pytest.fixture
def student_user(db):
    user = User.objects.create_user(
        email="applicant@student.de",
        password="StudentPassword123!",
        phone="+201001234567",
        is_staff=False,
        is_active=True,
        is_email_verified=True,
    )
    return user


@pytest.fixture
def student_order(db, student_user):
    order = Order.objects.create(
        user=student_user,
        status="Paid",
        total_egp=15000.00,
        billing_name="Ahmed Applicant",
        billing_country="EG",
        terms_agreed=True,
    )
    return order


@pytest.fixture
def student_document(db, student_user):
    sample_pdf_bytes = b"%PDF-1.4 sample pdf binary data for memory-safe chunked streaming test"
    doc = DocumentVaultRecord.objects.create(
        user=student_user,
        student_id=str(student_user.id),
        document_type="passport",
        filename="passport_scan.pdf",
        mime_type="application/pdf",
        file_size_bytes=len(sample_pdf_bytes),
        file_data=sample_pdf_bytes,
    )
    return doc


@pytest.mark.django_db
class TestStudentDossierInspection:
    """Tests staff admissions dossier view in Django Admin."""

    @property
    def admin_prefix(self):
        return f"/{settings.ADMIN_URL_PATH.strip('/')}/"

    def test_dossier_inspection_displays_applicant_details_and_links(
        self, staff_client, student_user, student_order, student_document
    ):
        """Staff advisor can view student dossier showing applicant profile, orders, and documents."""
        initial_audit_count = AuditLogEntry.objects.count()

        dossier_url = f"{self.admin_prefix}authentication/user/{student_user.id}/change/"
        response = staff_client.get(
            dossier_url,
            HTTP_X_REAL_IP="127.0.0.1",
            REMOTE_ADDR="127.0.0.1",
        )
        assert response.status_code == 200
        content = response.content.decode("utf-8")

        # Verify applicant profile data
        assert student_user.email in content
        assert student_user.phone in content

        # Verify linked order history is shown
        assert str(student_order.id) in content or "Paid" in content

        # Verify linked document is shown
        assert student_document.filename in content

        # Verify read inspection creates 0 audit logs
        final_audit_count = AuditLogEntry.objects.count()
        assert final_audit_count == initial_audit_count, (
            "Read operations must not generate audit rows"
        )


@pytest.mark.django_db
class TestDocumentVaultStreaming:
    """Tests chunked PostgreSQL bytea streaming with preview and download headers."""

    @property
    def admin_prefix(self):
        return f"/{settings.ADMIN_URL_PATH.strip('/')}/"

    def test_document_preview_inline_headers_and_content(self, staff_client, student_document):
        """Document preview returns Content-Disposition: inline and Cache-Control: private, no-store."""
        preview_url = (
            f"{self.admin_prefix}common/documentvaultrecord/{student_document.id}/preview/"
        )
        response = staff_client.get(
            preview_url,
            HTTP_X_REAL_IP="127.0.0.1",
            REMOTE_ADDR="127.0.0.1",
        )
        assert response.status_code == 200
        assert response.headers["Content-Disposition"] == "inline"
        assert response.headers["Content-Type"] == student_document.mime_type
        assert "private" in response.headers["Cache-Control"]
        assert "no-store" in response.headers["Cache-Control"]

        # Collect streamed bytes
        streamed_content = b"".join(response.streaming_content)
        assert streamed_content == bytes(student_document.file_data)

    def test_document_download_attachment_headers_and_filename(
        self, staff_client, student_document
    ):
        """Document download returns Content-Disposition: attachment; filename="{filename}"."""
        download_url = (
            f"{self.admin_prefix}common/documentvaultrecord/{student_document.id}/download/"
        )
        response = staff_client.get(
            download_url,
            HTTP_X_REAL_IP="127.0.0.1",
            REMOTE_ADDR="127.0.0.1",
        )
        assert response.status_code == 200
        expected_disp = f'attachment; filename="{student_document.filename}"'
        assert response.headers["Content-Disposition"] == expected_disp
        assert response.headers["Content-Type"] == student_document.mime_type
        assert "private" in response.headers["Cache-Control"]
        assert "no-store" in response.headers["Cache-Control"]

        streamed_content = b"".join(response.streaming_content)
        assert streamed_content == bytes(student_document.file_data)

    def test_download_filename_cannot_inject_headers(self, staff_client, student_user):
        sample = b"%PDF-1.4"
        doc = DocumentVaultRecord.objects.create(
            user=student_user,
            student_id=str(student_user.id),
            document_type="passport",
            filename='scan"\r\nSet-Cookie: a=b.pdf',
            mime_type="application/pdf",
            file_size_bytes=len(sample),
            file_data=sample,
        )
        download_url = f"{self.admin_prefix}common/documentvaultrecord/{doc.id}/download/"
        response = staff_client.get(
            download_url, HTTP_X_REAL_IP="127.0.0.1", REMOTE_ADDR="127.0.0.1"
        )
        header = response.headers["Content-Disposition"]
        assert "\r" not in header and "\n" not in header
        assert "Set-Cookie" not in response.headers

    def test_non_existent_document_returns_404(self, staff_client):
        """Requesting a non-existent document ID returns HTTP 404."""
        random_id = uuid.uuid4()
        preview_url = f"{self.admin_prefix}common/documentvaultrecord/{random_id}/preview/"
        response = staff_client.get(
            preview_url,
            HTTP_X_REAL_IP="127.0.0.1",
            REMOTE_ADDR="127.0.0.1",
        )
        assert response.status_code == 404

    def test_unauthenticated_client_cannot_stream_document(self, student_document):
        """Unauthenticated or non-staff users cannot access document streaming endpoints."""
        anon_client = Client()
        preview_url = (
            f"{self.admin_prefix}common/documentvaultrecord/{student_document.id}/preview/"
        )
        response = anon_client.get(
            preview_url,
            HTTP_X_REAL_IP="127.0.0.1",
            REMOTE_ADDR="127.0.0.1",
        )
        assert response.status_code in [302, 403]
