"""Domain entities for Authentication & Security bounded context.

Citing:
- specs/005-auth-document-vault/data-model.md §2.1 (User)
- specs/005-auth-document-vault/data-model.md §2.2 (AuthToken)
- specs/005-auth-document-vault/data-model.md §2.3 (DocumentVaultRecord)
- Constitution Principle VII: Clean Architecture (no framework imports)
"""

from dataclasses import dataclass
from datetime import datetime
from enum import StrEnum
from uuid import UUID


class TokenType(StrEnum):
    SIGNUP_VERIFICATION = "SIGNUP_VERIFICATION"
    PASSWORD_RESET = "PASSWORD_RESET"
    EMAIL_CHANGE = "EMAIL_CHANGE"


class DocumentCategory(StrEnum):
    PASSPORT = "passport"
    HIGH_SCHOOL_TRANSCRIPT = "high_school_transcript"
    LANGUAGE_CERTIFICATE = "language_certificate"
    UNIVERSITY_ADMISSION = "university_admission"
    OTHER = "other"


@dataclass(frozen=True)
class UserEntity:
    """Immutable representation of a student identity."""

    id: UUID
    email: str
    phone: str
    is_email_verified: bool
    is_totp_enabled: bool
    is_active: bool
    is_staff: bool
    date_joined: datetime


@dataclass(frozen=True)
class TokenEntity:
    """Immutable representation of a security verification or recovery token."""

    id: UUID
    user_id: UUID
    token_hash: str
    token_type: TokenType
    new_email: str | None
    created_at: datetime
    expires_at: datetime
    consumed_at: datetime | None

    @property
    def is_consumed(self) -> bool:
        return self.consumed_at is not None

    def is_expired(self, current_time: datetime) -> bool:
        return current_time > self.expires_at


@dataclass(frozen=True)
class DocumentMetadataEntity:
    """Lightweight metadata representation of a student document excluding bytea data."""

    id: UUID
    user_id: UUID
    category: str
    filename: str
    mime_type: str
    file_size_bytes: int
    uploaded_at: datetime
