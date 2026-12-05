# Tasks: Strict Guest Browse-Only Boundary & Role-Based Dashboards

**Input**: Design documents from `/specs/013-guest-boundary-role-dashboards/`  
**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (`US1`, `US2`, `US3`, `US4`)
- Exact file paths are included in every task description.

---

## Phase 1: Setup (Governance & Shared Foundations)

**Purpose**: Align project governance with the strict Guest Browse-Only boundary before code changes begin.

- [x] T001 Amend Principle III in `.specify/memory/constitution.md` (v2.2.0 → v2.3.0 with Sync Impact Report) to replace guest checkout/tab-scoped guest order tokens with the strict Guest Browse-Only boundary

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Shared utilities and schema migrations that underpin multiple user stories.

- [X] T002 [P] Create same-origin relative path sanitizer `sanitizeReturnTo` in `frontend/src/utils/returnTo.ts` (rejecting external URLs, protocol-relative `//`, backslashes, and control characters; fallback `/:lang/dashboard`)
- [X] T003 [P] Add unit tests for `sanitizeReturnTo` covering open-redirect payloads in `frontend/src/utils/returnTo.test.ts`
- [X] T004 [P] Add `InstitutionalLead.status` and `InstitutionalLead.advisor_notes` fields per `data-model.md` in `backend/inquiries/infrastructure/models.py` and generate migration in `backend/inquiries/migrations/`
- [X] T005 [P] Add `User.dossier_reviewed_at` and `User.dossier_reviewed_by` fields per `data-model.md` in `backend/authentication/infrastructure/models.py` and generate migration in `backend/authentication/migrations/`

**Checkpoint**: Governance aligned, `returnTo` sanitizer tested, and `InstitutionalLead` + `UserDossier` migrations ready — user story implementation can now proceed.

---

## Phase 3: User Story 1 - Strict Guest Browse-Only Boundary (Priority: P1) 🎯 MVP

**Goal**: Restrict Guests exclusively to catalog browsing, public legal pages, local cart accumulation, and auth screens (redirecting root to courses and merging guest cart on login) while enforcing `401 Unauthorized` on all non-catalog/non-auth backend endpoints, removing guest order tokens, and keeping SPA vs. Staff Admin login boundaries strictly separated.

**Independent Test**: While signed out, verify `/en/` redirects to `/en/courses`, catalog/legal/auth pages render, adding to cart and proceeding to checkout redirects to `/en/login?returnTo=%2Fen%2Fcheckout` without UI flash and merges cart via `max(guest_qty, account_qty)` after login, `StaffOTPAdminSite` sanitizes `next` independently, and all protected backend endpoints return `401 Unauthorized` (while `PaymobWebhookView` remains HMAC-verified).

### Implementation for User Story 1

- [X] T006 [P] [US1] Delete 24-hour guest order token bypasses in `backend/orders/infrastructure/tokens.py` and remove all references across `backend/orders/`
- [X] T007 [P] [US1] Enforce `IsAuthenticated` (`401 Unauthorized` for guests) on `/api/v1/checkout/` and `/api/v1/orders/*` in `backend/orders/infrastructure/views.py` (keeping `PaymobWebhookView` HMAC-verified)
- [X] T008 [P] [US1] Enforce `IsAuthenticated` (`401 Unauthorized` for guests) on `/api/v1/contact/` and `/api/v1/leads/` in `backend/inquiries/infrastructure/api.py`
- [X] T009 [P] [US1] Implement `next` parameter same-origin sanitization (fallback to staff portal home) in `backend/authentication/infrastructure/admin_site.py` so Staff/Superuser login remains isolated from the public SPA
- [X] T010 [P] [US1] Create deterministic guest→account cart merge helper (`max(guest_qty, account_qty)`, clamped to per-course quantity caps, dropping deleted courses, retaining local cart on failure) in `frontend/src/utils/cartMerge.ts` and unit tests in `frontend/src/utils/cartMerge.test.ts`
- [X] T011 [US1] Implement `GuestBoundaryGuard` (zero-flash loading skeleton + redirect to `/:lang/login?returnTo=<encoded_path>`) and root redirect (`/` and `/:lang/` → `/:lang/courses`) while allowing catalog, legal (`/:lang/privacy`, `/:lang/terms`), and auth routes in `frontend/src/routes/index.tsx`
- [X] T012 [US1] Update login flow in `frontend/src/pages/auth/LoginPage.tsx` to consume `sanitizeReturnTo` (Student-only fallback `/:lang/dashboard`) and run guest→account cart merge with non-blocking retry banner on merge failure
- [X] T013 [P] [US1] Add backend pytest suite verifying `401 Unauthorized` for unauthenticated requests to checkout, orders, contact, and leads (and `PaymobWebhookView` exemption + admin `next` sanitization) in `backend/tests/test_guest_boundary.py`
- [X] T014 [P] [US1] Add frontend Vitest tests verifying route guard redirects, zero protected UI flash, and `returnTo` sanitization in `frontend/src/routes/GuestBoundaryGuard.test.tsx`

