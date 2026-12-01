"""Application use case for submitting institutional partnership leads (CRIT-07)."""

from __future__ import annotations

from inquiries.domain.entities import InstitutionalLeadEntity


class LeadRejected(Exception):
    def __init__(self, fields: dict[str, list[str]]):
        self.fields = fields
        super().__init__("Invalid institutional lead payload.")


class SubmitInstitutionalLeadUseCase:
    """Validates and persists an institutional partnership lead."""

    def execute(
        self,
        *,
        institution: str,
        role: str,
        audience: str,
        intent: str,
        kind: str = "institutional-partnership",
        locale: str = "en",
        client_ip: str | None = None,
    ) -> InstitutionalLeadEntity:
        inst = institution.strip()
        role_clean = role.strip()
        aud = audience.strip()
        intent_clean = intent.strip()
        kind_clean = kind.strip() or "institutional-partnership"
        loc = locale.strip() if locale.strip() in ("en", "ar") else "en"

        errors: dict[str, list[str]] = {}
        if not inst:
            errors["institution"] = ["Institution is required."]
        if not role_clean:
            errors["role"] = ["Role is required."]
        if not aud:
            errors["audience"] = ["Audience is required."]
        if not intent_clean:
            errors["intent"] = ["Intent is required."]
        if errors:
            raise LeadRejected(errors)

        from inquiries.infrastructure.models import InstitutionalLead

        record = InstitutionalLead.objects.create(
            kind=kind_clean[:64],
            institution=inst[:255],
            role=role_clean[:150],
            audience=aud[:150],
            intent=intent_clean[:2000],
            locale=loc,
            client_ip=client_ip if client_ip and client_ip != "0.0.0.0" else None,
        )
        return InstitutionalLeadEntity(
            id=record.id,
            kind=record.kind,
            institution=record.institution,
            role=record.role,
            audience=record.audience,
            intent=record.intent,
            locale=record.locale,
            client_ip=record.client_ip,
            created_at=record.created_at,
        )
