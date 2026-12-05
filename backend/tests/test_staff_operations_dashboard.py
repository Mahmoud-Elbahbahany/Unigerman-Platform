import pytest

from authentication.infrastructure.models import AuditLogEntry, User
from inquiries.application.crm_service import (
    get_institutional_crm_summary,
    get_unanswered_contact_inquiries,
    update_institutional_lead_crm,
)
from inquiries.infrastructure.models import Inquiry, InstitutionalLead


@pytest.mark.django_db
def test_unanswered_contact_inquiries_filters_new_and_caps_at_20():
    for i in range(25):
        Inquiry.objects.create(
            branch_id=Inquiry.Branch.NEW_CAIRO,
            name=f"Student {i}",
            email=f"s{i}@example.com",
            phone="01012345678",
            service_interest="german-a1",
            message="Hello",
            status=Inquiry.Status.NEW,
        )
    Inquiry.objects.create(
        branch_id=Inquiry.Branch.MAADI,
        name="Closed Student",
        email="closed@example.com",
        phone="01012345678",
        service_interest="german-a1",
        message="Done",
        status=Inquiry.Status.CLOSED,
    )

    summary = get_unanswered_contact_inquiries(limit=20)
    assert summary["unanswered_count"] == 25
    assert len(summary["recent_unanswered"]) == 20


@pytest.mark.django_db
def test_institutional_lead_crm_flexible_transitions_and_audit_log():
    staff = User.objects.create_user(
        email="advisor@unigerman.edu",
        password="ValidPassword123!",
        is_staff=True,
    )
    lead = InstitutionalLead.objects.create(
        institution="Cairo Tech University",
        role="Dean",
        audience="Engineering",
        intent="German track partnership",
    )

    # Move New -> Closed -> Feasibility (flexible transition including reopen)
    update_institutional_lead_crm(
        lead_id=lead.id,
        new_status=InstitutionalLead.Status.CLOSED,
        advisor_notes="Paused for Q1",
        actor=staff,
        ip_address="127.0.0.1",
    )
    updated = update_institutional_lead_crm(
        lead_id=lead.id,
        new_status=InstitutionalLead.Status.FEASIBILITY,
        advisor_notes="Reopened after rector call",
        actor=staff,
        ip_address="127.0.0.1",
    )

    assert updated.status == InstitutionalLead.Status.FEASIBILITY
    assert updated.advisor_notes == "Reopened after rector call"

    logs = AuditLogEntry.objects.filter(
        content_type="inquiries.InstitutionalLead", object_id=str(lead.id)
    )
    assert logs.count() == 2

    crm = get_institutional_crm_summary()
    assert crm["counts_by_status"]["Feasibility"] == 1
