"""Celery task autodiscovery entry point for the authentication app."""

from authentication.infrastructure.tasks import (
    cleanup_expired_sessions_task,
    send_email_change_confirmation_task,
    send_password_reset_email_task,
    send_verification_email_task,
)

__all__ = [
    "cleanup_expired_sessions_task",
    "send_email_change_confirmation_task",
    "send_password_reset_email_task",
    "send_verification_email_task",
]
