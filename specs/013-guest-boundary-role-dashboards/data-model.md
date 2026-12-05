# Data Model: Strict Guest Browse-Only Boundary & Role-Based Dashboards

**Feature**: `013-guest-boundary-role-dashboards`  
**Date**: 2026-12-05

## 1. Persistent Model Changes

### `InstitutionalLead` (Existing model in `backend/inquiries/infrastructure/models.py`, `db_table = "institutional_leads"`)

| Field | Type | Constraints / Default | Notes |
|-------|------|-----------------------|-------|
| `status` | `CharField(max_length=20)` | Choices: `New`, `Contacted`, `Feasibility`, `MoU_Signed` (display label: `"MoU Signed"`), `Closed`; Default: `New`; `db_index=True` | Status-tracked pipeline allowing transitions across all 5 stages (including reopening `Closed` leads). |
| `advisor_notes` | `TextField` | `blank=True`, `default=""` | Internal staff advisor notes; never exposed to public SPA. |

**Audit Requirement**: Every status or advisor_notes update (whether via `InstitutionalLeadAdmin.save_model()` or the inline POST view on `StaffOTPAdminSite.index()`) MUST create an immutable `AuditLogEntry` via `record_audit_log()` recording `user`/`user_email`, `action_flag` (`"UPDATE"`/`"CREATE"`), `content_type` (`"inquiries.InstitutionalLead"`), `object_id`, `change_message["event"] = "INSTITUTIONAL_LEAD_UPDATED"`, and `Africa/Cairo` timestamp.

### `User` (Existing model in `backend/authentication/infrastructure/models.py`, managed via `UserDossierAdmin`)

| Field | Type | Constraints / Default | Notes |
|-------|------|-----------------------|-------|
| `dossier_reviewed_at` | `DateTimeField` | `null=True`, `blank=True` | Populated only when a Staff Advisor executes the `Dossier Review Mark` admin action. |
| `dossier_reviewed_by` | `ForeignKey(User)` | `null=True`, `blank=True`, `on_delete=SET_NULL`, `related_name="reviewed_dossiers"` | Staff Advisor who recorded the review mark. |

**Audit Requirement**: Recording `Dossier Review Mark` MUST emit an immutable `AuditLogEntry` (`DOSSIER_REVIEWED`) capturing actor, student target, and `Africa/Cairo` timestamp.

### `Order` (Existing model in `backend/orders/infrastructure/models.py`)
- No new columns required.
- Guest checkout creation and 24-hour guest token lookup (`backend/orders/infrastructure/tokens.py`) are removed; all new orders require an authenticated `user` (`student`).

## 2. Read-Only Domain / DTO Projections (No New DB Tables)

### `StudentDashboardSummary` (DTO returned by `GET /api/v1/student/dashboard/`)

Each top-level section is wrapped in a `{ data, error }` envelope so a failure in one section does not blank the others:

- `orders`: `{ data: OrderSummary[] | null, error: string | null }` (capped to latest 20 orders):
  - `id` (string)
  - `reference` (string)
  - `status` (`Draft` | `Pending_Payment` | `Paid` | `Failed` | `Expired` | `Cancelled` | `Refunded`)
  - `total_egp` (decimal string, e.g. `"4500.00"` — no JS floats per Constitution Principle I)
  - `created_at` (ISO-8601 timestamp)
  - `invoice_url` (string | null — populated when `status == "Paid"`; endpoint enforces `request.user` ownership)
  - `can_retry_payment` (boolean — `True` when `status == "Pending_Payment"`)
- `document_vault`: `{ data: DocumentVaultSummary | null, error: string | null }`:
  - `completed_count` (int — count of required categories uploaded; excludes `other`)
  - `total_required` (int — `4`)
  - `completeness_percent` (int, 0–100 — derived solely from the 4 required categories)
  - `items`: List of `{ document_type ("passport" | "high_school_transcript" | "language_certificate" | "university_admission" | "other"), label_key (string), status ("uploaded" | "missing"), uploaded_at (ISO-8601 | null), preview_url (string | null — endpoint enforces request.user ownership) }`
- `milestones`: `{ data: MilestoneItem[] | null, error: string | null }`:
  1. `account_verified`: `completed` | `current`
  2. `paid_order`: `completed` | `current` | `pending`
  3. `vault_complete`: `completed` | `current` | `pending`
  4. `advisor_review`: `completed` (if `dossier_reviewed_at` is set) | `current` | `pending` — completed **only** via explicit Staff Advisor `Dossier Review Mark`
  - Each item includes `{ key, status, advisory_key }`.

### `StaffOperationsSummary` (Admin index context for `is_staff=True`)
- `pending_dossiers`: `{ new_signups_7d: int, recent_uploads_7d: int, recent_students: [...] }`
- `order_queue`: `{ pending_payment_count: int, paid_count: int, refunded_count: int, recent_orders: [...] }` (via `orders/application/` read-only interface)
- `contact_inquiries`: `{ unanswered_count: int, recent_unanswered: [...] }` — filtered by `status=Inquiry.Status.NEW` (`"new"`), ordered `.order_by("-created_at")[:20]` (via `inquiries/application/` read-only interface)
- `partnership_pipeline`: `{ counts_by_status: { New, Contacted, Feasibility, MoU_Signed, Closed }, status_choices: [...], recent_leads: [...] }` (via `inquiries/application/` read-only interface, editable inline via CSRF-protected POST view)
- `admin_links`: `{ dossiers_url, orders_url, inquiries_url }`

### `SuperuserGovernanceSummary` (Admin index context for `is_superuser=True` ONLY)
- `staff_roster`: List of `{ id, email, is_superuser, totp_enrolled: bool, is_locked_out: bool, last_login }` (lockout keys fetched in one Redis `MGET` batch; short-circuited if Redis ping fails)
- `recent_audit_logs`: Latest 20 immutable `AuditLogEntry` rows
- `system_health` (≤ 500ms per probe, ≤ 1.5s total timeout budget):
  - `postgres`: `{ status: "healthy" | "degraded", detail: string }`
  - `redis`: `{ status: "healthy" | "degraded", detail: string }`
  - `celery_worker`: `{ status: "healthy" | "degraded", detail: string }` (via `control.inspect(timeout=0.5).ping()`)
  - `order_reconciliation`: `{ status: "healthy" | "warning" | "degraded", stale_pending_count: int, detail: string }` (Warning if `Pending_Payment` orders > 24h old > 0; `"degraded"` with `-1` on probe failure)
- `quick_links`: Links to `UserDossierAdmin` and `AuditLogEntry` changelist.
