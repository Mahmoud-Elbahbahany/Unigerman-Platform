"""DRF API views for Authentication, Profile, and Document Vault subsystems.

Adheres strictly to:
- Constitution Principle I (PostgreSQL bytea <= 5 MB)
- Constitution Principle III (Session auth, zero localStorage tokens, 15-min lockout)
- Constitution Principle VII (Clean Architecture)
"""

import logging
from uuid import UUID

from django.contrib.auth import login as django_login
from django.contrib.auth import logout as django_login_logout
from django.contrib.auth import update_session_auth_hash
from django.http import HttpResponse
from django.middleware.csrf import get_token
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from authentication.application.use_cases import (
    ChangePasswordUseCase,
    ConfirmEmailChangeUseCase,
    DeleteAccountUseCase,
    DeleteDocumentUseCase,
    ForgotPasswordUseCase,
    GetDocumentFileUseCase,
    ListDocumentsUseCase,
    LoginStudentUseCase,
    RegisterStudentUseCase,
    RequestEmailChangeUseCase,
    ResendVerificationEmailUseCase,
    ResetPasswordUseCase,
    UpdateProfileUseCase,
    UploadDocumentUseCase,
    VerifySignupEmailUseCase,
)
from authentication.domain.exceptions import (
    AccountLockedError,
    AuthenticationDomainError,
    DocumentAccessDeniedError,
    DocumentQuotaExceededError,
    EmailAlreadyRegisteredError,
    InvalidCredentialsError,
    TokenExpiredOrInvalidError,
    UnverifiedEmailError,
    UserNotFoundError,
)
from authentication.infrastructure.models import User
from authentication.infrastructure.rate_limiters import LoginRateLimiter
from authentication.infrastructure.repositories import (
    DjangoDocumentVaultRepository,
    DjangoTokenRepository,
    DjangoUserRepository,
)
from authentication.infrastructure.serializers import (
    ChangePasswordRequestSerializer,
    ConfirmEmailChangeSerializer,
    DeleteAccountRequestSerializer,
    DocumentResponseSerializer,
    DocumentUploadRequestSerializer,
    ForgotPasswordRequestSerializer,
    LoginRequestSerializer,
    RegisterRequestSerializer,
    RequestEmailChangeSerializer,
    ResetPasswordRequestSerializer,
    UpdateProfileRequestSerializer,
    UserResponseSerializer,
    VerifyEmailRequestSerializer,
)
from common.content_disposition import content_disposition

logger = logging.getLogger("authentication.views")


def _get_client_ip(request) -> str:
    from common.ip import get_client_ip

    return get_client_ip(request)


class CsrfCookieView(APIView):
    """Issues CSRF cookie and returns token string."""

    permission_classes = [AllowAny]

    def get(self, request):
        token = get_token(request)
        return Response({"csrfToken": token}, status=status.HTTP_200_OK)


class RegisterView(APIView):
    """Registers new prospective student with Argon2 password hashing and soft email verification."""

    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegisterRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        user_repo = DjangoUserRepository()
        token_repo = DjangoTokenRepository()
        use_case = RegisterStudentUseCase(user_repo=user_repo, token_repo=token_repo)

        try:
            user_entity, _ = use_case.execute(
                email=data["email"],
                password_raw=data["password"],
                phone=data.get("phone", ""),
                full_name=data["full_name"],
            )
            user_orm = User.objects.get(id=user_entity.id)
            # Soft verification gate allows immediate session login
            django_login(request, user_orm)
            return Response(UserResponseSerializer(user_orm).data, status=status.HTTP_201_CREATED)
        except EmailAlreadyRegisteredError as e:
            return Response({"error": str(e)}, status=status.HTTP_409_CONFLICT)
        except InvalidCredentialsError as e:
            return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)