**Checkpoint**: User Story 1 (MVP) is independently functional and verifiable.

---

## Phase 4: User Story 2 - Interactive Student Tracking Dashboard (Priority: P2)

**Goal**: Deliver `/:lang/dashboard` (linked in the authenticated header in EN and AR) backed by `GET /api/v1/student/dashboard/` with per-section `{ data, error }` partial-failure envelopes, showing student-scoped orders (capped to latest 20, with invoice links & one-click payment retry), Document Vault checklist & completeness bar (4 required categories + optional `other` excluded from completeness), and admissions milestones (`advisor_review` completed solely via Staff `Dossier Review Mark`).

**Independent Test**: Sign in as a Student, open `/en/dashboard` and `/ar/dashboard` at `375×812` and `1280×800`, verify orders (≤ 20), Document Vault completeness, and 4 milestones (with `advisor_review` tied to `dossier_reviewed_at`) render accurately with loading/empty/error/partial-failure states.

### Implementation for User Story 2

- [X] T015 [P] [US2] Create public read-only student orders summary interface (latest 20 orders, `total_egp` as decimal strings, `invoice_url`, `can_retry_payment`) in `backend/orders/application/dashboard_queries.py`
- [X] T016 [US2] Implement `GetStudentDashboardUseCase` returning per-section `{ data, error }` envelopes for `orders` (via `orders/application/dashboard_queries.py`), `document_vault` (`passport`, `transcript`, `language_certificate`, `cv`, optional `other` excluded from completeness, plus `label_key`), and `milestones` (`advisor_review` derived solely from `User.dossier_reviewed_at`) in `backend/authentication/application/student_dashboard.py`
- [X] T017 [US2] Add `GET /api/v1/student/dashboard/` view (`IsAuthenticated`, strictly scoped to `request.user`, verifying `request.user` ownership on `invoice_url` and `preview_url`) in `backend/authentication/infrastructure/views.py` and route in `backend/authentication/infrastructure/urls.py`
- [X] T018 [P] [US2] Create typed TanStack Query client and `{ data, error }` DTO types for `GET /api/v1/student/dashboard/` in `frontend/src/api/studentDashboard.ts`
- [X] T019 [P] [US2] Add English and Arabic translations for the Student Tracking Dashboard, cart-merge retry banner, and milestone advisories in `frontend/src/locales/en/` and `frontend/src/locales/ar/`
- [X] T020 [US2] Build `StudentDashboardPage` with Orders (invoice links + one-click payment retry), Document Vault progress bar & quick upload/preview links, Admissions Milestones, and loading/empty/error/per-widget partial-failure retry states in `frontend/src/pages/StudentDashboardPage.tsx`
- [X] T021 [US2] Register `/:lang/dashboard` route in `frontend/src/routes/index.tsx` and add authenticated header navigation link in `frontend/src/components/layout/`
- [X] T022 [P] [US2] Add backend pytest tests for `GET /api/v1/student/dashboard/` (scoping, 20-order cap, 401 for guests, `other` excluded from completeness, `advisor_review` from `dossier_reviewed_at`, partial-failure envelope) in `backend/tests/test_student_dashboard.py`
- [X] T023 [P] [US2] Add frontend Vitest tests for `StudentDashboardPage` (loading, empty, error, partial failure retry, RTL/LTR) in `frontend/src/pages/StudentDashboardPage.test.tsx`

