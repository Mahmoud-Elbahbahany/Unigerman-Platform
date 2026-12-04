"""Domain repository and service ports for Authentication bounded context.

Free of Django, DRF, and external framework imports per Constitution Principle VII.
"""

from abc import ABC, abstractmethod
from uuid import UUID

from .entities import DocumentMetadataEntity, TokenEntity, TokenType, UserEntity


class UserRepositoryPort(ABC):
    """Abstract port for user persistence."""

    @abstractmethod
    def get_by_id(self, user_id: UUID) -> UserEntity | None:
        """Fetch user by UUID."""

    @abstractmethod
    def get_by_email(self, email: str) -> UserEntity | None:
        """Fetch user by email."""

    @abstractmethod
    def email_exists(self, email: str) -> bool:
        """Check if email is already registered."""

    @abstractmethod
    def create_user(
        self, email: str, password_raw: str, phone: str = "", full_name: str = ""
    ) -> UserEntity:
        """Create new student account with Argon2 hashing."""

    @abstractmethod
    def update_phone(self, user_id: UUID, phone: str) -> UserEntity:
        """Update student contact phone."""

    @abstractmethod
    def mark_email_verified(self, user_id: UUID) -> UserEntity:
        """Mark student email as verified."""

    @abstractmethod
    def update_email(self, user_id: UUID, new_email: str) -> UserEntity:
        """Update student primary email."""

    @abstractmethod
    def delete_account_anonymize_orders(self, user_id: UUID) -> None:
        """Permanently erase user and documents, preserving paid orders with user_id = NULL."""


class TokenRepositoryPort(ABC):
    """Abstract port for security tokens."""

    @abstractmethod
    def create_token(
        self,
        user_id: UUID,
        token_hash: str,
        token_type: TokenType,
        expires_at,
        new_email: str | None = None,
    ) -> TokenEntity:
        """Create single-use token record."""

    @abstractmethod
    def get_valid_token(self, token_hash: str, token_type: TokenType) -> TokenEntity | None:
        """Find unexpired, unconsumed token by hash and type."""

    @abstractmethod
    def consume_token(self, token_id: UUID) -> None:
        """Mark token as consumed."""

    @abstractmethod
    def invalidate_previous_tokens(self, user_id: UUID, token_type: TokenType) -> None:
        """Invalidate earlier unused tokens of the same type for user."""


class DocumentVaultPort(ABC):
    """Abstract port for binary document vault operations."""

    @abstractmethod
    def count_user_documents(self, user_id: UUID) -> int:
        """Count active documents owned by user."""

    def get_user_storage_bytes(self, user_id: UUID) -> int:
        """Return total stored bytes across active documents owned by user."""
        return 0

    def lock_student_for_upload(self, user_id: UUID) -> None:
        """Acquire a per-student serialization lock before quota check and insert."""
        return None

    @abstractmethod
    def list_user_documents(self, user_id: UUID) -> list[DocumentMetadataEntity]:
        """List metadata for user documents (excluding bytea payload)."""

    @abstractmethod
    def save_document(
        self,
        user_id: UUID,
        category: str,
        filename: str,
        mime_type: str,
        file_bytes: bytes,
    ) -> DocumentMetadataEntity:
        """Persist document binary directly into PostgreSQL bytea."""

    @abstractmethod
    def get_document_bytes(self, document_id: UUID, user_id: UUID) -> tuple[str, str, bytes] | None:
        """Retrieve filename, mime_type, and raw bytea payload for owner."""

    @abstractmethod
    def delete_document(self, document_id: UUID, user_id: UUID) -> bool:
        """Execute immediate hard deletion of binary row."""
