"""Asynchronous Celery tasks for transactional email dispatch.

Adheres to:
- Constitution Principle IV: Asynchronous execution via Celery worker
- specs/005-auth-document-vault/spec.md
"""

import logging

from celery import shared_task
from django.conf import settings
from django.core.mail import send_mail

logger = logging.getLogger("authentication.tasks")


@shared_task(bind=True, max_retries=3, default_retry_delay=60)
def send_verification_email_task(self, recipient_email: str, raw_token: str):
    """Dispatch email verification link (24-hour lifetime)."""
    frontend_url = getattr(settings, "FRONTEND_URL", "http://localhost:5173").rstrip("/")
    verification_url = f"{frontend_url}/verify-email?token={raw_token}"
    subject = "Verify your UniGerman student account"
    message = (
        f"Welcome to UniGerman!\n\n"
        f"Please click the link below to verify your email address:\n"
        f"{verification_url}\n\n"
        f"This verification link will expire in 24 hours.\n"
        f"If you did not create an account on UniGerman, you can safely ignore this email."
    )
    from_email = getattr(settings, "DEFAULT_FROM_EMAIL", "UniGerman <noreply@unigerman.com>")

    try:
        send_mail(
            subject=subject,
            message=message,
            from_email=from_email,
            recipient_list=[recipient_email],
            fail_silently=False,
        )
        logger.info("Verification email sent to %s", recipient_email)
    except Exception as exc:
        logger.error("Failed to send verification email to %s: %s", recipient_email, exc)
        raise self.retry(exc=exc) from exc


@shared_task(bind=True, max_retries=3, default_retry_delay=60)
def send_password_reset_email_task(self, recipient_email: str, raw_token: str):
    """Dispatch password reset link (30-minute lifetime per Constitution Principle III)."""
    frontend_url = getattr(settings, "FRONTEND_URL", "http://localhost:5173").rstrip("/")
    reset_url = f"{frontend_url}/reset-password?token={raw_token}"
    subject = "UniGerman Password Reset Request"
    message = (
        f"Hello,\n\n"
        f"We received a request to reset your UniGerman account password.\n"
        f"Click the link below to set a new password:\n"
        f"{reset_url}\n\n"
        f"For your security, this link expires in 30 minutes.\n"
        f"If you did not request a password reset, please secure your account immediately."
    )
    from_email = getattr(settings, "DEFAULT_FROM_EMAIL", "UniGerman <noreply@unigerman.com>")

    try:
        send_mail(
            subject=subject,
            message=message,
            from_email=from_email,
            recipient_list=[recipient_email],
            fail_silently=False,
        )
        logger.info("Password reset email sent to %s", recipient_email)
    except Exception as exc:
        logger.error("Failed to send password reset email to %s: %s", recipient_email, exc)
        raise self.retry(exc=exc) from exc


@shared_task(bind=True, max_retries=3, default_retry_delay=60)
def send_email_change_confirmation_task(self, new_email: str, raw_token: str):
    """Dispatch email address update confirmation link (24-hour lifetime)."""
    frontend_url = getattr(settings, "FRONTEND_URL", "http://localhost:5173").rstrip("/")
    confirm_url = f"{frontend_url}/confirm-email-change?token={raw_token}"
    subject = "Confirm your new UniGerman account email address"
    message = (
        f"Hello,\n\n"
        f"You requested to change your UniGerman account email address to {new_email}.\n"
        f"Please click the link below to confirm this change:\n"
        f"{confirm_url}\n\n"
        f"This confirmation link expires in 24 hours.\n"
        f"If you did not request this change, please ignore this email."
    )
    from_email = getattr(settings, "DEFAULT_FROM_EMAIL", "UniGerman <noreply@unigerman.com>")

    try:
        send_mail(
            subject=subject,
            message=message,
            from_email=from_email,
            recipient_list=[new_email],
            fail_silently=False,
        )
        logger.info("Email change confirmation sent to %s", new_email)
    except Exception as exc:
        logger.error("Failed to send email change confirmation to %s: %s", new_email, exc)
        raise self.retry(exc=exc) from exc


@shared_task
def cleanup_expired_sessions_task():
    """Purges expired database sessions from django_session.

    Citing:
    - egm/005-auth-document-vault/consolidated_review_report.md ACT-16
    - Constitution Principle I & III: database session pruning
    """
    from django.core.management import call_command

    try:
        call_command("clearsessions")
        logger.info("Expired database sessions successfully pruned.")
        return "clearsessions complete"
    except Exception as exc:
        logger.error("Failed to prune expired database sessions: %s", exc)
        raise
