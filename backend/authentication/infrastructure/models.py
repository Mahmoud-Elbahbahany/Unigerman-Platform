"""Authentication ORM models adhering to UniGerman Constitution Principles I, III, VII.

Citing:
- specs/005-auth-document-vault/data-model.md §2.1 (User)
- specs/005-auth-document-vault/data-model.md §2.2 (AuthToken)
"""

import uuid

from django.conf import settings
from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
from django.utils import timezone


class UserManager(BaseUserManager):
    """Custom user manager using normalized email as username."""

    def create_user(self, email: str, password: str | None = None, **extra_fields):
        if not email:
            raise ValueError("The Email field must be set")
        email = self.normalize_email(email).lower()
        extra_fields.setdefault("is_active", True)
        extra_fields.setdefault("is_staff", False)
        extra_fields.setdefault("is_superuser", False)

        user = self.model(email=email, **extra_fields)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_superuser(self, email: str, password: str | None = None, **extra_fields):
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("is_active", True)
        extra_fields.setdefault("is_email_verified", True)

        if extra_fields.get("is_staff") is not True:
            raise ValueError("Superuser must have is_staff=True.")
        if extra_fields.get("is_superuser") is not True:
            raise ValueError("Superuser must have is_superuser=True.")

        return self.create_user(email, password, **extra_fields)


