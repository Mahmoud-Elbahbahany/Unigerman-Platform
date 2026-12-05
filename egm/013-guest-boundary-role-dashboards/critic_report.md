# Stage 7: Critic Review Report

**Target**: `specs/013-guest-boundary-role-dashboards/plan.md` (Lines 1–115)  
**Reviewers**: `egm-design`, `egm-structural`, `egm-style`

---

## Part 1: Design Critique (`egm-design`)

**Verdict**: **BLOCKED** — 4 Blockers, 4 Majors, 1 Nit.

### Blockers

1. **[Blocker] Missing `Dossier Review Mark` Persistence, Staff Action, and Audit Logging (Direct Spec Contradiction)**
   - **Affected Scope**: `plan.md` (lines 40, 68–92), `data-model.md` (lines 6–20), `research.md` (line 24), `tasks.md`
   - **Finding**: `spec.md` (FR-007, FR-010, Edge Cases line 100, Key Entities line 127) mandates that the `Advisor Review` milestone completes **only** after a Staff Advisor explicitly marks a student's dossier reviewed via an audit-logged staff action, independent of vault completeness. However, `data-model.md` defines no persistent field/table or migration for this mark (only `PartnershipLead`), `tasks.md` has zero tasks for it, and `research.md` (line 24) directly contradicts the spec by auto-deriving `advisor_review` from `paid_order` + `vault_complete` with "zero manual staff overhead."
   - **Recommendation**: Add a persistent dossier-review field (e.g., `dossier_reviewed_at`, `dossier_reviewed_by` on the student/dossier model via Django migration in `authentication`), define the explicit `StaffOTPAdminSite` staff action with immutable `AuditLogEntry` recording, update `GetStudentDashboardUseCase` to derive `advisor_review` solely from that mark, and correct `research.md` line 24.

2. **[Blocker] Inline Editing of `PartnershipLead` Stage & Advisor Notes on Staff Dashboard Is Unarchitected**
   - **Affected Scope**: `plan.md` (lines 11, 73, 86, 90), `contracts/admin-dashboards.md` (line 23), `tasks.md` (T021–T023)
   - **Finding**: `spec.md` (Clarifications line 23, FR-009, US3 Acceptance Scenario 2) requires `PartnershipLead` stage transitions and advisor notes to be editable **directly on the Staff Operations & CRM dashboard** (`StaffOTPAdminSite.index()`). `plan.md` and `contracts/admin-dashboards.md` only provide read-only counts plus a link to the changelist (`PartnershipLeadAdmin`), with no POST handler/endpoint, CSRF enforcement, `inquiries.change_partnershiplead` permission check, or validation flow for inline updates on the dashboard.
   - **Recommendation**: Define a dedicated, CSRF-protected, permission-checked (`is_staff` + TOTP + `inquiries.change_partnershiplead`) POST endpoint or admin view invoked from `templates/admin/index.html` that routes through `inquiries`'s public application service and emits an immutable `AuditLogEntry` on every stage/note change.

3. **[Blocker] Guest Cart → Account Cart Merge Architecture & Failure Modes Are Missing**
   - **Affected Scope**: `plan.md` (lines 9, 68–107), `data-model.md`, `contracts/student-dashboard.openapi.yaml`, `tasks.md` (T009)
   - **Finding**: `spec.md` (FR-002, Edge Cases line 99, SC-007) requires merging a Guest's cart with an existing account cart at sign-in (`max(guest_qty, account_qty)` clamped to per-course quantity caps). `plan.md` only mentions "preserving cart contents across login" in the summary and provides zero architectural design for guest vs. account cart storage, the merge endpoint/contract, deleted/unavailable course handling, idempotency, or partial-failure recovery if the merge fails after authentication.
   - **Recommendation**: Specify the exact cart storage boundaries (local guest cart vs. server/account cart), define the merge API contract (or client/server merge algorithm with `max()` + cap clamping), and document failure/retry behavior so cart items are never silently dropped on sign-in.

