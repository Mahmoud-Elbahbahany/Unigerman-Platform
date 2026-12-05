# Consolidated EGM Review Report: `specs/013-guest-boundary-role-dashboards/plan.md`

**Target Document**: [plan.md](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/013-guest-boundary-role-dashboards/plan.md) (Lines 1–115)  
**Execution Mode**: Uninterrupted Full Flow (Stages 5, 6, 7, 8, 9)  
**Overall Verdict**: **BLOCKED / NOT READY FOR IMPLEMENTATION** — 7 deduplicated 🔴 Blockers, 7 🟡 Majors, and 5 🟢 Nits must be resolved before implementation.

### Stage Reports
- Stage 5 (Initial Zoom Out): [zoom_out_report.md](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/egm/013-guest-boundary-role-dashboards/zoom_out_report.md)
- Stage 6 (Comprehension): [comprehension_report.md](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/egm/013-guest-boundary-role-dashboards/comprehension_report.md)
- Stage 7 (Critic Review): [critic_report.md](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/egm/013-guest-boundary-role-dashboards/critic_report.md)
- Stage 8 (Intermediate Zoom Out): [intermediate_zoom_out_report.md](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/egm/013-guest-boundary-role-dashboards/intermediate_zoom_out_report.md)
- Stage 9 (Implementation Readiness): [implementation_readiness_report.md](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/egm/013-guest-boundary-role-dashboards/implementation_readiness_report.md)

---

## 🔴 Blockers (Must Fix Before Implementation)

### B-1. Fix Non-Existent Codebase References (`InstitutionalLead`, `inquiries/infrastructure/api.py`, `admin_site.py`)
- **Problem**: `plan.md` cites three paths/symbols that do not match the actual codebase:
  1. `PartnershipLead` / `PartnershipLeadAdmin` (lines 11, 40, 85–86, 88) — the actual model in `backend/inquiries/infrastructure/models.py:44` is **`InstitutionalLead`** (`db_table = "institutional_leads"`).
  2. `backend/inquiries/infrastructure/views.py` (line 87) — does not exist; `ContactView` and `LeadsView` live in **`backend/inquiries/infrastructure/api.py`**.
  3. `backend/authentication/infrastructure/admin.py` (lines 73, 109) — `StaffOTPAdminSite` is defined in **`backend/authentication/infrastructure/admin_site.py:32`** (`admin.py` only holds `ModelAdmin` registrations).
- **Action**: Update `plan.md` (and sibling `data-model.md`, `contracts/admin-dashboards.md`, `tasks.md`) to reference `InstitutionalLead`, `backend/inquiries/infrastructure/api.py`, and `backend/authentication/infrastructure/admin_site.py`.

### B-2. Design & Add Persistence, Staff Action, and Audit Logging for `Dossier Review Mark` (`Advisor Review` Milestone)
- **Problem**: `spec.md` (FR-007, FR-010, Key Entities) mandates that the `Advisor Review` milestone completes **only** when a Staff Advisor explicitly marks a student's dossier reviewed via an audit-logged action, independent of vault completeness. `plan.md`, `data-model.md`, and `tasks.md` omit this entirely, and `research.md` (line 24) directly contradicts the spec by auto-deriving `advisor_review` from `paid_order && vault_complete`.
- **Action** *(Stage 8 Simplest Path)*: Add `dossier_reviewed_at` and `dossier_reviewed_by` fields on the existing student/dossier model via a Django migration in `authentication`, add one `StaffOTPAdminSite` admin action that emits an immutable `AuditLogEntry`, update `GetStudentDashboardUseCase` to derive `advisor_review` solely from this mark, and correct `research.md` line 24.