class LoginView(APIView):
    """Authenticates student session using Argon2 and enforces 15-minute lockout."""

    permission_classes = [AllowAny]

    def post(self, request):
        serializer = LoginRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        user_repo = DjangoUserRepository()
        rate_limiter = LoginRateLimiter()
        use_case = LoginStudentUseCase(user_repo=user_repo, rate_limiter=rate_limiter)
        client_ip = _get_client_ip(request)

        try:
            user_orm = use_case.execute(
                email=data["email"],
                password_raw=data["password"],
                client_ip=client_ip,
            )
            django_login(request, user_orm)
            return Response(UserResponseSerializer(user_orm).data, status=status.HTTP_200_OK)
        except AccountLockedError as e:
            resp = Response(
                {"error": str(e), "retry_after": e.retry_after_seconds},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )
            resp["Retry-After"] = str(e.retry_after_seconds)
            return resp
        except InvalidCredentialsError:
            return Response(
                {"error": "Invalid email or password."},
                status=status.HTTP_401_UNAUTHORIZED,
            )


class LogoutView(APIView):
    """Purges current server session and cookie."""

    permission_classes = [AllowAny]

    def post(self, request):
        django_login_logout(request)
        return Response(status=status.HTTP_204_NO_CONTENT)


class CurrentUserView(APIView):
    """Returns currently authenticated student identity."""

    permission_classes = [AllowAny]

    def get(self, request):
        if not request.user or not request.user.is_authenticated:
            return Response(
                {"error": "Authentication required."},
                status=status.HTTP_401_UNAUTHORIZED,
            )
        return Response(UserResponseSerializer(request.user).data, status=status.HTTP_200_OK)


class VerifyEmailView(APIView):
    """Verifies student email via 24-hour token."""

    permission_classes = [AllowAny]

    def post(self, request):
        serializer = VerifyEmailRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user_repo = DjangoUserRepository()
        token_repo = DjangoTokenRepository()
        use_case = VerifySignupEmailUseCase(user_repo=user_repo, token_repo=token_repo)

        try:
            user_entity = use_case.execute(raw_token=serializer.validated_data["token"])
            return Response(
                {
                    "message": "Email verified successfully.",
                    "is_email_verified": user_entity.is_email_verified,
                },
                status=status.HTTP_200_OK,
            )
        except TokenExpiredOrInvalidError as e:
            return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)


class ResendVerificationEmailView(APIView):
    """Resends verification email to authenticated student."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        user_repo = DjangoUserRepository()
        token_repo = DjangoTokenRepository()
        use_case = ResendVerificationEmailUseCase(user_repo=user_repo, token_repo=token_repo)

        try:
            use_case.execute(user_id=request.user.id)
            return Response(
                {"message": "Verification email sent."},
                status=status.HTTP_200_OK,
            )
        except Exception as e:
            return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)


class ForgotPasswordView(APIView):
    """Initiates password reset email flow. Silently ignores unknown emails."""

    permission_classes = [AllowAny]

    def post(self, request):
        serializer = ForgotPasswordRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user_repo = DjangoUserRepository()
        token_repo = DjangoTokenRepository()
        use_case = ForgotPasswordUseCase(user_repo=user_repo, token_repo=token_repo)
        use_case.execute(email=serializer.validated_data["email"])

        return Response(
            {"message": "If this email is registered, a password reset link has been sent."},
            status=status.HTTP_200_OK,
        )


class ResetPasswordView(APIView):
    """Finalizes password reset and invalidates all existing sessions."""

    permission_classes = [AllowAny]

    def post(self, request):
        serializer = ResetPasswordRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        token_repo = DjangoTokenRepository()
        use_case = ResetPasswordUseCase(token_repo=token_repo)

        try:
            use_case.execute(
                raw_token=serializer.validated_data["token"],
                new_password_raw=serializer.validated_data["new_password"],
            )
            return Response(
                {
                    "message": "Password has been reset successfully. Please log in with your new password."
                },
                status=status.HTTP_200_OK,
            )
        except (TokenExpiredOrInvalidError, InvalidCredentialsError, UserNotFoundError) as e:
            return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)


class ProfileView(APIView):
    """Reads or updates student profile."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(UserResponseSerializer(request.user).data, status=status.HTTP_200_OK)

    def patch(self, request):
        serializer = UpdateProfileRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user_repo = DjangoUserRepository()
        use_case = UpdateProfileUseCase(user_repo=user_repo)

        phone_value = serializer.validated_data.get("phone", request.user.phone)
        user_entity = use_case.execute(
            user_id=request.user.id,
            phone=phone_value,
        )
        user_orm = User.objects.get(id=user_entity.id)
        return Response(UserResponseSerializer(user_orm).data, status=status.HTTP_200_OK)


