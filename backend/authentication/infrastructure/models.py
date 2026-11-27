"""Authentication ORM models adhering to UniGerman Constitution Principles I, III, VII.

Citing:
- specs/005-auth-document-vault/data-model.md §2.1 (User)
- specs/005-auth-document-vault/data-model.md §2.2 (AuthToken)
"""

import uuid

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
