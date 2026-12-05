"""Student Tracking Dashboard aggregation use case (FR-006, FR-007, FR-008).

Returns per-section `{ data, error }` envelopes so partial failures in one widget
never blank the rest of the dashboard (Constitution Principle VI).
"""

import logging
from typing import Any

from authentication.infrastructure.repositories import DjangoDocumentVaultRepository
from orders.application.dashboard_queries import get_student_orders_summary

logger = logging.getLogger(__name__)

REQUIRED_DOCUMENT_TYPES = (
    ("passport", "dashboard.vault.passport"),
    ("high_school_transcript", "dashboard.vault.high_school_transcript"),
    ("language_certificate", "dashboard.vault.language_certificate"),
    ("university_admission", "dashboard.vault.university_admission"),
)


class GetStudentDashboardUseCase:
    """Aggregates orders, document vault completeness, and admissions milestones."""

    def __init__(self, doc_repo: DjangoDocumentVaultRepository | None = None):
        self.doc_repo = doc_repo or DjangoDocumentVaultRepository()

    def execute(self, user: Any) -> dict[str, Any]:
        # 1. Orders section (capped to latest 20 via orders public interface)
        orders_data: list[dict[str, Any]] | None = None
        orders_error: str | None = None
        try:
            orders_data = get_student_orders_summary(user_id=user.id, limit=20)
        except Exception as exc:
            logger.exception("Failed to load student orders for dashboard: %s", exc)
            orders_error = "Unable to load orders at this time."

        # 2. Document Vault section (4 required categories + optional 'other' excluded from %)
        vault_data: dict[str, Any] | None = None
        vault_error: str | None = None
        try:
            docs = self.doc_repo.list_user_documents(user.id)
            by_type: dict[str, Any] = {}
            other_docs: list[Any] = []
            for doc in docs:
                doc_type = getattr(doc, "document_type", "other") or "other"
                normalized = str(doc_type).lower()
                if normalized in {k for k, _ in REQUIRED_DOCUMENT_TYPES}:
                    by_type.setdefault(normalized, doc)
                else:
                    other_docs.append(doc)

            items: list[dict[str, Any]] = []
            completed_count = 0
            for doc_key, label_key in REQUIRED_DOCUMENT_TYPES:
                doc = by_type.get(doc_key)
                if doc is not None:
                    completed_count += 1
                    items.append(
                        {
                            "document_type": doc_key,
                            "label_key": label_key,
                            "status": "uploaded",
                            "uploaded_at": doc.uploaded_at.isoformat()
                            if getattr(doc, "uploaded_at", None)
                            else None,
                            "preview_url": f"/api/v1/documents/{doc.id}/preview/",
                        }
                    )
                else:
                    items.append(
                        {
                            "document_type": doc_key,
                            "label_key": label_key,
                            "status": "missing",
                            "uploaded_at": None,
                            "preview_url": None,
                        }
                    )

            for doc in other_docs:
                items.append(
                    {
                        "document_type": "other",
                        "label_key": "dashboard.vault.other",
                        "status": "uploaded",
                        "uploaded_at": doc.uploaded_at.isoformat()
                        if getattr(doc, "uploaded_at", None)
                        else None,
                        "preview_url": f"/api/v1/documents/{doc.id}/preview/",
                    }
                )

            total_required = len(REQUIRED_DOCUMENT_TYPES)
            completeness_percent = int(round((completed_count / total_required) * 100))
            vault_data = {
                "completed_count": completed_count,
                "total_required": total_required,
                "completeness_percent": completeness_percent,
                "items": items,
            }
        except Exception as exc:
            logger.exception("Failed to load student document vault for dashboard: %s", exc)
            vault_error = "Unable to load document vault at this time."

        # 3. Admissions Milestones (advisor_review completed ONLY via User.dossier_reviewed_at)
        milestones_data: list[dict[str, Any]] | None = None
        milestones_error: str | None = None
        try:
            account_verified = bool(getattr(user, "is_email_verified", False))
            has_paid_order = bool(
                orders_data and any(o.get("status") == "Paid" for o in orders_data)
            )
            vault_complete = bool(vault_data and vault_data.get("completeness_percent", 0) >= 100)
            advisor_reviewed = getattr(user, "dossier_reviewed_at", None) is not None

            milestones_data = [
                {
                    "key": "account_verified",
                    "status": "completed" if account_verified else "current",
                    "advisory_key": (
                        "dashboard.milestones.account_verified.done"
                        if account_verified
                        else "dashboard.milestones.account_verified.next"
                    ),
                },
                {
                    "key": "paid_order",
                    "status": (
                        "completed"
                        if has_paid_order
                        else ("current" if account_verified else "pending")
                    ),
                    "advisory_key": (
                        "dashboard.milestones.paid_order.done"
                        if has_paid_order
                        else "dashboard.milestones.paid_order.next"
                    ),
                },
                {
                    "key": "vault_complete",
                    "status": (
                        "completed"
                        if vault_complete
                        else ("current" if has_paid_order else "pending")
                    ),
                    "advisory_key": (
                        "dashboard.milestones.vault_complete.done"
                        if vault_complete
                        else "dashboard.milestones.vault_complete.next"
                    ),
                },
                {
                    "key": "advisor_review",
                    "status": (
                        "completed"
                        if advisor_reviewed
                        else ("current" if (has_paid_order and vault_complete) else "pending")
                    ),
                    "advisory_key": (
                        "dashboard.milestones.advisor_review.done"
                        if advisor_reviewed
                        else "dashboard.milestones.advisor_review.next"
                    ),
                },
            ]
        except Exception as exc:
            logger.exception("Failed to compute student milestones: %s", exc)
            milestones_error = "Unable to load admissions milestones at this time."

        return {
            "orders": {"data": orders_data, "error": orders_error},
            "document_vault": {"data": vault_data, "error": vault_error},
            "milestones": {"data": milestones_data, "error": milestones_error},
        }
