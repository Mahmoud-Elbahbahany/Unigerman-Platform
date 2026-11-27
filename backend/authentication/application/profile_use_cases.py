"""Student profile management and lifecycle application use cases.

Citing:
- specs/005-auth-document-vault/plan.md §4 (Clean Architecture Bounded Context)
- specs/005-auth-document-vault/tasks.md T033
- Constitution Principle III: phone update without password, email change via 24h link, account deletion preserving paid orders with user_id=NULL
"""

import hashlib
import re
import secrets
from datetime import timedelta
from uuid import UUID

from django.contrib.auth import get_user_model
from django.utils import timezone

from authentication.domain.entities import TokenType, UserEntity
from authentication.domain.exceptions import (
    EmailAlreadyRegisteredError,
    InvalidCredentialsError,
    TokenExpiredOrInvalidError,
    UserNotFoundError,
)
from authentication.domain.ports import TokenRepositoryPort, UserRepositoryPort
from authentication.infrastructure.tasks import send_email_change_confirmation_task

UserModel = get_user_model()


def _hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.strip().encode("utf-8")).hexdigest()


class UpdateProfileUseCase:
    """Updates student profile fields (e.g. phone)."""

    def __init__(self, user_repo: UserRepositoryPort):
        self.user_repo = user_repo

    def execute(self, user_id: UUID, phone: str) -> UserEntity:
        return self.user_repo.update_phone(user_id=user_id, phone=phone)


class ChangePasswordUseCase:
    """Changes password for authenticated student requiring current password verification."""

    def execute(self, user_id: UUID, current_password_raw: str, new_password_raw: str) -> None:
        if len(new_password_raw) < 12:
            raise InvalidCredentialsError("New password must be at least 12 characters long.")

        try:
            user = UserModel.objects.get(id=user_id)
        except UserModel.DoesNotExist as err:
            raise UserNotFoundError("User not found.") from err

        if not user.check_password(current_password_raw):
            raise InvalidCredentialsError("Current password is incorrect.")

        user.set_password(new_password_raw)
        user.save()


class RequestEmailChangeUseCase:
    """Verifies current password and dispatches 24-hour confirmation to new email."""

    def __init__(
        self,
        user_repo: UserRepositoryPort,
        token_repo: TokenRepositoryPort,
    ):
        self.user_repo = user_repo
        self.token_repo = token_repo

    def execute(self, user_id: UUID, current_password_raw: str, new_email: str) -> None:
        new_email_clean = new_email.strip().lower()
        if not re.match(r"^[^@]+@[^@]+\.[^@]+$", new_email_clean):
            raise InvalidCredentialsError("Invalid email address format.")

        try:
            user = UserModel.objects.get(id=user_id)
        except UserModel.DoesNotExist as err:
            raise UserNotFoundError("User not found.") from err

        if not user.check_password(current_password_raw):
            raise InvalidCredentialsError("Current password is incorrect.")

        if self.user_repo.email_exists(new_email_clean):
            raise EmailAlreadyRegisteredError(f"Email '{new_email_clean}' is already registered.")

        raw_token = secrets.token_urlsafe(32)
        token_hash = _hash_token(raw_token)
        expires_at = timezone.now() + timedelta(hours=24)

        self.token_repo.create_token(
            user_id=user.id,
            token_hash=token_hash,
            token_type=TokenType.EMAIL_CHANGE,
            expires_at=expires_at,
            new_email=new_email_clean,
        )

        send_email_change_confirmation_task.delay(new_email_clean, raw_token)


class ConfirmEmailChangeUseCase:
    """Validates confirmation token and updates student email address."""

    def __init__(
        self,
        user_repo: UserRepositoryPort,
        token_repo: TokenRepositoryPort,
    ):
        self.user_repo = user_repo
        self.token_repo = token_repo

    def execute(self, raw_token: str) -> UserEntity:
        token_hash = _hash_token(raw_token)
        token = self.token_repo.get_valid_token(token_hash, TokenType.EMAIL_CHANGE)
        if not token or not token.new_email:
            raise TokenExpiredOrInvalidError(
                "Email change confirmation link is invalid or expired."
            )

        self.token_repo.consume_token(token.id)
        user = self.user_repo.update_email(user_id=token.user_id, new_email=token.new_email)
        return user


class DeleteAccountUseCase:
    """Verifies password and executes self-service deletion, preserving paid orders with user_id=NULL."""

    def __init__(self, user_repo: UserRepositoryPort):
        self.user_repo = user_repo

    def execute(self, user_id: UUID, password_raw: str) -> None:
        try:
            user = UserModel.objects.get(id=user_id)
        except UserModel.DoesNotExist as err:
            raise UserNotFoundError("User not found.") from err

        if not user.check_password(password_raw):
            raise InvalidCredentialsError("Password is incorrect.")

        self.user_repo.delete_account_anonymize_orders(user_id)
