"""Document vault application use cases.

Citing:
- specs/005-auth-document-vault/plan.md §4 (Clean Architecture Bounded Context)
- specs/005-auth-document-vault/tasks.md T028
- Constitution Principle I: bytea capped at 5 MB, JPEG/PNG/PDF only, no external S3/R2
"""

from uuid import UUID

from authentication.domain.entities import DocumentMetadataEntity
from authentication.domain.exceptions import (
    DocumentAccessDeniedError,
    DocumentQuotaExceededError,
    UnverifiedEmailError,
    UserNotFoundError,
)
from authentication.domain.ports import DocumentVaultPort, UserRepositoryPort
from authentication.infrastructure.validators import validate_uploaded_document


class ListDocumentsUseCase:
    """Lists student document metadata (excluding bytea binary content)."""

    def __init__(self, doc_repo: DocumentVaultPort):
        self.doc_repo = doc_repo

    def execute(self, user_id: UUID) -> list[DocumentMetadataEntity]:
        return self.doc_repo.list_user_documents(user_id)


class UploadDocumentUseCase:
    """Enforces email verification, 5 MB file size limit, pure-Python magic bytes, and per-student quotas (20 files / 50 MB)."""

    MAX_FILE_COUNT = 20
    MAX_TOTAL_BYTES = 50 * 1024 * 1024

    def __init__(
        self,
        user_repo: UserRepositoryPort,
        doc_repo: DocumentVaultPort,
    ):
        self.user_repo = user_repo
        self.doc_repo = doc_repo

    def execute(
        self,
        user_id: UUID,
        category: str,
        filename: str,
        file_bytes: bytes,
    ) -> DocumentMetadataEntity:
        user = self.user_repo.get_by_id(user_id)
        if not user:
            raise UserNotFoundError(f"User {user_id} not found.")

        if not user.is_email_verified:
            raise UnverifiedEmailError(
                "Email verification is required before uploading documents to vault."
            )

        current_count = self.doc_repo.count_user_documents(user_id)
        if current_count >= self.MAX_FILE_COUNT:
            raise DocumentQuotaExceededError(
                current_count=current_count,
                max_quota=self.MAX_FILE_COUNT,
                code="file_count_quota_exceeded",
            )

        current_bytes = self.doc_repo.get_user_storage_bytes(user_id)
        if current_bytes + len(file_bytes) > self.MAX_TOTAL_BYTES:
            raise DocumentQuotaExceededError(
                current_count=current_count,
                max_quota=self.MAX_FILE_COUNT,
                message="Document vault storage quota exceeded (50 MB maximum per student).",
                code="storage_quota_exceeded",
            )

        # Inspect binary magic bytes and 5 MB per-file limit
        validated_mime = validate_uploaded_document(file_bytes, filename=filename)

        return self.doc_repo.save_document(
            user_id=user_id,
            category=category,
            filename=filename,
            mime_type=validated_mime,
            file_bytes=file_bytes,
        )


class GetDocumentFileUseCase:
    """Retrieves document filename, MIME type, and binary bytea payload for owner."""

    def __init__(self, doc_repo: DocumentVaultPort):
        self.doc_repo = doc_repo

    def execute(self, document_id: UUID, user_id: UUID) -> tuple[str, str, bytes]:
        res = self.doc_repo.get_document_bytes(document_id, user_id)
        if not res:
            raise DocumentAccessDeniedError("Document not found or access denied.")
        return res


class DeleteDocumentUseCase:
    """Executes immediate hard-deletion of binary document row."""

    def __init__(self, doc_repo: DocumentVaultPort):
        self.doc_repo = doc_repo

    def execute(self, document_id: UUID, user_id: UUID) -> None:
        deleted = self.doc_repo.delete_document(document_id, user_id)
        if not deleted:
            raise DocumentAccessDeniedError("Document not found or access denied.")