4. **[Blocker] Post-Login Role-Based Default Redirect Conflicts with Two-Server Staff Isolation**
   - **Affected Scope**: `plan.md` (lines 30, 42, 102–103), `research.md` (line 14), `contracts/admin-dashboards.md` (line 12)
   - **Finding**: `spec.md` (FR-003, SC-002) requires that when `returnTo` is missing/unsafe, Students land on the Student Tracking Dashboard and Staff Advisors/Superusers land on the staff portal home. `research.md` (line 14) hardcodes `sanitizeReturnTo` fallback to `/${lang}/dashboard`. More critically, under Constitution Principle III, the staff portal lives on an **unlinked, non-default path on the backend server** (separate origin). The public React SPA must **never** know or expose that secret admin path. `plan.md` does not reconcile how Staff/Superuser fallback redirection works without leaking the admin URL to the SPA.
   - **Recommendation**: Explicitly separate the two login boundaries in `plan.md`: SPA login (`/:lang/login`) is strictly for Students (falling back to `/:lang/dashboard` and never exposing staff URLs), while `StaffOTPAdminSite` login handles Staff/Superuser authentication and `next` sanitization (falling back to the staff portal home). Document what happens if a staff account authenticates on the public SPA.

### Majors

5. **[Major] Constitution Principle VII (Modular Monolith) Violation in Admin Dashboard & Health Probes**
   - **Affected Scope**: `plan.md` (lines 30, 46, 73–74, 79, 83–87)
   - **Finding**: `plan.md` marks Principle VII as **PASS** based on `StudentDashboardUseCase`, but `StaffOTPAdminSite.index()` (`authentication/infrastructure/admin.py`) and `check_order_reconciliation` (`authentication/infrastructure/health.py`) must aggregate data from `orders` and `inquiries`. `plan.md` only defines a public application interface for student order summaries in `orders/application/`, leaving no public interfaces in `orders` or `inquiries` for staff operations counts, recent orders/inquiries, partnership pipeline counts, or stale `Pending_Payment` order counts. This will force cross-module ORM imports.
   - **Recommendation**: Add explicit public read-only application interfaces in `backend/orders/application/` (staff queue summary + stale pending order count) and `backend/inquiries/application/` (unanswered inquiries + partnership pipeline summary) and consume them from `authentication`.

6. **[Major] Synchronous Health Probes & N+1 Redis Lockout Checks Risk Gunicorn Worker Starvation**
   - **Affected Scope**: `plan.md` (lines 28, 73–74), `research.md` (lines 36–40), `data-model.md` (lines 50–58)
   - **Finding**: Running 4 synchronous health probes sequentially at ≤ 2s each in `StaffOTPAdminSite.index()` can block a Gunicorn worker for up to 8 seconds per page load. Additionally, `staff_roster` checks Redis lockout status per staff member; if Redis is degraded, an unbatched loop will multiply the timeout by `N` staff users.
   - **Recommendation**: Batch Redis lockout lookups (`MGET` / pipeline) with a single shared short socket timeout (e.g., ≤ 500ms–1s), short-circuit Redis-dependent checks (lockout + Celery heartbeat) if the Redis ping fails, and consider caching the health snapshot in-process/Redis for 15–30s or running probes with a strict aggregate budget (≤ 2s total).

7. **[Major] Monolithic `GET /api/v1/student/dashboard/` Contract Cannot Support Partial-Failure Requirement**
   - **Affected Scope**: `plan.md` (lines 10, 45), `contracts/student-dashboard.openapi.yaml` (lines 70–138)
   - **Finding**: `spec.md` (Edge Cases line 103, FR-008) and Constitution Principle VI require partial-failure resilience (if one widget fails, remaining sections still render with a per-section retry). However, `StudentDashboardSummary` requires all three sections (`orders`, `document_vault`, `milestones`) in one response with no per-section error/status fields. Any backend failure in one sub-query returns `500` and blanks the entire dashboard.
   - **Recommendation**: Either wrap each section in a `{ data, error }` envelope (returning `200` with partial data and per-section error flags when a sub-query fails, plus optional `?section=` query param for targeted retries) or split into independent TanStack Query calls.