**Checkpoint**: User Stories 1 and 2 are both independently functional and testable.

---

## Phase 5: User Story 3 - Staff Advisor Operations & University CRM Dashboard (Priority: P3)

**Goal**: Deliver the Staff Advisor Operations & University CRM Dashboard inside `StaffOTPAdminSite` with pending admissions dossiers, audit-logged `Dossier Review Mark` action, order/refund queue, unanswered contact inquiries (newest 20), and inline `InstitutionalLead` CRM pipeline editing with automatic `AuditLogEntry` recording.

**Independent Test**: Sign in to `StaffOTPAdminSite` as a TOTP-verified Staff Advisor, verify Operations summary panels render, mark a student dossier reviewed (verifying `AuditLogEntry` + Student Dashboard `advisor_review` update), and update an `InstitutionalLead` stage & advisor notes inline on the dashboard (verifying CSRF/permission check + `AuditLogEntry`).

### Implementation for User Story 3

- [X] T024 [P] [US3] Add public read-only order/refund queue summary and stale `Pending_Payment` (> 24h) count functions in `backend/orders/application/dashboard_queries.py`
- [X] T025 [P] [US3] Create `backend/inquiries/application/crm_service.py` providing read-only unanswered contact inquiries (filtered by `status=Inquiry.Status.NEW`, `.order_by("-created_at")[:20]`), `InstitutionalLead` pipeline counts/recent leads, and an audited `update_institutional_lead_crm()` service emitting immutable `AuditLogEntry`
- [X] T026 [US3] Update `InstitutionalLeadAdmin` in `backend/inquiries/infrastructure/admin.py` to expose `InstitutionalLead.status` and `InstitutionalLead.advisor_notes` (per `data-model.md`) and record an immutable `AuditLogEntry` in `save_model()`
- [X] T027 [US3] Add `Dossier Review Mark` admin action on `UserDossierAdmin` in `backend/authentication/infrastructure/admin.py` setting `User.dossier_reviewed_at` and `User.dossier_reviewed_by` (per `data-model.md`) and emitting an immutable `AuditLogEntry`
- [X] T028 [US3] Inject Staff Operations & CRM summaries (via `orders/application/dashboard_queries.py` and `inquiries/application/crm_service.py`) into `StaffOTPAdminSite.index()` and register a CSRF-protected POST view in `StaffOTPAdminSite.get_urls()` (guarded by `admin_view()` + `inquiries.change_institutionallead`) for inline CRM updates in `backend/authentication/infrastructure/admin_site.py`
- [X] T029 [US3] Render the Staff Advisor Operations & University CRM Dashboard panels (including inline stage/notes POST form) in `backend/templates/admin/index.html`
- [X] T030 [P] [US3] Add backend pytest tests verifying Staff Advisor index panels, unanswered inquiries cap (20), inline `InstitutionalLead` POST updates + `AuditLogEntry`, and `Dossier Review Mark` audit logging in `backend/tests/test_staff_operations_dashboard.py`

**Checkpoint**: User Story 3 is independently functional and testable in `StaffOTPAdminSite`.

---

## Phase 6: User Story 4 - Superuser Governance & System Health Dashboard (Priority: P4)

