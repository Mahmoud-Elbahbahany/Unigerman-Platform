import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from authentication.infrastructure.models import User


@pytest.mark.django_db
def test_student_dashboard_requires_authentication():
    client = APIClient()
    resp = client.get("/api/v1/student/dashboard/")
    assert resp.status_code == 401


@pytest.mark.django_db
def test_student_dashboard_returns_envelopes_and_dossier_review_mark():
    student = User.objects.create_user(
        email="student.dash@example.com",
        password="ValidPassword123!",
        is_email_verified=True,
    )
    client = APIClient()
    client.force_authenticate(user=student)

    resp = client.get("/api/v1/student/dashboard/")
    assert resp.status_code == 200
    body = resp.json()

    assert set(body.keys()) == {"orders", "document_vault", "milestones"}
    assert body["orders"]["error"] is None
    assert body["orders"]["data"] == []
    assert body["document_vault"]["error"] is None
    assert body["document_vault"]["data"]["total_required"] == 4
    assert body["document_vault"]["data"]["completeness_percent"] == 0

    milestones = {m["key"]: m["status"] for m in body["milestones"]["data"]}
    assert milestones["account_verified"] == "completed"
    assert milestones["advisor_review"] == "pending"

    # Mark dossier reviewed -> advisor_review becomes completed
    student.dossier_reviewed_at = timezone.now()
    student.save(update_fields=["dossier_reviewed_at"])

    resp2 = client.get("/api/v1/student/dashboard/")
    milestones2 = {m["key"]: m["status"] for m in resp2.json()["milestones"]["data"]}
    assert milestones2["advisor_review"] == "completed"
