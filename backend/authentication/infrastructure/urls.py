"""URL routes for Authentication, Profile, and Document Vault API."""

from django.urls import path

from authentication.infrastructure.views import (
    ChangePasswordView,
    ConfirmEmailChangeView,
    CsrfCookieView,
    CurrentUserView,
    DeleteAccountView,
    DocumentDetailView,
    DocumentListCreateView,
    DocumentPreviewView,
    ForgotPasswordView,
    LoginView,
    LogoutView,
    ProfileView,
    RegisterView,
    RequestEmailChangeView,
    ResendVerificationEmailView,
    ResetPasswordView,
    VerifyEmailView,
)

urlpatterns = [
    # CSRF & Auth Lifecycle
    path("auth/csrf/", CsrfCookieView.as_view(), name="auth-csrf"),
    path("auth/register/", RegisterView.as_view(), name="auth-register"),
    path("auth/login/", LoginView.as_view(), name="auth-login"),
    path("auth/logout/", LogoutView.as_view(), name="auth-logout"),
    path("auth/me/", CurrentUserView.as_view(), name="auth-me"),
    path("auth/verify-email/", VerifyEmailView.as_view(), name="auth-verify-email"),
    path(
        "auth/resend-verification/",
        ResendVerificationEmailView.as_view(),
        name="auth-resend-verification",
    ),
    path("auth/forgot-password/", ForgotPasswordView.as_view(), name="auth-forgot-password"),
    path("auth/reset-password/", ResetPasswordView.as_view(), name="auth-reset-password"),
    # Profile Lifecycle
    path("profile/", ProfileView.as_view(), name="profile"),
    path("profile/change-password/", ChangePasswordView.as_view(), name="profile-change-password"),
    # Canonical contract endpoints (contracts/auth-api.json & T034)
    path("profile/change-email/", RequestEmailChangeView.as_view(), name="profile-change-email"),
    path("profile/confirm-email/", ConfirmEmailChangeView.as_view(), name="profile-confirm-email"),
    path("profile/delete/", DeleteAccountView.as_view(), name="profile-delete"),
    # Descriptive route aliases for backward compatibility
    path(
        "profile/request-email-change/",
        RequestEmailChangeView.as_view(),
        name="profile-request-email-change",
    ),
    path(
        "profile/confirm-email-change/",
        ConfirmEmailChangeView.as_view(),
        name="profile-confirm-email-change",
    ),
    path("profile/delete-account/", DeleteAccountView.as_view(), name="profile-delete-account"),
    # Document Vault
    path("documents/", DocumentListCreateView.as_view(), name="document-list-create"),
    path("documents/<uuid:document_id>/", DocumentDetailView.as_view(), name="document-detail"),
    path(
        "documents/<uuid:document_id>/preview/",
        DocumentPreviewView.as_view(),
        name="document-preview",
    ),
]