class User(AbstractBaseUser, PermissionsMixin):
    """Custom student and staff user model using UUID primary keys.

    Citing data-model.md §2.1:
    - User.id: UUID primary key.
    - User.email: Unique normalized login credential.
    - User.password: Argon2id hashed password string.
    - User.phone: Optional contact phone (max 32 chars).
    - User.is_email_verified: Soft-gate email verification flag.
    - User.is_totp_enabled: False in v1; TOTP reserved for staff on Django Admin.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email = models.EmailField(
        max_length=254,
        unique=True,
        db_index=True,
        help_text="Student or staff primary login email.",
    )
    full_name = models.CharField(
        max_length=150,
        blank=True,
        default="",
        help_text="Student full name (2-150 characters, required on registration).",
    )
    phone = models.CharField(
        max_length=32,
        blank=True,
        default="",
        help_text="Optional student contact phone number.",
    )
    is_active = models.BooleanField(default=True, help_text="Active user status.")
    is_staff = models.BooleanField(
        default=False,
        help_text="Designates whether user can log into Django Admin.",
    )
    is_email_verified = models.BooleanField(
        default=False,
        db_index=True,
        help_text="Whether email verification token has been consumed.",
    )
    is_totp_enabled = models.BooleanField(
        default=False,
        help_text="Staff-only two-factor TOTP flag (inactive for students in v1 SPA).",
    )
    dossier_reviewed_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Timestamp when a Staff Advisor marked this student dossier reviewed.",
    )
    dossier_reviewed_by = models.ForeignKey(
        "self",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="reviewed_dossiers",
        help_text="Staff Advisor who recorded the Dossier Review Mark.",
    )
    date_joined = models.DateTimeField(default=timezone.now, db_index=True)

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = []

    class Meta:
        db_table = "authentication_user"
        ordering = ["-date_joined"]
        verbose_name = "User"
        verbose_name_plural = "Users"
        indexes = [
            models.Index(fields=["is_email_verified"], name="idx_auth_user_verified"),
            models.Index(fields=["-date_joined"], name="idx_auth_user_joined"),
        ]

    def __str__(self):
        return self.email


class AuthToken(models.Model):
    """Single-use cryptographic security and verification token.

    Citing data-model.md §2.2:
    - AuthToken.id: UUID primary key.
    - AuthToken.user: Foreign key to User.
    - AuthToken.token_hash: SHA-256 digest of secret token.
    - AuthToken.token_type: Enum (SIGNUP_VERIFICATION, PASSWORD_RESET, EMAIL_CHANGE).
    - AuthToken.new_email: Staged target address for email changes.
    - AuthToken.expires_at: Expiration timestamp (30m reset / 24h verification).
    - AuthToken.consumed_at: Timestamp when token was successfully redeemed.
    """

    TOKEN_TYPE_CHOICES = (
        ("SIGNUP_VERIFICATION", "Signup Verification"),
        ("PASSWORD_RESET", "Password Reset"),
        ("EMAIL_CHANGE", "Email Change"),
    )

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name="security_tokens",
        db_index=True,
    )
    token_hash = models.CharField(
        max_length=64,
        unique=True,
        db_index=True,
        help_text="SHA-256 hash of secret token (plain secret is never stored).",
    )
    token_type = models.CharField(
        max_length=32,
        choices=TOKEN_TYPE_CHOICES,
        help_text="Purpose of the token.",
    )
    new_email = models.EmailField(
        max_length=254,
        null=True,
        blank=True,
        help_text="Target new email address for EMAIL_CHANGE tokens.",
    )
    created_at = models.DateTimeField(default=timezone.now)
    expires_at = models.DateTimeField(db_index=True)
    consumed_at = models.DateTimeField(null=True, blank=True, db_index=True)

    class Meta:
        db_table = "authentication_token"
        ordering = ["-created_at"]
        indexes = [
            models.Index(
                fields=["token_hash", "token_type", "consumed_at"],
                name="idx_auth_token_lookup",
            ),
            models.Index(
                fields=["user", "token_type", "consumed_at"],
                name="idx_auth_token_inval",
            ),
            models.Index(fields=["expires_at"], name="idx_auth_token_expiry"),
        ]

    def __str__(self):
        return f"{self.token_type} for User {self.user_id} (expired: {self.is_expired()})"

    def is_expired(self) -> bool:
        return timezone.now() > self.expires_at

    @property
    def is_consumed(self) -> bool:
        return self.consumed_at is not None


class AuditLogEntry(models.Model):
    """Immutable administrative audit record adhering to Constitution Principle III and data-model.md §2.3.

    Captures create, update, delete, and refund actions performed in Django Admin.
    """

    ACTION_FLAG_CHOICES = (
        ("CREATE", "Create"),
        ("UPDATE", "Update"),
        ("DELETE", "Delete"),
        ("REFUND", "Refund"),
    )

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="audit_logs",
        help_text="Authenticated staff member who performed the action.",
    )
    user_email = models.EmailField(
        max_length=254,
        db_index=True,
        help_text="Preserved staff email address even if user account is deleted.",
    )
    ip_address = models.GenericIPAddressField(
        help_text="Client IP address captured from trusted reverse proxy.",
    )
    action_time = models.DateTimeField(
        default=timezone.now,
        db_index=True,
        help_text="Timestamp of action recorded in Africa/Cairo context.",
    )
    content_type = models.CharField(
        max_length=128,
        db_index=True,
        help_text="Model identifier (e.g. catalog.Product, orders.Order).",
    )
    object_id = models.CharField(
        max_length=255,
        db_index=True,
        help_text="String representation of target entity primary key.",
    )
    object_repr = models.CharField(
        max_length=255,
        help_text="Human-readable summary of the affected entity.",
    )
    action_flag = models.CharField(
        max_length=16,
        choices=ACTION_FLAG_CHOICES,
        db_index=True,
        help_text="Action classification (CREATE, UPDATE, DELETE, REFUND).",
    )
    change_message = models.JSONField(
        default=dict,
        blank=True,
        help_text="Structured diff or details of modified fields and values.",
    )

    class Meta:
        db_table = "authentication_audit_log"
        ordering = ["-action_time"]
        verbose_name = "Audit Log Entry"
        verbose_name_plural = "Audit Log Entries"
        indexes = [
            models.Index(fields=["-action_time"], name="idx_audit_log_time"),
            models.Index(fields=["content_type", "object_id"], name="idx_audit_log_target"),
            models.Index(fields=["user_email", "-action_time"], name="idx_audit_log_actor"),
        ]

    def __str__(self):
        return f"[{self.action_time:%Y-%m-%d %H:%M:%S}] {self.user_email} {self.action_flag} {self.content_type}:{self.object_id}"


class StaffTOTPRecoveryCode(models.Model):
    """Single-use Argon2-hashed backup recovery code for Staff/Superuser 2FA.

    Citing specs/014-paymob-refunds-totp-recovery/data-model.md §2.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name="totp_recovery_codes",
        db_index=True,
        help_text="Staff or superuser account owning this backup recovery code.",
    )
    code_hash = models.CharField(
        max_length=255,
        help_text="Irreversible Argon2 hash of the normalized backup recovery code.",
    )
    is_used = models.BooleanField(
        default=False,
        help_text="True once this single-use recovery code has been consumed.",
    )
    used_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Timestamp when this recovery code was consumed.",
    )
    created_at = models.DateTimeField(
        auto_now_add=True,
        help_text="Creation timestamp for this recovery code.",
    )

    class Meta:
        db_table = "authentication_staff_totp_recovery_code"
        ordering = ["created_at"]
        verbose_name = "Staff TOTP Recovery Code"
        verbose_name_plural = "Staff TOTP Recovery Codes"
        indexes = [
            models.Index(fields=["user", "is_used"], name="idx_totp_recovery_user_used"),
        ]

    def __str__(self):
        state = "used" if self.is_used else "unused"
        return f"RecoveryCode({self.user_id}, {state})"