class ChangePasswordView(APIView):
    """Changes password for authenticated student."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        use_case = ChangePasswordUseCase()
        try:
            use_case.execute(
                user_id=request.user.id,
                current_password_raw=serializer.validated_data["current_password"],
                new_password_raw=serializer.validated_data["new_password"],
            )
            # Refresh user instance to obtain new password hash before rotating session auth hash
            request.user.refresh_from_db()
            update_session_auth_hash(request, request.user)
            return Response(
                {"message": "Password changed successfully."}, status=status.HTTP_200_OK
            )
        except InvalidCredentialsError as e:
            return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)


class RequestEmailChangeView(APIView):
    """Initiates email change request."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = RequestEmailChangeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user_repo = DjangoUserRepository()
        token_repo = DjangoTokenRepository()
        use_case = RequestEmailChangeUseCase(user_repo=user_repo, token_repo=token_repo)

        try:
            use_case.execute(
                user_id=request.user.id,
                current_password_raw=serializer.validated_data["current_password"],
                new_email=serializer.validated_data["new_email"],
            )
            return Response(
                {"message": "Confirmation link sent to your new email address."},
                status=status.HTTP_200_OK,
            )
        except EmailAlreadyRegisteredError as e:
            return Response({"error": str(e)}, status=status.HTTP_409_CONFLICT)
        except InvalidCredentialsError as e:
            return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)


class ConfirmEmailChangeView(APIView):
    """Confirms email change using token."""

    permission_classes = [AllowAny]

    def post(self, request):
        serializer = ConfirmEmailChangeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user_repo = DjangoUserRepository()
        token_repo = DjangoTokenRepository()
        use_case = ConfirmEmailChangeUseCase(user_repo=user_repo, token_repo=token_repo)

        try:
            user_entity = use_case.execute(raw_token=serializer.validated_data["token"])
            user_orm = User.objects.get(id=user_entity.id)
            return Response(UserResponseSerializer(user_orm).data, status=status.HTTP_200_OK)
        except (TokenExpiredOrInvalidError, EmailAlreadyRegisteredError) as e:
            return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)


