"""Pure dataclass Data Transfer Objects for the Application layer.

Citing:
- specs/005-auth-document-vault/plan.md §4 (Clean Architecture Bounded Context)
- egm/005-auth-document-vault/2026-11-27_DRIFT_REPORT.md
- Constitution Principle VII: Domain and application data contracts free of DRF/ORM imports
"""

from dataclasses import dataclass
from uuid import UUID


@dataclass(frozen=True)
class RegisterStudentDTO:
    """Input payload for student registration."""

    email: str
    password: str
    phone: str = ""


@dataclass(frozen=True)
class LoginStudentDTO:
    """Input payload for student session authentication."""

    email: str
    password: str
    client_ip: str


@dataclass(frozen=True)
class VerifyEmailDTO:
    """Input payload for signup or email verification."""

    token: str


@dataclass(frozen=True)
class ForgotPasswordDTO:
    """Input payload to request password recovery."""

    email: str


@dataclass(frozen=True)
class ResetPasswordDTO:
    """Input payload to reset password with recovery token."""

    token: str
    new_password: str


@dataclass(frozen=True)
class ChangePasswordDTO:
    """Input payload to change password from authenticated profile."""

    user_id: UUID
    current_password: str
    new_password: str


@dataclass(frozen=True)
class RequestEmailChangeDTO:
    """Input payload to initiate student email change."""

    user_id: UUID
    current_password: str
    new_email: str


@dataclass(frozen=True)
class ConfirmEmailChangeDTO:
    """Input payload to confirm student email change."""

    token: str


@dataclass(frozen=True)
class DeleteAccountDTO:
    """Input payload to execute student account self-deletion."""

    user_id: UUID
    password: str


@dataclass(frozen=True)
class UploadDocumentDTO:
    """Input payload to upload binary document to PostgreSQL bytea vault."""

    user_id: UUID
    category: str
    filename: str
    file_bytes: bytes