**Goal**: Deliver the Superuser-only Governance & System Health section on `StaffOTPAdminSite` index (strictly hidden from non-superusers) displaying staff TOTP/batched Redis `MGET` lockout roster, recent `AuditLogEntry` rows, fault-tolerant Postgres/Redis/Celery (`control.inspect(timeout=0.5).ping()`)/reconciliation health indicators within a ≤ 500ms per-probe / ≤ 1.5s total budget, and `UserDossierAdmin` quick links.

**Independent Test**: Sign in to `StaffOTPAdminSite` as a Superuser to verify all governance and health panels (including degraded-probe resilience and short-circuiting on Redis failure), and sign in as a standard Staff Advisor to verify 0% of Superuser data or UI is rendered.

### Implementation for User Story 4

- [X] T031 [P] [US4] Implement fault-tolerant health probes (`check_postgres`, `check_redis`, `check_celery_worker` via `control.inspect(timeout=0.5).ping()`, `check_order_reconciliation` via `orders/application/dashboard_queries.py` for > 24h `Pending_Payment`, plus batched Redis `MGET` staff lockout check with short-circuit on Redis failure; ≤ 500ms per probe / ≤ 1.5s total budget) in `backend/authentication/infrastructure/health.py`
- [X] T032 [US4] Inject `superuser_governance` context (staff roster with TOTP enrollment & batched lockout status, latest 20 `AuditLogEntry` rows, system health snapshot, `UserDossierAdmin` quick links) **only** when `request.user.is_superuser` is `True` in `backend/authentication/infrastructure/admin_site.py`
- [X] T033 [US4] Render the Superuser Governance & System Health section (guarded by `request.user.is_superuser`) in `backend/templates/admin/index.html`
- [X] T034 [P] [US4] Add backend pytest tests verifying Superuser governance/health visibility, degraded-probe & Redis short-circuit resilience, and strict hiding from non-superuser staff in `backend/tests/test_superuser_governance_dashboard.py`

**Checkpoint**: All 4 user stories are independently functional and testable.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Final verification across lint, typecheck, unit/integration suites, and `quickstart.md` scenarios.

- [X] T035 [P] Run backend quality gates (`ruff check .` and `pytest`) in `backend/` and resolve any issues
- [X] T036 [P] Run frontend quality gates (`npm run lint` and `npm run test -- --run`) in `frontend/` and resolve any issues
- [X] T037 Execute end-to-end verification walkthrough in `specs/013-guest-boundary-role-dashboards/quickstart.md` (including `375×812` & `1280×800` EN/AR checks and WCAG 2.1 AA keyboard/focus checks)

---

## Dependencies & Execution Order

### Phase Dependencies
- **Phase 1 (Setup)** → complete (`T001` `[x]`).
- **Phase 2 (Foundational)** → blocks User Stories 1–4 (`T002`–`T005` can all run in parallel).
- **Phase 3 (US1 - P1)**, **Phase 4 (US2 - P2)**, **Phase 5 (US3 - P3)**, **Phase 6 (US4 - P4)** → depend on Phase 2.
  - Note: US4 (`T032`, `T033`) edits `admin_site.py` and `templates/admin/index.html` alongside US3 (`T028`, `T029`), so execute US4 after US3.
- **Phase 7 (Polish)** → depends on all user stories being complete.

### Implementation Strategy
- **MVP First**: Complete Phases 2–3 (US1: Strict Guest Browse-Only Boundary + Cart Merge) and validate independently.
- **Incremental Delivery**: Add US2 (Student Dashboard) → US3 (Staff Operations, Inline CRM & Dossier Review Mark) → US4 (Superuser Governance & Health) → Phase 7 (Polish & E2E verification).


## Phase 8: Convergence

- [X] T038 Wire `mergeGuestAndAccountCart` into post-login flow in `frontend/src/pages/auth/LoginPage.tsx` (or `AuthContext`) with local cart retention and a non-blocking retry banner on merge failure per FR-002 (partial)
- [X] T039 Add English and Arabic i18n translation keys (`nav.dashboard`, `dashboard.*`, and cart-merge retry banner) in `frontend/src/locales/en/` and `frontend/src/locales/ar/` per FR-006, FR-008, Constitution VI (missing)
- [X] T040 Run `pytest` on `backend/tests/test_guest_boundary.py`, `test_student_dashboard.py`, `test_staff_operations_dashboard.py`, and `test_superuser_governance_dashboard.py` and verify all pass per Constitution CI/CD (partial)