class DeleteAccountView(APIView):
    """Self-service student account erasure, preserving paid orders with user_id = NULL."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = DeleteAccountRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user_repo = DjangoUserRepository()
        use_case = DeleteAccountUseCase(user_repo=user_repo)

        try:
            user_id = request.user.id
            use_case.execute(user_id=user_id, password_raw=serializer.validated_data["password"])
            django_login_logout(request)
            return Response({"message": "Account successfully deleted."}, status=status.HTTP_200_OK)
        except InvalidCredentialsError as e:
            return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)


class DocumentListCreateView(APIView):
    """Lists student documents or uploads new document to PostgreSQL bytea."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        doc_repo = DjangoDocumentVaultRepository()
        use_case = ListDocumentsUseCase(doc_repo=doc_repo)
        docs = use_case.execute(user_id=request.user.id)
        data = [
            {
                "id": str(d.id),
                "category": d.category.value if hasattr(d.category, "value") else str(d.category),
                "filename": d.filename,
                "file_size_bytes": d.file_size_bytes,
                "mime_type": d.mime_type,
                "uploaded_at": d.uploaded_at,
            }
            for d in docs
        ]
        return Response(DocumentResponseSerializer(data, many=True).data, status=status.HTTP_200_OK)

    def post(self, request):
        serializer = DocumentUploadRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        file_obj = serializer.validated_data["file"]
        category = serializer.validated_data["category"]
        if getattr(file_obj, "size", 0) > 5 * 1024 * 1024:
            return Response(
                {"error": "File size exceeds maximum limit of 5 MB."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        file_bytes = file_obj.read(5 * 1024 * 1024 + 1)

        user_repo = DjangoUserRepository()
        doc_repo = DjangoDocumentVaultRepository()
        use_case = UploadDocumentUseCase(user_repo=user_repo, doc_repo=doc_repo)

        try:
            doc_entity = use_case.execute(
                user_id=request.user.id,
                category=category,
                filename=file_obj.name,
                file_bytes=file_bytes,
            )
            cat_str = (
                doc_entity.category.value
                if hasattr(doc_entity.category, "value")
                else str(doc_entity.category)
            )
            data = {
                "id": str(doc_entity.id),
                "category": cat_str,
                "filename": doc_entity.filename,
                "file_size_bytes": doc_entity.file_size_bytes,
                "mime_type": doc_entity.mime_type,
                "uploaded_at": doc_entity.uploaded_at,
            }
            return Response(DocumentResponseSerializer(data).data, status=status.HTTP_201_CREATED)
        except UnverifiedEmailError as e:
            return Response(
                {"error": str(e), "detail": str(e), "code": "email_not_verified"},
                status=status.HTTP_403_FORBIDDEN,
            )
        except DocumentQuotaExceededError as e:
            return Response(
                {
                    "error": str(e),
                    "detail": str(e),
                    "code": getattr(e, "code", "file_count_quota_exceeded"),
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        except AuthenticationDomainError as e:
            return Response(
                {"error": str(e), "detail": str(e)},
                status=status.HTTP_400_BAD_REQUEST,
            )


class DocumentDetailView(APIView):
    """Downloads or deletes student document."""

    permission_classes = [IsAuthenticated]

    def get(self, request, document_id: UUID):
        doc_repo = DjangoDocumentVaultRepository()
        use_case = GetDocumentFileUseCase(doc_repo=doc_repo)

        try:
            filename, mime_type, file_bytes = use_case.execute(
                document_id=document_id, user_id=request.user.id
            )
            response = HttpResponse(file_bytes, content_type=mime_type)
            disposition = request.query_params.get("disposition", "attachment")
            kind = "inline" if disposition == "inline" else "attachment"
            response["Content-Disposition"] = content_disposition(kind, filename)
            response["Cache-Control"] = "private, no-store"
            return response
        except DocumentAccessDeniedError as e:
            return Response({"error": str(e)}, status=status.HTTP_404_NOT_FOUND)

    def delete(self, request, document_id: UUID):
        doc_repo = DjangoDocumentVaultRepository()
        use_case = DeleteDocumentUseCase(doc_repo=doc_repo)

        try:
            use_case.execute(document_id=document_id, user_id=request.user.id)
            return Response(status=status.HTTP_204_NO_CONTENT)
        except DocumentAccessDeniedError as e:
            return Response({"error": str(e)}, status=status.HTTP_404_NOT_FOUND)


class DocumentPreviewView(APIView):
    """Streams document inline for browser preview."""

    permission_classes = [IsAuthenticated]

    def get(self, request, document_id: UUID):
        doc_repo = DjangoDocumentVaultRepository()
        use_case = GetDocumentFileUseCase(doc_repo=doc_repo)

        try:
            filename, mime_type, file_bytes = use_case.execute(
                document_id=document_id, user_id=request.user.id
            )
            response = HttpResponse(file_bytes, content_type=mime_type)
            response["Content-Disposition"] = content_disposition("inline", filename)
            response["Cache-Control"] = "private, no-store"
            response["X-Frame-Options"] = "SAMEORIGIN"
            response["X-Content-Type-Options"] = "nosniff"
            response["Content-Security-Policy"] = "sandbox; default-src 'none'"
            return response
        except DocumentAccessDeniedError as e:
            return Response({"error": str(e)}, status=status.HTTP_404_NOT_FOUND)


class StudentDashboardView(APIView):
    """Returns student-scoped orders, document vault checklist, and admissions milestones."""

    permission_classes = [IsAuthenticated]

    def get_authenticate_header(self, request):
        return "Session"

    def get(self, request):
        from authentication.application.student_dashboard import GetStudentDashboardUseCase

        use_case = GetStudentDashboardUseCase()
        payload = use_case.execute(user=request.user)
        return Response(payload, status=status.HTTP_200_OK)
