"""Public application services for Contact Inquiries and Institutional University CRM.

Adheres to Constitution Principle VII (Modular Monolith): StaffOTPAdminSite calls
these functions instead of importing inquiries ORM models directly.
"""

from typing import Any

from django.db.models import Count

from authentication.application.audit_service import record_audit_log
from inquiries.infrastructure.models import Inquiry, InstitutionalLead


def get_unanswered_contact_inquiries(limit: int = 20) -> dict[str, Any]:
    """Return unanswered contact inquiries (status=Inquiry.Status.NEW), newest first (cap 20)."""
    qs = Inquiry.objects.filter(status=Inquiry.Status.NEW).order_by("-created_at")
    return {
        "unanswered_count": qs.count(),
        "recent_unanswered": list(
            qs[:limit].values("id", "branch_id", "name", "email", "service_interest", "created_at")
        ),
    }


def get_institutional_crm_summary(recent_limit: int = 15) -> dict[str, Any]:
    """Return InstitutionalLead pipeline counts by stage and recent leads for inline CRM."""
    counts_qs = InstitutionalLead.objects.values("status").annotate(count=Count("id"))
    raw_counts = {row["status"]: row["count"] for row in counts_qs}
    counts_by_status = {
        choice.value: raw_counts.get(choice.value, 0) for choice in InstitutionalLead.Status
    }
    recent_leads = list(
        InstitutionalLead.objects.order_by("-created_at")[:recent_limit].values(
            "id", "institution", "role", "status", "advisor_notes", "created_at"
        )
    )
    return {
        "counts_by_status": counts_by_status,
        "status_choices": list(InstitutionalLead.Status.choices),
        "recent_leads": recent_leads,
    }


def update_institutional_lead_crm(
    *,
    lead_id: Any,
    new_status: str,
    advisor_notes: str,
    actor: Any,
    ip_address: str,
) -> InstitutionalLead:
    """Update InstitutionalLead status/notes and record an immutable AuditLogEntry."""
    valid_statuses = {choice.value for choice in InstitutionalLead.Status}
    if new_status not in valid_statuses:
        raise ValueError(f"Invalid status '{new_status}'.")

    lead = InstitutionalLead.objects.get(pk=lead_id)
    prev_status = lead.status
    prev_notes = lead.advisor_notes

    lead.status = new_status
    lead.advisor_notes = advisor_notes
    lead.save(update_fields=["status", "advisor_notes"])

    record_audit_log(
        actor=actor,
        ip_address=ip_address,
        content_type="inquiries.InstitutionalLead",
        object_id=str(lead.pk),
        object_repr=str(lead),
        action_flag="UPDATE",
        change_message={
            "event": "INSTITUTIONAL_LEAD_UPDATED",
            "status": {"before": prev_status, "after": new_status},
            "advisor_notes_changed": prev_notes != advisor_notes,
        },
    )
    return lead
