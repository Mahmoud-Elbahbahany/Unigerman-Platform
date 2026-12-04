"""DRF serializers for Authentication, Profile, and Document Vault.

Citing specs/005-auth-document-vault/contracts/auth-api.json.
"""

from rest_framework import serializers

from authentication.domain.entities import DocumentCategory
from authentication.infrastructure.models import User


class UserResponseSerializer(serializers.ModelSerializer):
    """Serializes student identity representation."""

    phone = serializers.CharField(allow_blank=True, default="")

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "full_name",
            "phone",
            "is_email_verified",
            "is_staff",
            "date_joined",
        ]
        read_only_fields = fields


class RegisterRequestSerializer(serializers.Serializer):
    """Payload for student registration."""

    full_name = serializers.CharField(min_length=2, max_length=150, trim_whitespace=True)
    email = serializers.EmailField(max_length=254)
    password = serializers.CharField(min_length=12, max_length=128, write_only=True)
    phone = serializers.CharField(max_length=32, required=False, allow_blank=True, default="")


class LoginRequestSerializer(serializers.Serializer):
    """Payload for session login."""

    email = serializers.EmailField(max_length=254)
    password = serializers.CharField(write_only=True)


class VerifyEmailRequestSerializer(serializers.Serializer):
    """Payload for email verification token submission."""

    token = serializers.CharField(min_length=16, max_length=128)


class ForgotPasswordRequestSerializer(serializers.Serializer):
    """Payload to request password reset email."""

    email = serializers.EmailField(max_length=254)


class ResetPasswordRequestSerializer(serializers.Serializer):
    """Payload to complete password reset."""

    token = serializers.CharField(min_length=16, max_length=128)
    new_password = serializers.CharField(min_length=12, max_length=128, write_only=True)


class UpdateProfileRequestSerializer(serializers.Serializer):
    """Payload to update student profile attributes."""

    phone = serializers.CharField(max_length=32, required=False, allow_blank=True)


class ChangePasswordRequestSerializer(serializers.Serializer):
    """Payload to change student password."""

    current_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(min_length=12, max_length=128, write_only=True)


class RequestEmailChangeSerializer(serializers.Serializer):
    """Payload to initiate email change."""

    current_password = serializers.CharField(write_only=True)
    new_email = serializers.EmailField(max_length=254)


class ConfirmEmailChangeSerializer(serializers.Serializer):
    """Payload to finalize email change."""

    token = serializers.CharField(min_length=16, max_length=128)


class DeleteAccountRequestSerializer(serializers.Serializer):
    """Payload for self-service account deletion."""

    password = serializers.CharField(write_only=True)


class DocumentUploadRequestSerializer(serializers.Serializer):
    """Payload for document vault upload."""

    file = serializers.FileField()
    category = serializers.ChoiceField(
        choices=[(c.value, c.name) for c in DocumentCategory],
        default=DocumentCategory.OTHER.value,
    )


class DocumentResponseSerializer(serializers.Serializer):
    """Metadata response for student document record."""

    id = serializers.UUIDField(read_only=True)
    category = serializers.CharField(read_only=True)
    filename = serializers.CharField(read_only=True)
    file_size_bytes = serializers.IntegerField(read_only=True)
    mime_type = serializers.CharField(read_only=True)
    uploaded_at = serializers.DateTimeField(read_only=True)
