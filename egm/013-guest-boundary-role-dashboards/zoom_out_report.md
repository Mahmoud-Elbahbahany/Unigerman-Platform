# Stage 5: Initial Zoom Out Review Report

**Target**: `specs/013-guest-boundary-role-dashboards/plan.md` (Lines 1–115)  
**Reviewers**: `egm-zoom-out`, `egm-inventive-catalyst`

---

## Part 1: Zoom Out Review (`egm-zoom-out`)

### 1. [Blocker] Missing Architecture for Mandatory `Dossier Review Mark` (`Advisor Review` Milestone)
- **Affected Scope**: Summary (lines 10–11), Constitution Check Principle I (line 40), Project Structure (lines 70–77).
- **Simplicity / Root Problem Rationale**: `spec.md` (FR-007, FR-010, Key Entities) explicitly requires a new persistent, audit-logged **Dossier Review Mark** set by a Staff Advisor to complete a student's `Advisor Review` milestone (independent of `Vault Complete`). `plan.md` omits this entity, its Django migration, and the staff action entirely—listing only `PartnershipLead` schema changes (line 40) and no `models.py`/`migrations/` changes under `backend/authentication/`. The plan currently solves an outdated auto-derived assumption instead of the specified root requirement.

### 2. [Major] Single-Endpoint Contract Contradicts Mandatory Partial-Failure State
- **Affected Scope**: Summary (line 10), Constitution Check Principle VI (line 45), Project Structure (lines 75, 95).
- **Simplicity / Architectural Rationale**: `plan.md` commits to a single aggregated endpoint (`GET /api/v1/student/dashboard/`) while simultaneously claiming Principle VI compliance for `partial failure` (one dashboard section failing without blanking the rest, with per-section retry). The OpenAPI contract requires all three sections (`orders`, `document_vault`, `milestones`) in a single `200` response with no per-section error envelope. Either the plan must define how partial failures are represented in the single response, or split/adapt the data-fetching boundary; otherwise the partial-failure requirement is unimplementable as designed.

### 3. [Major] Unaddressed Spec Scope: Cart Merge on Sign-In & Inline CRM Editing on Dashboard
- **Affected Scope**: Summary (lines 9, 11), Project Structure (lines 73, 86, 90, 93–107).
- **Simplicity / Scope Rationale**:
  - `spec.md` (FR-002, SC-007) requires merging a guest cart with an existing account cart on sign-in (keeping the higher quantity per course within caps). `plan.md` only mentions "preserving cart contents across login" (line 9) and identifies no cart-merge module or boundary.
  - `spec.md` (FR-009) requires `PartnershipLead` stage and advisor notes to be editable **directly on the Staff Operations dashboard**, while other panels remain read-only links. `plan.md` only lists `StaffOTPAdminSite.index()` + `templates/admin/index.html` + `PartnershipLeadAdmin` without specifying the inline update endpoint/form flow.

### 4. [Major] Principle VII (Modular Monolith) Boundary Gap in Admin & Health Aggregation
- **Affected Scope**: Constitution Check Principle VII (line 46), Project Structure (lines 73–74, 79, 83–88).
- **Simplicity / Architectural Rationale**: `plan.md` marks Principle VII as `PASS` because the Student Dashboard uses a public `orders/application/` interface. However, `authentication/infrastructure/admin.py` (Staff Operations summaries) and `authentication/infrastructure/health.py` (unreconciled `Pending_Payment` orders > 24h) must read data from both `orders` and `inquiries`, yet no public application interfaces are planned for `inquiries` or for `orders`'s admin/reconciliation queries. Leaving this unspecified invites direct cross-module ORM imports from `authentication` into `orders` and `inquiries`.

### 5. [Major] YAGNI / Constitution Principle I Tension on Periodic Celery Heartbeat Task & Redis Keys
- **Affected Scope**: Technical Context — Storage (line 20), Performance Goals (line 28), Project Structure (line 76).
- **Simplicity / YAGNI Rationale**:
  - `plan.md` adds a new periodic Celery Beat task (`backend/authentication/tasks.py`) writing heartbeat keys to Redis solely for the infrequent, internal Superuser admin index. Given that `plan.md` already budgets ≤ 2s per health probe (line 28), the plan should justify why Celery's built-in `control.inspect(timeout=1.5).ping()` is insufficient before adding a new Beat schedule, task, and Redis key.
  - Additionally, line 20 lists `Redis (cache-aside + Celery broker + lockout/heartbeat keys)`, whereas Constitution Principle I restricts Redis to *"cache-aside store for catalog JSON and as the Celery message broker."* Reuse of any existing lockout key should be explicitly noted, and adding new Redis heartbeat state should be reconciled with Principle I.

