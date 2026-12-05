# Research & Architectural Decisions: Strict Guest Browse-Only Boundary & Role-Based Dashboards

**Feature**: `013-guest-boundary-role-dashboards`  
**Date**: 2026-12-05

## 1. Strict Guest Browse-Only Boundary & Constitution Alignment

- **Decision**: Enforce `IsAuthenticated` across `/api/v1/checkout/`, `/api/v1/orders/*`, `/api/v1/contact/`, and `/api/v1/leads/` (explicitly exempting `/api/v1/webhooks/paymob/` which remains HMAC-verified); remove `backend/orders/infrastructure/tokens.py` guest-token bypasses; restrict unauthenticated SPA access to catalog (`/:lang/courses`, `/:lang/courses/:slug`, `/:lang/products`, `/:lang/products/:slug`, `/:lang/catalog`), public legal pages (`/:lang/privacy`, `/:lang/privacy-policy`, `/:lang/terms`, `/:lang/refund-policy`), auth/email-verification screens (`/:lang/login`, `/:lang/register`, `/:lang/forgot-password`, `/:lang/reset-password`, `/:lang/verify-email`, `/:lang/confirm-email-change`), and `/:lang/not-found`. Root (`/`, `/:lang/`) redirects Guests to `/:lang/courses`.
- **Rationale**: Eliminates anonymous checkout/order tracking attack surfaces and unauthenticated spam vectors while preserving catalog discovery, legal compliance, and cart preservation across login. Constitution Principle III is ratified at v2.3.0 to match.
- **Alternatives Considered**: Keeping tab-scoped guest order tokens (rejected; violates FR-004, FR-005, and SC-001).

## 2. Two-Server Login Boundary Separation & Open-Redirect Safe `returnTo`

- **Decision**: Strictly separate the two login boundaries:
  1. **Public SPA (`/:lang/login`)**: Student-only. `GuestBoundaryGuard` in `frontend/src/routes/index.tsx` renders a neutral loading skeleton during session hydration (zero protected UI flash) and redirects unauthenticated users to `/:lang/login?returnTo=<encoded_path>`. `sanitizeReturnTo(raw, lang)` in `frontend/src/utils/returnTo.ts` accepts only same-origin relative paths starting with a single `/` (rejecting `//`, `http:`, `https:`, `javascript:`, backslashes, and control characters) and falls back to `/${lang}/dashboard`. The SPA has zero awareness of the unlinked admin URL; if a staff account authenticates on the public SPA, it lands on `/${lang}/dashboard` (or its validated student `returnTo`) without any admin link.
  2. **Isolated Staff Portal (`StaffOTPAdminSite`)**: Staff and Superuser login occurs exclusively on the unlinked, IP-allowlisted backend admin path (`backend/authentication/infrastructure/admin_site.py`), which validates its own `next` parameter to same-origin admin paths and falls back to the staff portal home.
- **Rationale**: Preserves Constitution Principle III staff isolation while fulfilling FR-003 and SC-002 open-redirect protection.

## 3. Guest Cart → Account Cart Merge at Sign-In

- **Decision**: Guests accumulate items in local browser cart storage (`unigerman_cart`) while browsing the catalog. Upon successful sign-in, `syncGuestCart` in `frontend/src/pages/auth/LoginPage.tsx` merges the guest cart with the per-email `localStorage` account cart (`unigerman_account_cart:<email>`) using deterministic `max(guest_qty, account_qty)` per shared course, clamped to each course's configured quantity cap, filtering deleted/unavailable courses against `/api/v1/products/`. If the merge throws, the guest cart is retained locally and a retry banner is displayed.
- **Rationale**: Fulfills FR-002 and SC-007 deterministically without silent data loss on transient network failures.

## 4. Student Tracking Dashboard (`GET /api/v1/student/dashboard/`) & Partial-Failure Isolation

- **Decision**: Implement `GET /api/v1/student/dashboard/` in `backend/authentication/infrastructure/views.py` calling `GetStudentDashboardUseCase` (which reads orders via `backend/orders/application/` public interface per Principle VII). To support widget-level partial-failure isolation and retry (FR-008, Principle VI), each top-level section (`orders`, `document_vault`, `milestones`) is wrapped in a `{ data, error }` envelope; if one section fails, the remaining sections still render and the failed widget's retry button triggers TanStack Query `refetch()`.
  - `orders` is capped to the latest 20 items (Principle II.6), with `total_egp` serialized as decimal strings (Principle I) and `request.user` ownership enforced on `invoice_url` and `preview_url`.
  - `document_vault` tracks the 4 required categories (`passport`, `high_school_transcript`, `language_certificate`, `university_admission`) plus optional `other` (excluded from `completeness_percent`).
  - `milestones` derives `account_verified`, `paid_order`, and `vault_complete` from existing state, while `advisor_review` completes **only** when a Staff Advisor records an explicit, audit-logged `Dossier Review Mark` (`dossier_reviewed_at` / `dossier_reviewed_by`) independent of vault completeness.
- **Rationale**: Satisfies FR-007, FR-008, FR-010, Principle I, Principle II.6, Principle VI, and Principle VII.

## 5. Staff Advisor Operations, Inline CRM Editing & `Dossier Review Mark`

- **Decision**:
  - Extend `InstitutionalLead` (`db_table = "institutional_leads"`) in `backend/inquiries/infrastructure/models.py` with `status` (`New`, `Contacted`, `Feasibility`, `MoU_Signed`, `Closed`; DB value `MoU_Signed`, display label `"MoU Signed"`) and `advisor_notes`.
  - Register a CSRF-protected POST view in `StaffOTPAdminSite.get_urls()` (guarded by `admin_view()` TOTP/staff check and `inquiries.change_institutionallead`) invoked from `backend/templates/admin/index.html`, delegating to an `inquiries` application service that validates transitions and emits an immutable `AuditLogEntry`.
  - Add `dossier_reviewed_at` and `dossier_reviewed_by` on the student dossier model in `authentication`, with a `StaffOTPAdminSite` admin action on `UserDossierAdmin` that records the mark and emits an immutable `AuditLogEntry`.
  - Expose thin read-only application functions in `backend/orders/application/` and `backend/inquiries/application/` so `StaffOTPAdminSite.index()` never performs cross-module ORM imports (Principle VII).
- **Rationale**: Keeps all staff operations inside the hardened Django Admin portal with full auditability and clean module boundaries.

## 6. Superuser Governance & Fault-Tolerant System Health Probes

- **Decision**: Inject `superuser_governance` in `StaffOTPAdminSite.index()` (`backend/authentication/infrastructure/admin_site.py`) **only** when `request.user.is_superuser` is `True`.
  - **No Celery Beat heartbeat task**: Use `celery_app.control.inspect(timeout=0.5).ping()` instead of adding a new Beat task + Redis key (avoids tension with Principle I's Redis restriction).
  - **Timeout budget**: Enforce ≤ 500ms per probe and ≤ 1.5s total budget so admin index never starves Gunicorn workers.
  - **Batched lockout checks**: Fetch all staff Redis lockout keys in a single `MGET` call, and short-circuit Redis-dependent checks if the Redis ping fails.
  - **Order reconciliation**: Call `orders` read-only interface for `Pending_Payment` orders older than 24 hours (Warning if count > 0).
- **Rationale**: Satisfies FR-011, SC-005, Principle I, and Principle V without worker starvation.