8. **[Major] Unbounded `orders` List & Underspecified `document_type` / Ownership Constraints in Student Dashboard API**
   - **Affected Scope**: `plan.md` (line 10), `data-model.md` (lines 23–42), `contracts/student-dashboard.openapi.yaml` (lines 74–125)
   - **Finding**: (a) `orders` in `StudentDashboardSummary` is unbounded (Constitution Principle II.6 mandates 20 items per page for order lists); (b) `document_type` in the OpenAPI schema is an unconstrained `string` rather than an enum of the 4 required categories (`passport`, `high_school_transcript`, `language_certificate`, `university_admission`) plus optional `other` (FR-007); (c) `plan.md` does not confirm that `invoice_url` and `preview_url` enforce strict `request.user` ownership checks.
   - **Recommendation**: Cap `orders` in the dashboard summary (e.g., latest 20 with a link to paginated `/orders`), explicitly constrain `document_type` and `completeness_percent` calculation (excluding `other`) in `data-model.md` and OpenAPI, and document ownership enforcement on `invoice_url` and `preview_url`.

### Nits

9. **[Nit] Stale Constitution Check Status in `plan.md`**
   - **Affected Scope**: `plan.md` (lines 42, 115)
   - **Finding**: `plan.md` still lists Principle III as `AMENDMENT REQUIRED (Planned)` (v2.2.0 → v2.3.0), while `.specify/memory/constitution.md` is already ratified at v2.3.0 and `tasks.md` T001 is marked `[x]`.
   - **Recommendation**: Update `plan.md` line 42 to `PASS (Constitution v2.3.0 ratified)` and note completion in Complexity Tracking.

---

## Part 2: Structural Audit (`egm-structural`)

**Verdict**: **PASS WITH MINOR REVISIONS (0 Blockers, 1 Major, 2 Nits)**

1. **[Major] Stale `Constitution Check` & `Complexity Tracking`** — `## Constitution Check` (Line 42) and `## Complexity Tracking` (Lines 111–115): Marks Principle III as `AMENDMENT REQUIRED (Planned)` against v2.2.0 and records an active violation, whereas `.specify/memory/constitution.md` is already ratified at **v2.3.0** (and T001 is completed). Update Line 42 to `PASS` and clear `Complexity Tracking`.
2. **[Nit] Non-Portable `file://` URI** — Document Header Metadata (Line 3): Uses a machine-specific absolute `file://` URI (`file:///run/media/mahmoud-g-m/.../spec.md`). Replace with `[spec.md](./spec.md)`.
3. **[Nit] Missing Frontend Test Tree Symmetry** — `### Source Code` (Lines 93–107): `backend/` explicitly lists `└── tests/` (Line 91), whereas `frontend/` omits test files despite Vitest being declared in `Technical Context` (Line 22) and planned in `tasks.md`.

---

## Part 3: Style Review (`egm-style`)

**Verdict**: **PASS (0 Blockers, 0 Majors, 5 Nits)**

1. **[Nit] Vague Qualifier** — Summary (Line 11): "a flexible `PartnershipLead` pipeline" → use a concrete descriptor (e.g., "a status-tracked `PartnershipLead` pipeline").
2. **[Nit] Subjective Adverb & Uncalibrated Load** — Performance Goals (Line 28): "time out cleanly (≤ 2s per probe)" → "time out at ≤ 2s per probe and return a degraded status"; "under normal load" → define baseline concurrency/load.
3. **[Nit] Filler Word** — Constitution Check (Line 42): "this feature intentionally removes guest checkout" → "this feature removes guest checkout."
4. **[Nit] Repeated Intensifier & Subjective Judgment** — Structure Decision (Line 109): "strictly inside" (repeated 7×) and "cleanly separated" → tighten to "inside" and "in `frontend/src/`."
5. **[Nit] Intensifier Filler** — Complexity Tracking (Line 115): "explicitly mandates" and "directly violate" → "requires" and "violate."
