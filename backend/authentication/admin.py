"""Django admin discovery alias delegating to authentication infrastructure implementation."""

from authentication.infrastructure.admin import AuditLogEntryAdmin, UserDossierAdmin

__all__ = ["UserDossierAdmin", "AuditLogEntryAdmin"]
