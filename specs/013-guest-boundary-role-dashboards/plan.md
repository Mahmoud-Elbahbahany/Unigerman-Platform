# Implementation Plan: Strict Guest Browse-Only Boundary & Role-Based Dashboards

**Branch**: `013-guest-boundary-role-dashboards` | **Date**: 2026-12-05 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/013-guest-boundary-role-dashboards/spec.md`

## Summary

Enforce a **Guest Browse-Only** boundary across both the React SPA and Django REST Framework backend—restricting unauthenticated Guests to catalog browsing, public legal pages, and authentication screens while merging guest cart contents into the account cart at sign-in—and deliver three role-specific operational dashboards:
1. **Student Tracking Dashboard** (`/:lang/dashboard`) in the bilingual LTR/RTL React SPA, backed by `GET /api/v1/student/dashboard/`, displaying recent orders, a 4-category **Document Vault checklist** (uploaded admission documents), and **Admissions Milestones** (including a staff-verified `Advisor Review` mark).
2. **Staff Advisor Operations & University CRM Dashboard** inside the isolated, TOTP-protected `StaffOTPAdminSite` (Django admin site mounted at an unlinked, non-default backend path) with a status-tracked `InstitutionalLead` university-partnership pipeline editable directly on the dashboard and automatic immutable `AuditLogEntry` logging (append-only PostgreSQL audit records).
3. **Superuser Governance & System Health Dashboard** inside `StaffOTPAdminSite` (hidden from non-superusers) with staff TOTP/lockout visibility, recent audit events, and fault-tolerant Postgres, Redis, Celery, and order-reconciliation (stale `Pending_Payment` orders > 24h) health probes.

## Technical Context

**Language/Version**: Python 3.15.2 (Backend), TypeScript strict mode / Node.js 26.13.1 LTS (Frontend)

**Primary Dependencies**: Django 6.1.3, Django REST Framework, Celery, Argon2, React 19.3.1, Vite, React Router, TanStack Query, React Hook Form, Zod, `react-i18next`, Tailwind CSS

**Storage**: PostgreSQL 16+ (via Django ORM & PgBouncer; `NUMERIC(10, 2)` for currency in EGP [Egyptian Pounds], `bytea` for documents) and Redis (cache-aside for catalog JSON + Celery message broker + existing auth lockout keys)

**Testing**: `pytest` + `ruff` (Backend), `Vitest` + `ESLint` + TypeScript `tsc` (Frontend), Playwright (manual E2E gate)

**Target Platform**: Linux two-server deployment (Frontend Nginx static SPA server + Backend 7-service Docker Compose stack: Nginx, Gunicorn, Celery worker, Celery beat, PgBouncer, PostgreSQL, Redis)

**Project Type**: Two-server Web Application (Modular Monolith Backend + Standalone SPA Frontend)

**Performance Goals**: Student Tracking Dashboard loads in < 3 seconds on the target two-server deployment; Superuser health probes enforce a ≤ 500ms timeout per probe (≤ 1.5s aggregate budget) and return a degraded status without blocking admin index rendering.

**Constraints**: Zero staff/superuser UI or endpoints on the public React SPA; same-origin relative path validation on `returnTo` (post-login redirect query parameter); mobile-first 375×812 & desktop 1280×800 in EN (LTR) and AR (RTL) with WCAG 2.1 AA compliance; Clean Architecture module boundaries (no cross-module ORM imports).

**Scale/Scope**: 3 authenticated roles (Student, Staff Advisor, Superuser) + Guest boundary across existing `authentication`, `orders`, `inquiries`, and `frontend` modules.

## Key Architectural Decisions

- **Dossier Review Mark (`Advisor Review` Milestone)**: Add `dossier_reviewed_at` and `dossier_reviewed_by` fields to the student/dossier model via a Django migration in `backend/authentication/migrations/`. A Staff Advisor completes `Advisor Review` exclusively via an explicit `StaffOTPAdminSite` admin action that emits an immutable `AuditLogEntry` (independent of Document Vault completeness).
- **Inline `InstitutionalLead` CRM Editing**: Register a CSRF-protected POST view in `StaffOTPAdminSite.get_urls()` (reusing Django's `admin_view()` TOTP/staff guard and `inquiries.change_institutionallead`) invoked from `templates/admin/index.html`. It delegates stage (`MoU_Signed` DB value / `"MoU Signed"` display label) and `advisor_notes` updates to `backend/inquiries/application/` and logs an immutable `AuditLogEntry`.
- **Guest → Account Cart Merge**: On sign-in, merge the local guest cart with the authenticated account cart using `max(guest_qty, account_qty)` per shared course, clamped to existing per-course quantity caps and dropping deleted/unavailable courses. If the merge fails, retain the local guest cart and display a retry banner.
- **Two-Server Post-Login Redirect Isolation**: SPA login (`/:lang/login`) is Student-only—`sanitizeReturnTo()` validates same-origin relative paths and falls back to `/:lang/dashboard` with zero awareness of the unlinked backend admin URL. `StaffOTPAdminSite` handles Staff Advisor and Superuser authentication and `next` sanitization, falling back to the staff portal home.
- **Student Dashboard Fault Isolation & Contract**: `GET /api/v1/student/dashboard/` wraps `orders` (capped to latest 20), `document_vault` (4 required categories + optional `other` excluded from `completeness_percent`, with `label_key`), and `milestones` in per-section `{ data, error }` envelopes so a single sub-query failure returns HTTP 200 with degraded section state and TanStack Query `refetch()` retry. All `invoice_url` and `preview_url` endpoints enforce `request.user` ownership checks.
- **Superuser Health Probes**: Run Postgres, Redis, Celery (`control.inspect(timeout=0.5).ping()`), and order-reconciliation (stale `Pending_Payment` > 24h) probes with ≤ 500ms per probe / ≤ 1.5s total budget, batch staff Redis lockout lookups with `MGET`, and short-circuit Redis-dependent checks (lockouts and Celery) if the Redis ping fails. No periodic Celery Beat heartbeat task is added.

## Constitution Check

*GATE: Evaluated against [Constitution v2.3.0](../../.specify/memory/constitution.md) (ratified prior to implementation).*

| Principle | Status | Notes |
|-----------|--------|-------|
| I. Single-ORM PostgreSQL Persistence & Exact Monetary Integrity | **PASS** | `InstitutionalLead` CRM fields and student `dossier_reviewed_at`/`dossier_reviewed_by` fields are added via Django migrations; Student Dashboard serializes `total_egp` (Egyptian Pounds) as decimal strings (zero JS float math); no new Redis heartbeat state is introduced. |
| II. Two-Server Architecture | **PASS** | SPA communicates via DRF REST API (`GET /api/v1/student/dashboard/`) using TanStack Query with `credentials: 'include'`; dashboard order list is capped to 20 items per Principle II.6. |
| III. Security-First Authentication, Staff Isolation & Transport Hardening | **PASS** | Constitution v2.3.0 ratified removal of guest checkout and 24-hour guest order tokens. Staff & Superuser dashboards live exclusively in `StaffOTPAdminSite` (zero staff UI or admin URLs on SPA). |
| IV. Abstracted Payment Gateway & Idempotent Async Processing | **PASS** | One-click payment retry reuses the existing `PaymentGateway` abstraction for `Pending_Payment` orders. |
| V. Reproducible Two-Server Topology & Observability | **PASS** | Superuser health checks use internal Postgres/Redis/Celery/reconciliation probes and PostgreSQL `AuditLogEntry` rows (no paid external APM). |
| VI. Bilingual RTL-Ready UX & Mandatory Screen States | **PASS** | Student Dashboard implements `loading`, `empty`, `error` (with retry), per-section `partial failure`, LTR/RTL, 375px zero horizontal scroll, and WCAG 2.1 AA. |
| VII. Modular Monolith & Clean Architecture per Module | **PASS** | Student Dashboard, `StaffOTPAdminSite.index()`, and `health.py` aggregate cross-module data exclusively via public read-only application interfaces in `orders/application/` and `inquiries/application/` (zero cross-module ORM imports). |

## Project Structure

### Documentation (this feature)

- [plan.md](./plan.md) — This file (`/speckit-plan` command output)
- [spec.md](./spec.md) — Feature specification and acceptance criteria
- [research.md](./research.md) — Phase 0 research and technical decisions
- [data-model.md](./data-model.md) — Phase 1 data model and dashboard payloads
- [quickstart.md](./quickstart.md) — Phase 1 verification quickstart
- [contracts/student-dashboard.openapi.yaml](./contracts/student-dashboard.openapi.yaml) — REST API contract for Student Dashboard & 401 boundaries
- [contracts/admin-dashboards.md](./contracts/admin-dashboards.md) — SPA route guard & `StaffOTPAdminSite` dashboard contracts
- [checklists/requirements.md](./checklists/requirements.md) — Spec quality checklist
- [tasks.md](./tasks.md) — Phase 2 task breakdown (`/speckit-tasks`)

### Source Code (repository root)

```text
backend/
├── authentication/
│   ├── application/                         # [Create/Modify] Student dashboard aggregation use case + milestone derivation
│   ├── infrastructure/
│   │   ├── admin_site.py                    # [Modify] StaffOTPAdminSite.index() (Staff Ops + Superuser Governance) & inline CRM POST view
│   │   ├── admin.py                         # [Modify] Dossier Review Mark staff action with AuditLogEntry logging
│   │   ├── health.py                        # [Create] Fault-tolerant Postgres/Redis/Celery/Reconciliation probes (<= 500ms each, MGET lockouts)
│   │   ├── urls.py                          # [Modify] Register GET /api/v1/student/dashboard/
│   │   └── views.py                         # [Modify] StudentDashboardView (per-section {data, error} envelopes)
│   └── migrations/                          # [Create] Migration for dossier_reviewed_at / dossier_reviewed_by
├── orders/
│   ├── application/                         # [Create/Modify] Public read-only interfaces: student orders (cap 20), staff queue, stale Pending_Payment count
│   └── infrastructure/
│       ├── views.py                         # [Modify] Enforce IsAuthenticated on /checkout and /orders/* (keep PaymobWebhookView unauthenticated, HMAC-verified)
│       └── tokens.py                        # [Delete] Remove discontinued guest order token bypass
├── inquiries/
│   ├── application/                         # [Create] Public interfaces: unanswered contact inquiries (newest 20), InstitutionalLead pipeline summary & inline update service
│   ├── infrastructure/
│   │   ├── models.py                        # [Modify] InstitutionalLead.status + advisor_notes
│   │   ├── admin.py                         # [Modify] InstitutionalLeadAdmin with AuditLogEntry logging
│   │   └── api.py                           # [Modify] Enforce IsAuthenticated on ContactView (/contact) and LeadsView (/leads)
│   └── migrations/                          # [Create] Migration for InstitutionalLead CRM fields
├── templates/admin/
│   └── index.html                           # [Create] Staff Operations (with inline CRM form) & Superuser Governance dashboard panels
└── tests/                                   # [Create/Modify] Pytest suites for 401 boundaries, dashboards, dossier review, CRM audit, health

