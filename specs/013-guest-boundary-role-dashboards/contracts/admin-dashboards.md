# Admin & SPA UI Contracts: Role-Based Dashboards

**Feature**: `013-guest-boundary-role-dashboards`

## 1. Public React SPA Route & Login Boundary Contract

| Route Pattern | Guest Access | Authenticated Student Access | Notes |
|---------------|--------------|------------------------------|-------|
| `/`, `/:lang/` | Redirect → `/:lang/courses` | Redirect → `/:lang/courses` | Root never exposes protected UI to Guests. |
| `/:lang/courses`, `/:lang/products/:slug`, `/:lang/catalog` | Allowed (`catalog` → `courses`) | Allowed | Guests may add items to local cart; merged at login via `max(guest_qty, account_qty)` clamped to per-course caps. |
| `/:lang/privacy`, `/:lang/terms` | Allowed | Allowed | Public legal pages. |
| `/:lang/login`, `/:lang/register`, `/:lang/forgot-password`, `/:lang/reset-password` | Allowed | Allowed / redirect | Student-only login boundary; `returnTo` validated as same-origin relative path, falling back to `/:lang/dashboard`. Zero awareness of admin URL. |
| `/:lang/dashboard` | Redirect → `/:lang/login?returnTo=...` | Allowed | Student Tracking Dashboard; linked in authenticated header (EN & AR). |
| `/:lang/checkout`, `/:lang/orders/*`, `/:lang/profile`, `/:lang/contact`, `/:lang/partnerships` | Redirect → `/:lang/login?returnTo=...` | Allowed | Zero flash of protected UI before redirect. |

## 2. Isolated Staff Portal (`StaffOTPAdminSite`) Contract

- **Access & Login Boundary**: Served exclusively on the unlinked, IP-allowlisted backend Django Admin path (`backend/authentication/infrastructure/admin_site.py`); requires `is_staff=True` + TOTP 2FA. `StaffOTPAdminSite` sanitizes its own `next` parameter and falls back to the staff portal home. Zero staff/superuser endpoints or UI are exposed on the public React SPA.
- **Staff Advisor Index Panel** (`is_staff=True`):
  - Pending Student Admissions Dossiers (7-day new sign-ups, recently uploaded documents) + `Dossier Review Mark` admin action on `UserDossierAdmin` (records `dossier_reviewed_at` / `dossier_reviewed_by` + immutable `AuditLogEntry`)
  - Order & Refund Queue (`Pending_Payment`, `Paid`, `Refunded` counts + recent orders via `orders/application/` read-only interface)
  - Unanswered Contact Inquiries (newest 20 via `inquiries/application/` read-only interface)
  - University CRM Pipeline (`InstitutionalLead` counts by `New`, `Contacted`, `Feasibility`, `MoU_Signed` / `"MoU Signed"`, `Closed` + inline stage/notes editing via CSRF-protected POST endpoint registered in `StaffOTPAdminSite.get_urls()`, guarded by `admin_view()` + `inquiries.change_institutionallead`, emitting `AuditLogEntry`)
- **Superuser Governance & System Health Panel** (`is_superuser=True` ONLY):
  - Strictly omitted from template and context when `request.user.is_superuser` is `False`.
  - Staff Roster (TOTP enrollment + batched Redis `MGET` lockout status; short-circuited if Redis ping fails)
  - Recent 20 `AuditLogEntry` rows
  - Operational Health Indicators (≤ 500ms per probe / ≤ 1.5s total timeout budget: PostgreSQL ping, Redis ping, Celery `control.inspect(timeout=0.5).ping()`, unreconciled `Pending_Payment` orders > 24h warning)
  - Quick links to `UserDossierAdmin` and `AuditLogEntry` changelist
