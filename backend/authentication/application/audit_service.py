"""Public application interface for immutable security/operations audit logging.

Adheres to Constitution Principle VII (Modular Monolith): external modules call
`record_audit_log` instead of importing `AuditLogEntry` directly.
"""

from typing import Any

from authentication.infrastructure.models import AuditLogEntry


def record_audit_log(
    *,
    actor: Any,
    ip_address: str,
    content_type: str,
    object_id: str,
    object_repr: str,
    action_flag: str,
    change_message: dict[str, Any],
) -> AuditLogEntry:
    """Persist an immutable AuditLogEntry row."""
    return AuditLogEntry.objects.create(
        user=actor if getattr(actor, "is_authenticated", False) else None,
        user_email=getattr(actor, "email", "system@unigerman.local"),
        ip_address=ip_address or "127.0.0.1",
        content_type=content_type,
        object_id=str(object_id),
        object_repr=str(object_repr)[:255],
        action_flag=action_flag,
        change_message=change_message,
    )
