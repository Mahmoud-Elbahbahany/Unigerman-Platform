"""Password recovery application use cases.

Citing:
- specs/005-auth-document-vault/plan.md §4 (Clean Architecture Bounded Context)
- specs/005-auth-document-vault/tasks.md T023
- Constitution Principle III: 30-minute expiration, all-device session purge
"""

import hashlib
import secrets
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.utils import timezone

from authentication.domain.entities import TokenType
from authentication.domain.exceptions import (
    InvalidCredentialsError,
    TokenExpiredOrInvalidError,
    UserNotFoundError,
)
from authentication.domain.ports import TokenRepositoryPort, UserRepositoryPort
from authentication.infrastructure.tasks import send_password_reset_email_task

UserModel = get_user_model()


def _hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.strip().encode("utf-8")).hexdigest()


class ForgotPasswordUseCase:
    """Generates 30-minute password reset link. Silently ignores non-existent emails."""

    def __init__(
        self,
        user_repo: UserRepositoryPort,
        token_repo: TokenRepositoryPort,
    ):
        self.user_repo = user_repo
        self.token_repo = token_repo

    def execute(self, email: str) -> None:
        email_clean = email.strip().lower()
        user = self.user_repo.get_by_email(email_clean)
        if not user or not user.is_active:
            # Silent return to prevent email enumeration per Constitution Principle III
            return

        raw_token = secrets.token_urlsafe(32)
        token_hash = _hash_token(raw_token)
        # 30-minute expiration strictly enforced per Constitution Principle III
        expires_at = timezone.now() + timedelta(minutes=30)

        self.token_repo.create_token(
            user_id=user.id,
            token_hash=token_hash,
            token_type=TokenType.PASSWORD_RESET,
            expires_at=expires_at,
        )

        send_password_reset_email_task.delay(user.email, raw_token)


class ResetPasswordUseCase:
    """Validates 30-min token and updates password, rotating session auth hash."""

    def __init__(
        self,
        token_repo: TokenRepositoryPort,
    ):
        self.token_repo = token_repo

    def execute(self, raw_token: str, new_password_raw: str) -> None:
        if len(new_password_raw) < 12:
            raise InvalidCredentialsError("Password must be at least 12 characters long.")

        token_hash = _hash_token(raw_token)
        token = self.token_repo.get_valid_token(token_hash, TokenType.PASSWORD_RESET)
        if not token:
            raise TokenExpiredOrInvalidError("Password reset link is invalid or has expired.")

        try:
            user = UserModel.objects.get(id=token.user_id)
        except UserModel.DoesNotExist as err:
            raise UserNotFoundError("User not found.") from err

        # Consume token immediately
        self.token_repo.consume_token(token.id)

        # Set new password using Argon2 and save
        user.set_password(new_password_raw)
        user.save()
