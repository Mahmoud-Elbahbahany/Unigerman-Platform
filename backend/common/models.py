"""Common foundational models adhering to UniGerman Constitution Principles I, III, V.

Citing data-model.md:
- ApplicationErrorLog: In-database structured JSON error records (Principle V).
- MonetaryFieldMixin: Standard NUMERIC(10, 2) monetary storage (Principle I).
- DocumentVaultRecord: Binary student document storage in bytea <= 5 MB (Principle I).
"""

import uuid

from django.conf import settings
from django.db import models
from django.utils import timezone


class ApplicationErrorLog(models.Model):
    """Captures structured application errors in PostgreSQL.

    Citing data-model.md:
    - ApplicationErrorLog.timestamp: TIMESTAMPTZ recorded in Africa/Cairo context.
    - ApplicationErrorLog.level: Severity level (ERROR, CRITICAL).
    - ApplicationErrorLog.logger_name: Python logger name.
    - ApplicationErrorLog.message: Sanitized error summary.
    - ApplicationErrorLog.stack_trace: Traceback with credentials/secrets scrubbed.
    - ApplicationErrorLog.context_data: JSONB metadata with sensitive fields redacted.
    - ApplicationErrorLog.request_path: Associated HTTP path.
    """

    LEVEL_CHOICES = (
        ("ERROR", "ERROR"),
        ("CRITICAL", "CRITICAL"),
    )

    timestamp = models.DateTimeField(default=timezone.now, db_index=True)
    level = models.CharField(max_length=20, choices=LEVEL_CHOICES, default="ERROR", db_index=True)
    logger_name = models.CharField(max_length=255, db_index=True)
    message = models.TextField()
    stack_trace = models.TextField(blank=True, null=True)
    context_data = models.JSONField(default=dict, blank=True)
    request_path = models.CharField(max_length=512, blank=True, null=True)

    class Meta:
        db_table = "common_application_error_log"
        ordering = ["-timestamp"]
        indexes = [
            models.Index(fields=["-timestamp"], name="idx_err_log_timestamp"),
            models.Index(fields=["level"], name="idx_err_log_level"),
            models.Index(fields=["logger_name"], name="idx_err_log_logger"),
        ]

    def __str__(self):
        return f"[{self.timestamp:%Y-%m-%d %H:%M:%S}] {self.level} - {self.logger_name}: {self.message[:60]}"


class MonetaryFieldMixin(models.Model):
    """Abstract model enforcing standard fixed-scale monetary storage.

    Citing data-model.md §2:
    - MonetaryFieldMixin.amount: NUMERIC(10, 2) exact decimal precision for Egyptian Pounds (EGP).
    """

    amount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        help_text="Amount in Egyptian Pounds (EGP) with exact piaster precision.",
    )

    class Meta:
        abstract = True


class DocumentVaultRecord(models.Model):
    """Represents student verification files stored as binary data in PostgreSQL bytea.

    Citing data-model.md §1:
    - DocumentVaultRecord.id: UUID primary key.
    - DocumentVaultRecord.student_id: UUID reference (nullable, indexed).
    - DocumentVaultRecord.document_type: Enum (PASSPORT, NATIONAL_ID, CERTIFICATE, TRANSCRIPT, OTHER).
    - DocumentVaultRecord.filename: Sanitized original filename.
    - DocumentVaultRecord.mime_type: Validated MIME type (image/jpeg, image/png, application/pdf).
    - DocumentVaultRecord.file_size_bytes: Size in bytes (0 < size <= 5242880).
    - DocumentVaultRecord.file_data: Raw binary bytea data stored in PostgreSQL.
    - DocumentVaultRecord.uploaded_at: Upload timestamp with timezone.
    """

    DOC_TYPE_CHOICES = (
        ("passport", "Passport"),
        ("high_school_transcript", "High School Transcript"),
        ("language_certificate", "Language Certificate"),
        ("university_admission", "University Admission Letter"),
        ("other", "Other Verification Document"),
        ("PASSPORT", "Passport"),
        ("NATIONAL_ID", "National ID"),
        ("CERTIFICATE", "Academic Certificate"),
        ("TRANSCRIPT", "Transcript"),
        ("OTHER", "Other Verification Document"),
    )

    MIME_CHOICES = (
        ("image/jpeg", "JPEG Image"),
        ("image/png", "PNG Image"),
        ("application/pdf", "PDF Document"),
    )

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="vault_documents",
        help_text="Owning student account.",
    )
    student_id = models.UUIDField(null=True, blank=True, db_index=True)
    document_type = models.CharField(max_length=50, choices=DOC_TYPE_CHOICES, default="other")
    filename = models.CharField(max_length=255)
    mime_type = models.CharField(max_length=100, choices=MIME_CHOICES)
    file_size_bytes = models.PositiveIntegerField(
        help_text="File size in bytes, capped strictly at 5 MB (5,242,880 bytes)."
    )
    file_data = models.BinaryField(
        help_text="Binary bytea payload stored directly in PostgreSQL without external object storage."
    )
    uploaded_at = models.DateTimeField(default=timezone.now, db_index=True)

    class Meta:
        db_table = "common_document_vault"
        ordering = ["-uploaded_at"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(file_size_bytes__gt=0) & models.Q(file_size_bytes__lte=5242880),
                name="chk_doc_vault_size",
            ),
            models.CheckConstraint(
                condition=models.Q(mime_type__in=["image/jpeg", "image/png", "application/pdf"]),
                name="chk_doc_vault_mime",
            ),
        ]
        indexes = [
            models.Index(fields=["user"], name="idx_doc_vault_user"),
            models.Index(fields=["student_id"], name="idx_doc_vault_student"),
            models.Index(fields=["-uploaded_at"], name="idx_doc_vault_uploaded"),
        ]

    def __str__(self):
        return f"{self.document_type} - {self.filename} ({self.file_size_bytes} bytes)"
