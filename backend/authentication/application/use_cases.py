"""Application use cases for Authentication & Document Vault bounded context.

Adheres strictly to Clean Architecture (Principle VII):
Orchestrates domain entities, ports, and Celery tasks without DRF or HTTP dependencies.
Consolidates and re-exports modular application use cases per specs/005-auth-document-vault/plan.md §4.
"""

import hashlib
import re
import secrets
from datetime import timedelta
from uuid import UUID

from django.contrib.auth import authenticate, get_user_model
from django.utils import timezone

from authentication.application.document_use_cases import (
    DeleteDocumentUseCase,
    GetDocumentFileUseCase,
    ListDocumentsUseCase,
    UploadDocumentUseCase,
)
from authentication.application.password_reset_use_cases import (
    ForgotPasswordUseCase,
    ResetPasswordUseCase,
)
from authentication.application.profile_use_cases import (
    ChangePasswordUseCase,
    ConfirmEmailChangeUseCase,
    DeleteAccountUseCase,
    RequestEmailChangeUseCase,
    UpdateProfileUseCase,
)
from authentication.domain.entities import (
    TokenType,
    UserEntity,
)
from authentication.domain.exceptions import (
    AccountLockedError,
    EmailAlreadyRegisteredError,
    InvalidCredentialsError,
    TokenExpiredOrInvalidError,
    UserNotFoundError,
)
from authentication.domain.ports import (
    TokenRepositoryPort,
    UserRepositoryPort,
)
from authentication.infrastructure.rate_limiters import LoginRateLimiter
from authentication.infrastructure.tasks import send_verification_email_task

UserModel = get_user_model()


def _hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.strip().encode("utf-8")).hexdigest()


class RegisterStudentUseCase:
    """Handles student account creation and dispatches 24-hour verification email."""

    def __init__(
        self,
        user_repo: UserRepositoryPort,
        token_repo: TokenRepositoryPort,
    ):
        self.user_repo = user_repo
        self.token_repo = token_repo

    def execute(
        self, email: str, password_raw: str, phone: str = "", full_name: str = ""
    ) -> tuple[UserEntity, str]:
        email_clean = email.strip().lower()
        if not re.match(r"^[^@]+@[^@]+\.[^@]+$", email_clean):
            raise InvalidCredentialsError("Invalid email address format.")

        full_name_clean = full_name.strip()
        if full_name_clean and not (2 <= len(full_name_clean) <= 150):
            raise InvalidCredentialsError("Full name must be between 2 and 150 characters.")

        if len(password_raw) < 12:
            raise InvalidCredentialsError("Password must be at least 12 characters long.")

        from django.contrib.auth.password_validation import validate_password
        from django.core.exceptions import ValidationError as DjangoValidationError

        try:
            validate_password(password_raw)
        except DjangoValidationError as exc:
            raise InvalidCredentialsError(" ".join(exc.messages)) from exc

        if self.user_repo.email_exists(email_clean):
            raise EmailAlreadyRegisteredError(f"Email '{email_clean}' is already registered.")

        user = self.user_repo.create_user(
            email=email_clean,
            password_raw=password_raw,
            phone=phone,
            full_name=full_name_clean,
        )

        # Generate secure random token (24-hour expiration)
        raw_token = secrets.token_urlsafe(32)
        token_hash = _hash_token(raw_token)
        expires_at = timezone.now() + timedelta(hours=24)

        self.token_repo.create_token(
            user_id=user.id,
            token_hash=token_hash,
            token_type=TokenType.SIGNUP_VERIFICATION,
            expires_at=expires_at,
        )

        # Dispatch async email via Celery
        send_verification_email_task.delay(user.email, raw_token)

        return user, raw_token


class LoginStudentUseCase:
    """Authenticates student, enforcing 15-minute lockout on 5 consecutive failures."""

    def __init__(
        self,
        user_repo: UserRepositoryPort,
        rate_limiter: LoginRateLimiter,
    ):
        self.user_repo = user_repo
        self.rate_limiter = rate_limiter

    def execute(self, email: str, password_raw: str, client_ip: str) -> UserModel:
        email_clean = email.strip().lower()

        # Check account & IP lockouts
        locked, retry_after = self.rate_limiter.is_locked(email_clean)
        if not locked and client_ip:
            locked, retry_after = self.rate_limiter.is_locked(client_ip)

        if locked:
            raise AccountLockedError(retry_after_seconds=retry_after)

        user = authenticate(email=email_clean, password=password_raw)
        if not user or not user.is_active or user.is_staff or user.is_superuser:
            self.rate_limiter.record_failure(email_clean)
            if client_ip:
                self.rate_limiter.record_failure(client_ip)
            raise InvalidCredentialsError("Invalid email or password.")

        # Authentication succeeded - reset failed attempts
        self.rate_limiter.reset(email_clean)
        if client_ip:
            self.rate_limiter.reset(client_ip)

        return user


class VerifySignupEmailUseCase:
    """Validates 24-hour signup token and marks student account verified."""

    def __init__(
        self,
        user_repo: UserRepositoryPort,
        token_repo: TokenRepositoryPort,
    ):
        self.user_repo = user_repo
        self.token_repo = token_repo

    def execute(self, raw_token: str) -> UserEntity:
        token_hash = _hash_token(raw_token)
        token = self.token_repo.get_valid_token(token_hash, TokenType.SIGNUP_VERIFICATION)
        if not token:
            raise TokenExpiredOrInvalidError("Verification link is invalid or has expired.")

        self.token_repo.consume_token(token.id)
        user = self.user_repo.mark_email_verified(token.user_id)
        return user


class ResendVerificationEmailUseCase:
    """Issues new 24-hour verification email for unverified student."""

    def __init__(
        self,
        user_repo: UserRepositoryPort,
        token_repo: TokenRepositoryPort,
    ):
        self.user_repo = user_repo
        self.token_repo = token_repo

    def execute(self, user_id: UUID) -> str:
        user = self.user_repo.get_by_id(user_id)
        if not user:
            raise UserNotFoundError(f"User {user_id} not found.")

        if user.is_email_verified:
            return ""

        raw_token = secrets.token_urlsafe(32)
        token_hash = _hash_token(raw_token)
        expires_at = timezone.now() + timedelta(hours=24)

        self.token_repo.create_token(
            user_id=user.id,
            token_hash=token_hash,
            token_type=TokenType.SIGNUP_VERIFICATION,
            expires_at=expires_at,
        )

        send_verification_email_task.delay(user.email, raw_token)
        return raw_token


__all__ = [
    "RegisterStudentUseCase",
    "LoginStudentUseCase",
    "VerifySignupEmailUseCase",
    "ResendVerificationEmailUseCase",
    "ForgotPasswordUseCase",
    "ResetPasswordUseCase",
    "UpdateProfileUseCase",
    "ChangePasswordUseCase",
    "RequestEmailChangeUseCase",
    "ConfirmEmailChangeUseCase",
    "DeleteAccountUseCase",
    "ListDocumentsUseCase",
    "UploadDocumentUseCase",
    "GetDocumentFileUseCase",
    "DeleteDocumentUseCase",
]