### 6. [Nit] Stale Constitution Amendment Status in Plan
- **Affected Scope**: Constitution Check Principle III (line 42), Complexity Tracking (lines 111–115).
- **Simplicity Rationale**: `plan.md` still flags Principle III as `AMENDMENT REQUIRED (Planned)` (v2.2.0 → v2.3.0) and lists it as an active violation in Complexity Tracking, even though `.specify/memory/constitution.md` is already amended to v2.3.0. Update `plan.md` to `PASS` and clear the resolved complexity entry.

---

## Part 2: Inventive Catalyst (`egm-inventive-catalyst`)

### 1. [Major] Synchronous Health Probes vs. Admin Portal Responsiveness
- **Affected Scope**: `plan.md` — Performance Goals (line 28), Superuser Governance & System Health Dashboard (line 12), and `backend/authentication/infrastructure/admin.py` + `health.py` (lines 73–74, 90).
- **False Compromise**: The plan accepts a **real-time health freshness vs. admin portal responsiveness** trade-off by running live Postgres, Redis, Celery, and reconciliation probes synchronously inside `StaffOTPAdminSite.index()` with a `≤ 2s` timeout *per probe*. During an actual incident (e.g., Redis and Celery both unreachable), serial or inline probing can still stall the Superuser admin home page by 4+ seconds per load and tie up WSGI/ASGI worker threads—precisely when Superusers need the admin portal to be fastest and most resilient.
- **Proposed Resolution**: Apply **Extraction / Taking Out** (or **Preliminary Action**):
  - **Extraction**: Render `StaffOTPAdminSite.index()` immediately with the operational/governance shell and load the Superuser System Health panel asynchronously via a dedicated, superuser-only admin fragment endpoint (e.g., `fetch`/HTMX partial) so degraded probes never block page rendering or consume main-page worker capacity.
  - **Alternative (Preliminary Action)**: Pre-compute health snapshots on a short periodic interval into a lightweight in-memory/file-backed cache with stale-while-revalidate semantics, falling back to a bounded parallel probe (strict *total* budget, e.g., ≤ 500ms) only on cache miss.
- **Secondary Liabilities**: An async fragment endpoint introduces one additional authenticated HTTP request and a brief loading state in `templates/admin/index.html`; a pre-computed snapshot introduces minor staleness (e.g., 15–30 seconds) between probe runs.

### 2. [Major] Single-Round-Trip Simplicity vs. Widget-Level Fault Isolation
- **Affected Scope**: `plan.md` — Summary (line 10), Constitution Check Principle VI (line 45), and `backend/authentication/application/` + `views.py` (lines 71, 75, 99).
- **False Compromise**: The plan accepts a **single-round-trip simplicity vs. widget-level fault isolation** contradiction. It consolidates the Student Tracking Dashboard into a single monolithic endpoint (`GET /api/v1/student/dashboard/`), while simultaneously requiring **partial failure** resilience (line 45; `spec.md` FR-008) where one failing widget still allows the remaining sections to render with a targeted retry action. Without section-level fault isolation in the response contract (`contracts/student-dashboard.openapi.yaml` currently marks `orders`, `document_vault`, and `milestones` as flat `required` fields), a backend failure in one module either returns a whole-page HTTP 500 or silently degrades to an empty array (misleading the student into thinking they have no orders or documents).
- **Proposed Resolution**: Apply **Segmentation** + **Beforehand Cushioning**:
  - Wrap each domain aggregation (`orders`, `document_vault`, `milestones`) in its own fault boundary inside the dashboard use case and return segmented per-section envelopes (`{ status: "ok" | "error", data, error_code }`) so a failure in one subsystem never fails the entire response or masquerades as an empty state.
  - Optionally support a `?section=orders|document_vault|milestones` query parameter on `GET /api/v1/student/dashboard/` so widget-level retry buttons re-fetch only the failed section.
- **Secondary Liabilities**: Adds modest schema complexity (discriminated union types on the frontend and explicit `ok`/`error` envelope handling in `StudentDashboardPage.tsx`) and requires careful distinction between empty data (`status: "ok"`) and degraded data (`status: "error"`).