## Phase 9: Convergence

- [X] T041 CRITICAL: Remove cross-module ORM imports of `AuditLogEntry` in `backend/inquiries/application/crm_service.py` and `backend/inquiries/infrastructure/admin.py` by exposing a public audit-logging function in `backend/authentication/application/` per Constitution VII (contradicts)
- [X] T042 Align `REQUIRED_DOCUMENT_TYPES` in `backend/authentication/application/student_dashboard.py` (and EN/AR locale keys in `frontend/src/locales/`) to `passport`, `high_school_transcript`, `language_certificate`, and `university_admission` (`other` optional, excluded from completeness) per FR-007 (contradicts)
- [X] T043 Update `syncGuestCart` in `frontend/src/pages/auth/LoginPage.tsx` to load the authenticated user's persisted account cart and pass real `accountItems` + `availableProductIds` into `mergeGuestAndAccountCart` instead of hardcoded `[]` per FR-002 (partial)
- [X] T044 Remove remaining `guestOrderToken` / `guest_token` references from `backend/orders/infrastructure/serializers.py`, `backend/orders/application/checkout_service.py`, and `backend/orders/application/order_service.py` per FR-005 (partial)
- [X] T045 Populate `recent_uploads_7d` in `StaffOTPAdminSite.index()` (`backend/authentication/infrastructure/admin_site.py`) and render `recent_uploads_7d`, `recent_orders`, `recent_unanswered` (newest 20), and admin tool links (dossiers, orders, inquiries) in `backend/templates/admin/index.html` per FR-009 (partial)
- [X] T046 Add `quick_links` (including both `UserDossierAdmin` and `AuditLogEntry` changelist links) to `superuser_governance` in `backend/authentication/infrastructure/admin_site.py` and render them in `backend/templates/admin/index.html` per FR-011 (partial)
- [X] T047 Enforce a `<= 500ms` per-probe timeout on `check_postgres()`, `check_redis()`, and `check_order_reconciliation()` in `backend/authentication/infrastructure/health.py` per plan: health probe budget (partial)
- [X] T048 Align `StudentOrderSummary.status` in `frontend/src/api/studentDashboard.ts` with `Order.Status` (or filter out `Draft` orders in `backend/orders/application/dashboard_queries.py`) per FR-007 (partial)


## Phase 10: Convergence

- [X] T049 Handle `401 Unauthorized` in `frontend/src/api/studentDashboard.ts` and `frontend/src/pages/StudentDashboardPage.tsx` by redirecting to `/:lang/login?returnTo=<encoded_dashboard_path>` instead of showing a generic error screen per spec.md Edge Case (Expired session) (missing)
- [X] T050 Remove remaining `guest_token: str | None = None` parameter and `guest_token=guest_token` argument from `OrderService.get_order_detail` in `backend/orders/application/order_service.py` per FR-005 (partial)
- [X] T051 Pass `availableProductIds` into `mergeGuestAndAccountCart(guestItems, accountItems, availableProductIds)` in `frontend/src/pages/auth/LoginPage.tsx` (`syncGuestCart`) so deleted/unavailable courses are dropped at sign-in per FR-002 (partial)


## Phase 11: Convergence

- [X] T052 Remove residual frontend `guestOrderToken` / `guest_order_token` references from `frontend/src/types/payment.ts`, `frontend/src/types/checkout.ts`, `frontend/src/services/orderService.ts`, `frontend/src/components/checkout/OrderConfirmationView.tsx`, `frontend/src/components/checkout/CheckoutWizard.tsx`, and `frontend/src/pages/OrderStatusPage.tsx` per FR-005 (partial)