frontend/
└── src/
    ├── api/                                 # [Create] studentDashboard.ts (GET /api/v1/student/dashboard/)
    ├── components/
    │   └── layout/                          # [Modify] Authenticated header link to /:lang/dashboard (EN & AR)
    ├── pages/
    │   ├── LoginPage.tsx                    # [Modify] Guest-to-account cart merge (max qty, capped) + Student-only returnTo redirect
    │   └── StudentDashboardPage.tsx         # [Create] Orders, Document Vault checklist, Admissions Milestones + per-section error/retry
    ├── routes/
    │   └── index.tsx                        # [Modify] GuestBoundaryGuard (redirects unauthenticated guests to /:lang/login?returnTo=...) + root redirect to /:lang/courses
    ├── utils/
    │   └── returnTo.ts                      # [Create] Same-origin relative path sanitizer (Student fallback /:lang/dashboard)
    ├── locales/
    │   ├── en/                              # [Modify] Dashboard & guest-boundary EN translations
    │   └── ar/                              # [Modify] Dashboard & guest-boundary AR translations
    └── **/*.test.ts(x)                      # [Create/Modify] Colocated Vitest unit & component test suites
```

**Structure Decision**: Extends the existing two-server modular monolith (`backend/` + `frontend/`) in place, keeping all staff and superuser dashboards inside `backend/authentication/infrastructure/admin_site.py` and `backend/templates/admin/index.html`, and keeping the public SPA in `frontend/src/`.

## Complexity Tracking

N/A — No active Constitution violations (Constitution v2.3.0 ratified).
