"""Django ORM repository implementations for Authentication bounded context.

Adheres to Clean Architecture (Principle VII):
Implements UserRepositoryPort, TokenRepositoryPort, and DocumentVaultPort from domain.ports.
"""

from datetime import datetime
from uuid import UUID

from django.apps import apps
from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone

from authentication.domain.entities import (
    DocumentCategory,
    DocumentMetadataEntity,
    TokenEntity,
    TokenType,
    UserEntity,
)
from authentication.domain.exceptions import (
    DocumentQuotaExceededError,
    EmailAlreadyExistsError,
    InvalidTokenError,
    UserNotFoundError,
)
from authentication.domain.ports import (
    DocumentVaultPort,
    TokenRepositoryPort,
    UserRepositoryPort,
)
from authentication.infrastructure.models import AuthToken
from common.models import DocumentVaultRecord

UserModel = get_user_model()


def _to_user_entity(user: UserModel) -> UserEntity:
    return UserEntity(
        id=user.id,
        email=user.email,
        phone=user.phone or "",
        is_email_verified=user.is_email_verified,
        is_totp_enabled=user.is_totp_enabled,
        is_active=user.is_active,
        is_staff=user.is_staff,
        date_joined=user.date_joined,
    )


def _to_token_entity(token: AuthToken) -> TokenEntity:
    return TokenEntity(
        id=token.id,
        user_id=token.user_id,
        token_hash=token.token_hash,
        token_type=TokenType(token.token_type),
        new_email=token.new_email,
        created_at=token.created_at,
        expires_at=token.expires_at,
        consumed_at=token.consumed_at,
    )


class DjangoUserRepository(UserRepositoryPort):
    """Repository adapter implementing UserRepositoryPort using Django ORM."""

    def get_by_id(self, user_id: UUID) -> UserEntity | None:
        try:
            user = UserModel.objects.get(id=user_id)
            return _to_user_entity(user)
        except UserModel.DoesNotExist:
            return None

    def get_by_email(self, email: str) -> UserEntity | None:
        normalized = email.strip().lower()
        try:
            user = UserModel.objects.get(email=normalized)
            return _to_user_entity(user)
        except UserModel.DoesNotExist:
            return None

    def email_exists(self, email: str) -> bool:
        normalized = email.strip().lower()
        return UserModel.objects.filter(email=normalized).exists()

    def create_user(
        self, email: str, password_raw: str, phone: str = "", full_name: str = ""
    ) -> UserEntity:
        normalized = email.strip().lower()
        if self.email_exists(normalized):
            raise EmailAlreadyExistsError(f"Email '{normalized}' is already registered.")

        user = UserModel.objects.create_user(
            email=normalized,
            password=password_raw,
            phone=phone.strip(),
            full_name=full_name.strip(),
            is_email_verified=False,
            is_totp_enabled=False,
        )
        return _to_user_entity(user)

    def update_phone(self, user_id: UUID, phone: str) -> UserEntity:
        try:
            user = UserModel.objects.get(id=user_id)
            user.phone = phone.strip()
            user.save(update_fields=["phone"])
            return _to_user_entity(user)
        except UserModel.DoesNotExist as err:
            raise UserNotFoundError(f"User {user_id} not found.") from err

    def mark_email_verified(self, user_id: UUID) -> UserEntity:
        try:
            user = UserModel.objects.get(id=user_id)
            user.is_email_verified = True
            user.save(update_fields=["is_email_verified"])
            return _to_user_entity(user)
        except UserModel.DoesNotExist as err:
            raise UserNotFoundError(f"User {user_id} not found.") from err

    def update_email(self, user_id: UUID, new_email: str) -> UserEntity:
        normalized = new_email.strip().lower()
        if UserModel.objects.filter(email=normalized).exclude(id=user_id).exists():
            raise EmailAlreadyExistsError(f"Email '{normalized}' is already registered.")

        try:
            user = UserModel.objects.get(id=user_id)
            user.email = normalized
            user.is_email_verified = True
            user.save(update_fields=["email", "is_email_verified"])
            return _to_user_entity(user)
        except UserModel.DoesNotExist as err:
            raise UserNotFoundError(f"User {user_id} not found.") from err

    @transaction.atomic
    def delete_account_anonymize_orders(self, user_id: UUID) -> None:
        """Permanently delete user, cascade-delete document vault, and anonymize paid orders."""
        try:
            user = UserModel.objects.get(id=user_id)
        except UserModel.DoesNotExist:
            return

        # Anonymize orders if orders app exists
        if apps.is_installed("orders"):
            try:
                Order = apps.get_model("orders", "Order")
                Order.objects.filter(user_id=user_id).update(user_id=None)
            except (LookupError, Exception):
                pass

        # Explicitly delete document vault files owned by user
        DocumentVaultRecord.objects.filter(user_id=user_id).delete()
        # Delete user
        user.delete()