### B-3. Architect Inline Editing of Partnership Stage & Advisor Notes on `StaffOTPAdminSite.index()`
- **Problem**: `spec.md` (FR-009, US3) requires partnership stage transitions and advisor notes to be editable **directly on the Staff Operations & University CRM dashboard**. `plan.md` and `contracts/admin-dashboards.md` only specify read-only counts + changelist links, with no POST handler, CSRF/permission checks, or audit-logging flow.
- **Action** *(Stage 8 Simplest Path)*: Register a standard CSRF-protected POST view in `StaffOTPAdminSite.get_urls()` (reusing Django's `admin_view()` TOTP/staff guard and `inquiries.change_institutionallead`) invoked from `templates/admin/index.html`, delegating to an `inquiries` application service function that validates transitions and emits an immutable `AuditLogEntry`.

### B-4. Specify Guest Cart → Account Cart Merge Architecture & Failure Handling
- **Problem**: `spec.md` (FR-002, SC-007) requires merging a Guest's cart with an existing account cart at sign-in (`max(guest_qty, account_qty)` per shared course, clamped to per-course quantity caps). `plan.md` only mentions "preserving cart contents across login" (line 9) and defines no cart storage boundary, merge API/store contract, quantity cap source, or failure/retry behavior.
- **Action** *(Stage 8 Simplest Path)*: Document local guest cart vs. account cart storage, define the deterministic `max(guest_qty, account_qty)` merge with cap clamping and deleted-course handling, and specify that on merge failure the guest cart is retained locally with a retry banner.

### B-5. Reconcile Post-Login Role-Based Default Redirect with Two-Server Staff Isolation
- **Problem**: `spec.md` (FR-003, SC-002) requires missing/unsafe `returnTo` to land Students on `/:lang/dashboard` and Staff/Superusers on the staff portal home. Under Constitution Principle III, the staff portal lives on an unlinked, non-default backend path that the public React SPA must never know or expose. `research.md` (line 14) hardcodes `sanitizeReturnTo` fallback to `/${lang}/dashboard`.
- **Action** *(Stage 8 Simplest Path)*: Explicitly separate the two login boundaries in `plan.md`: SPA login (`/:lang/login`) is Student-only (fallback `/:lang/dashboard`, zero awareness of admin URLs), while `StaffOTPAdminSite` handles Staff/Superuser login and `next` sanitization (fallback staff portal home). Document behavior if a staff account authenticates on the public SPA.

### B-6. Make `plan.md` Self-Contained for Core Functional Components
- **Problem**: A fresh reader reading `plan.md` alone cannot understand three core components: cart preservation/merge across login (line 9), Document Vault checklist & Admissions Milestones (lines 71, 99), and reconciliation health probes (lines 12, 74).
- **Action** *(Stage 8 Simplest Path)*: Add a concise 4–5 bullet "Key Architectural Decisions" block covering these flows, 1-sentence inline glosses for project-specific terms (`InstitutionalLead`, `AuditLogEntry`, `reconciliation`, `returnTo`), and clickable relative links to sibling artifacts (`./data-model.md`, `./research.md`, `./contracts/...`).

---

## 🟡 Majors (Should Fix Before Implementation)

### M-1. Resolve Single-Endpoint vs. Partial-Failure Contradiction on Student Dashboard
- **Problem**: `plan.md` (lines 10, 45) commits to a monolithic `GET /api/v1/student/dashboard/` while requiring widget-level partial-failure isolation and retry (`spec.md` FR-008, Constitution Principle VI). `contracts/student-dashboard.openapi.yaml` marks `orders`, `document_vault`, and `milestones` as `required` non-nullable objects with no per-section error status.
- **Action** *(Stage 8 Simplest Path)*: Either use independent TanStack Query hooks (preferred—reuses paginated `GET /api/v1/orders/?limit=20` with native per-widget error/retry) OR wrap each section in a `{ data, error }` envelope and wire retry buttons to `refetch()` (do not add a custom `?section=` multiplexer).

### M-2. Add Public Read-Only Application Interfaces in `orders` & `inquiries` (Principle VII)
- **Problem**: `StaffOTPAdminSite.index()` and `authentication/infrastructure/health.py` must read orders, stale `Pending_Payment` counts, unanswered inquiries, and partnership pipeline counts from `orders` and `inquiries`. No public interfaces are planned in `inquiries/application/` or for `orders`'s admin/reconciliation queries, inviting cross-module ORM imports.
- **Action**: Define thin read-only application functions in `backend/orders/application/` and `backend/inquiries/application/` returning plain dicts/dataclasses.

### M-3. Simplify & Harden Superuser Health Probes (Prevent Worker Starvation & Principle I Tension)
- **Problem**: Running 4 synchronous probes at ≤ 2s each in `StaffOTPAdminSite.index()` risks 8s worker stalls; unbatched per-staff Redis lockout checks multiply timeouts by `N`; and adding a new periodic Celery Beat heartbeat task + Redis keys conflicts with Constitution Principle I's Redis restriction.
- **Action** *(Stage 8 Simplest Path)*: Drop the periodic Celery Beat heartbeat task (use `control.inspect(timeout=0.5).ping()` unless proven broken in Docker), enforce a ≤ 500ms per-probe / ≤ 1.5s total timeout budget, batch staff lockout checks with Redis `MGET`, and short-circuit Redis-dependent checks if the Redis ping fails.

### M-4. Fix Student Dashboard Contract Gaps (`orders` Cap, `document_type` Enum, `label_key`, Ownership)
- **Problem**: (a) `orders` is unbounded (violates Principle II.6 20-item pagination); (b) `document_type` in OpenAPI is an unconstrained `string` instead of the 4 required categories + optional `other`; (c) `data-model.md` includes `label_key` in `document_vault.items` while OpenAPI omits it; (d) `plan.md` does not confirm `request.user` ownership checks on `invoice_url` and `preview_url`.
- **Action**: Cap dashboard `orders` to latest 20, align `document_type` enum and `label_key` between `data-model.md` and OpenAPI, exclude `other` from `completeness_percent`, and document ownership checks.

### M-5. Define "Unanswered" Filter & 20-Item Cap for Contact Inquiries
- **Problem**: `spec.md` (FR-009) specifies "unanswered contact inquiries (newest 20)", but `data-model.md` (line 47) omits both the model field determining "unanswered" and the 20-item cap.
- **Action**: Specify the exact filter field and `.order_by("-created_at")[:20]` cap in `data-model.md` and `tasks.md`.

### M-6. Update Stale Constitution v2.3.0 Status & Clear Complexity Tracking
- **Problem**: `plan.md` (lines 42, 111–115) still marks Principle III as `AMENDMENT REQUIRED (Planned)` (v2.2.0 → v2.3.0) and lists it as an active violation, whereas `.specify/memory/constitution.md` is already ratified at v2.3.0 and `T001` is marked `[x]`.
- **Action**: Update Line 42 to `PASS (Constitution v2.3.0)` and clear `Complexity Tracking` (N/A — no active violations).

### M-7. Mark `Create` / `Modify` / `Delete` & Cite Implementation Files Instead of Shims
- **Problem**: `plan.md` (lines 68–107) mixes created, modified, and deleted files without markers, and cites thin shims (`backend/authentication/tasks.py`, `backend/authentication/urls.py`) instead of the actual implementation files (`backend/authentication/infrastructure/tasks.py`, `backend/authentication/infrastructure/urls.py`).
- **Action**: Add `[Create]` / `[Modify]` / `[Delete]` annotations and reference the `infrastructure/` implementation files.

---

## 🟢 Nits (Polish)

- **N-1. Replace Machine-Specific `file://` URI** (`plan.md` line 3): Change `file:///run/media/mahmoud-g-m/.../spec.md` to `[spec.md](./spec.md)`.
- **N-2. Add Frontend Test Tree Symmetry** (`plan.md` lines 93–107): Note colocated Vitest `*.test.ts(x)` files to mirror `backend/tests/`.
- **N-3. Explicitly Exempt `PaymobWebhookView`** (`plan.md` line 81): Note that `/api/v1/webhooks/paymob/` remains unauthenticated (HMAC-verified) when tightening `orders/infrastructure/views.py`.
- **N-4. Standardize `MoU_Signed` vs. `"MoU Signed"`**: Document `MoU_Signed` as DB value and `"MoU Signed"` as display label.
- **N-5. Tighten Prose & Remove Filler** (`plan.md` lines 11, 28, 42, 109, 115): Replace "flexible" → "status-tracked"; "time out cleanly" → "time out at ≤ 2s and return a degraded status"; define "under normal load"; remove filler ("intentionally", repeated "strictly", "cleanly separated", "explicitly mandates", "directly violate").

---

## Traceability Matrix

| Action ID | Priority | Source Stage Findings |
|-----------|----------|----------------------|
| **B-1** | 🔴 Blocker | Stage 9 Codebase #1, #2, #3 |
| **B-2** | 🔴 Blocker | Stage 5 Zoom Out #1; Stage 7 Design #1; Stage 8 Essential #1; Stage 9 Readiness #1 |
| **B-3** | 🔴 Blocker | Stage 5 Zoom Out #3; Stage 7 Design #2; Stage 8 Essential #2; Stage 9 Readiness #2 |
| **B-4** | 🔴 Blocker | Stage 5 Zoom Out #3; Stage 6 Comprehension #1; Stage 7 Design #3; Stage 8 Essential #3; Stage 9 Readiness #3 |
| **B-5** | 🔴 Blocker | Stage 7 Design #4; Stage 8 Essential #4; Stage 9 Readiness #4 |
| **B-6** | 🔴 Blocker | Stage 6 Comprehension #1, #2, #3, #4, #5; Stage 8 Nit #3 |
| **M-1** | 🟡 Major | Stage 5 Zoom Out #2; Stage 5 Inventive #2; Stage 7 Design #7; Stage 8 Major #2; Stage 9 Readiness #5 |
| **M-2** | 🟡 Major | Stage 5 Zoom Out #4; Stage 7 Design #5; Stage 8 Essential #5 |
| **M-3** | 🟡 Major | Stage 5 Zoom Out #5; Stage 5 Inventive #1; Stage 7 Design #6; Stage 8 Major #1 |
| **M-4** | 🟡 Major | Stage 7 Design #8; Stage 8 Essential #6; Stage 9 Readiness #6 |
| **M-5** | 🟡 Major | Stage 9 Readiness #7 |
| **M-6** | 🟡 Major | Stage 5 Zoom Out #6; Stage 7 Design #9; Stage 7 Structural #1; Stage 8 Essential #7; Stage 9 Readiness #8 |
| **M-7** | 🟡 Major | Stage 9 Codebase #4, #5 |
| **N-1** | 🟢 Nit | Stage 7 Structural #2; Stage 8 Essential #7 |
| **N-2** | 🟢 Nit | Stage 7 Structural #3 |
| **N-3** | 🟢 Nit | Stage 9 Codebase #6 |
| **N-4** | 🟢 Nit | Stage 9 Readiness #9 |
| **N-5** | 🟢 Nit | Stage 7/9 Style #1, #2, #3, #4, #5 |
