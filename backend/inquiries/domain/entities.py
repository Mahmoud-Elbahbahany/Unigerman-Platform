"""Pure domain entities for the inquiries bounded context (Clean Architecture)."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from uuid import UUID


@dataclass(frozen=True)
class InstitutionalLeadEntity:
    """Domain entity representing an institutional partnership inquiry."""

    id: UUID | None
    kind: str
    institution: str
    role: str
    audience: str
    intent: str
    locale: str
    client_ip: str | None = None
    created_at: datetime | None = None