class DjangoTokenRepository(TokenRepositoryPort):
    """Repository adapter implementing TokenRepositoryPort using Django ORM."""

    def create_token(
        self,
        user_id: UUID,
        token_hash: str,
        token_type: TokenType,
        expires_at: datetime,
        new_email: str | None = None,
    ) -> TokenEntity:
        # First invalidate any prior unused tokens for this user and type
        self.invalidate_previous_tokens(user_id, token_type)

        token = AuthToken.objects.create(
            user_id=user_id,
            token_hash=token_hash,
            token_type=token_type.value,
            expires_at=expires_at,
            new_email=new_email.strip().lower() if new_email else None,
        )
        return _to_token_entity(token)

    def get_valid_token(self, token_hash: str, token_type: TokenType) -> TokenEntity | None:
        now = timezone.now()
        token = (
            AuthToken.objects.filter(
                token_hash=token_hash,
                token_type=token_type.value,
                consumed_at__isnull=True,
                expires_at__gt=now,
            )
            .order_by("-created_at")
            .first()
        )
        if not token:
            return None
        return _to_token_entity(token)

    def consume_token(self, token_id: UUID) -> None:
        now = timezone.now()
        updated = AuthToken.objects.filter(id=token_id, consumed_at__isnull=True).update(
            consumed_at=now
        )
        if not updated:
            raise InvalidTokenError("Token has already been consumed or is invalid.")

    def invalidate_previous_tokens(self, user_id: UUID, token_type: TokenType) -> None:
        now = timezone.now()
        AuthToken.objects.filter(
            user_id=user_id,
            token_type=token_type.value,
            consumed_at__isnull=True,
        ).update(consumed_at=now)


class DjangoDocumentVaultRepository(DocumentVaultPort):
    """Repository adapter implementing DocumentVaultPort using PostgreSQL bytea."""

    MAX_QUOTA = 20
    MAX_TOTAL_BYTES = 50 * 1024 * 1024

    def count_user_documents(self, user_id: UUID) -> int:
        return DocumentVaultRecord.objects.filter(user_id=user_id).count()

    def get_user_storage_bytes(self, user_id: UUID) -> int:
        from django.db.models import Sum

        total = DocumentVaultRecord.objects.filter(user_id=user_id).aggregate(
            total=Sum("file_size_bytes")
        )["total"]
        return int(total or 0)

    def lock_student_for_upload(self, user_id: UUID) -> None:
        UserModel.objects.select_for_update().get(id=user_id)

    def list_user_documents(self, user_id: UUID) -> list[DocumentMetadataEntity]:
        records = (
            DocumentVaultRecord.objects.filter(user_id=user_id)
            .defer("file_data")
            .order_by("-uploaded_at")
        )
        results: list[DocumentMetadataEntity] = []
        for r in records:
            cat_value = r.document_type.lower()
            try:
                category = DocumentCategory(cat_value)
            except ValueError:
                category = DocumentCategory.OTHER

            results.append(
                DocumentMetadataEntity(
                    id=r.id,
                    user_id=r.user_id,
                    category=category.value,
                    filename=r.filename,
                    mime_type=r.mime_type,
                    file_size_bytes=r.file_size_bytes,
                    uploaded_at=r.uploaded_at,
                )
            )
        return results

    @transaction.atomic
    def save_document(
        self,
        user_id: UUID,
        category: str,
        filename: str,
        mime_type: str,
        file_bytes: bytes,
    ) -> DocumentMetadataEntity:
        self.lock_student_for_upload(user_id)

        current_count = self.count_user_documents(user_id)
        if current_count >= self.MAX_QUOTA:
            raise DocumentQuotaExceededError(
                current_count=current_count,
                max_quota=self.MAX_QUOTA,
                message=f"Document vault quota reached ({self.MAX_QUOTA} documents maximum).",
                code="file_count_quota_exceeded",
            )

        current_bytes = self.get_user_storage_bytes(user_id)
        if current_bytes + len(file_bytes) > self.MAX_TOTAL_BYTES:
            raise DocumentQuotaExceededError(
                current_count=current_count,
                max_quota=self.MAX_QUOTA,
                message="Document vault storage quota exceeded (50 MB maximum per student).",
                code="storage_quota_exceeded",
            )

        cat_clean = category.strip().lower()
        try:
            valid_cat = DocumentCategory(cat_clean)
        except ValueError:
            valid_cat = DocumentCategory.OTHER

        record = DocumentVaultRecord.objects.create(
            user_id=user_id,
            document_type=valid_cat.value,
            filename=filename.strip(),
            mime_type=mime_type.strip().lower(),
            file_size_bytes=len(file_bytes),
            file_data=file_bytes,
            uploaded_at=timezone.now(),
        )

        return DocumentMetadataEntity(
            id=record.id,
            user_id=record.user_id,
            category=valid_cat.value,
            filename=record.filename,
            mime_type=record.mime_type,
            file_size_bytes=record.file_size_bytes,
            uploaded_at=record.uploaded_at,
        )

    def get_document_bytes(self, document_id: UUID, user_id: UUID) -> tuple[str, str, bytes] | None:
        try:
            record = DocumentVaultRecord.objects.get(id=document_id, user_id=user_id)
            # BinaryField returns bytes or memoryview
            raw_bytes = bytes(record.file_data) if record.file_data else b""
            return (record.filename, record.mime_type, raw_bytes)
        except DocumentVaultRecord.DoesNotExist:
            return None

    def delete_document(self, document_id: UUID, user_id: UUID) -> bool:
        deleted_count, _ = DocumentVaultRecord.objects.filter(
            id=document_id, user_id=user_id
        ).delete()
        return deleted_count > 0
