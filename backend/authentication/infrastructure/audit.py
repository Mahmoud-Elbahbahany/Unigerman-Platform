"""Audit logging infrastructure service adhering to FR-017 & Constitution Principle VII.

Records create, update, delete, and refund actions performed in Django Admin.
Guarantees immutability and excludes read-only inspection operations.
"""

import contextvars
import logging
from typing import Any

from django.db import transaction
from django.db.models.signals import post_delete, post_save
from django.utils import timezone

from authentication.models import AuditLogEntry

logger = logging.getLogger("unigerman.security")

_current_request_var: contextvars.ContextVar[Any] = contextvars.ContextVar(
    "unigerman_current_request", default=None
)


def set_current_request(request):
    """Store the current HTTP request in context-local storage."""
    _current_request_var.set(request)


def get_current_request():
    """Retrieve the current HTTP request from context-local storage."""
    return _current_request_var.get()


def clear_current_request():
    """Clear the stored HTTP request from context-local storage."""
    _current_request_var.set(None)


def get_client_ip_from_request(request) -> str:
    """Extract verified client IP from trusted reverse proxy header."""
    if not request:
        return "127.0.0.1"
    x_real_ip = request.META.get("HTTP_X_REAL_IP")
    if x_real_ip:
        return x_real_ip.strip()
    x_forwarded_for = request.META.get("HTTP_X_FORWARDED_FOR")
    if x_forwarded_for:
        return x_forwarded_for.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR", "127.0.0.1").strip()


def log_admin_mutation(
    user: Any | None,
    ip_address: str,
    action_flag: str,
    content_type: str,
    object_id: str,
    object_repr: str,
    change_message: dict | None = None,
) -> AuditLogEntry:
    """Create an immutable administrative audit trail record in PostgreSQL.

    Citing specs/006-staff-admin-2fa/data-model.md §2.3.
    """
    user_email = (
        getattr(user, "email", "system@unigerman.internal") if user else "system@unigerman.internal"
    )
    user_fk = user if (user and getattr(user, "is_authenticated", False)) else None

    # Clean IP address
    clean_ip = (ip_address or "127.0.0.1").split(",")[0].strip()

    with transaction.atomic():
        entry = AuditLogEntry.objects.create(
            user=user_fk,
            user_email=user_email,
            ip_address=clean_ip,
            action_time=timezone.now(),
            content_type=content_type,
            object_id=str(object_id),
            object_repr=str(object_repr)[:255],
            action_flag=action_flag,
            change_message=change_message or {},
        )
        logger.info(
            "AuditLogEntry created: [%s] %s on %s:%s by %s from %s",
            action_flag,
            object_repr,
            content_type,
            object_id,
            user_email,
            clean_ip,
        )
        return entry


# Models tracked for automatic administrative mutation audit logging
AUDIT_TRACKED_MODELS = {
    "authentication.user",
    "catalog.product",
    "orders.order",
    "common.documentvaultrecord",
}


def handle_model_post_save(sender, instance, created, **kwargs):
    """Signal receiver recording CREATE and UPDATE actions from staff sessions."""
    model_label = sender._meta.label_lower
    if model_label not in AUDIT_TRACKED_MODELS:
        return

    # Check if this mutation occurred inside a staff request
    request = get_current_request()
    user = getattr(request, "user", None) if request else None

    # Only log mutations performed by authenticated staff or superusers
    if not user or not user.is_authenticated or not (user.is_staff or user.is_superuser):
        return

    action_flag = "CREATE" if created else "UPDATE"
    client_ip = get_client_ip_from_request(request)

    log_admin_mutation(
        user=user,
        ip_address=client_ip,
        action_flag=action_flag,
        content_type=sender._meta.label,
        object_id=str(instance.pk),
        object_repr=str(instance)[:255],
        change_message={"action": f"Model {action_flag.lower()} via admin interface"},
    )


def handle_model_post_delete(sender, instance, **kwargs):
    """Signal receiver recording DELETE actions from staff sessions."""
    model_label = sender._meta.label_lower
    if model_label not in AUDIT_TRACKED_MODELS:
        return

    request = get_current_request()
    user = getattr(request, "user", None) if request else None

    if not user or not user.is_authenticated or not (user.is_staff or user.is_superuser):
        return

    client_ip = get_client_ip_from_request(request)

    log_admin_mutation(
        user=user,
        ip_address=client_ip,
        action_flag="DELETE",
        content_type=sender._meta.label,
        object_id=str(instance.pk),
        object_repr=str(instance)[:255],
        change_message={"action": "Model deleted via admin interface"},
    )


def register_audit_signals():
    """Register post_save and post_delete handlers on tracked models."""
    post_save.connect(handle_model_post_save, dispatch_uid="audit_post_save_handler")
    post_delete.connect(handle_model_post_delete, dispatch_uid="audit_post_delete_handler")
