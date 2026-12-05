# Goldfish Annotated Review Report

**Status:** resolved  
**Target:** `specs/013-guest-boundary-role-dashboards/plan.md` (`Lines 1-115`)

## Prioritized Findings & AI Suggestions

### [Issue 1] [`egm-codebase-details`] - Severity: Blocker
*   **Affected Scope:** [Lines 11, 40, 73, 85-88, 109](specs/013-guest-boundary-role-dashboards/plan.md#L11-L109) (`Summary`, `Constitution Check`, `Project Structure`)
*   **Discrepancy Description:** `plan.md` cites three non-existent or wrong codebase symbols/paths: `PartnershipLead` / `PartnershipLeadAdmin` (actual model is `InstitutionalLead` in `backend/inquiries/infrastructure/models.py:44`), `backend/inquiries/infrastructure/views.py` (actual file is `backend/inquiries/infrastructure/api.py`), and `backend/authentication/infrastructure/admin.py` for `StaffOTPAdminSite` (actual file is `backend/authentication/infrastructure/admin_site.py:32`).
*   **Rationale:** Implementers following `plan.md` will target non-existent files and model names.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Verified directly against the repository; all three references must match the real codebase.
*   ***Proposed Edit:***
    *   Location: Lines 11, 40, 73, 85–88, 109
    *   Change: Replace `PartnershipLead` / `PartnershipLeadAdmin` with `InstitutionalLead` / `InstitutionalLeadAdmin`, `inquiries/infrastructure/views.py` with `inquiries/infrastructure/api.py`, and `authentication/infrastructure/admin.py` (for `StaffOTPAdminSite` index) with `authentication/infrastructure/admin_site.py`.

### [Issue 2] [`egm-zoom-out`, `egm-design`, `egm-implementation-readiness`] - Severity: Blocker
*   **Affected Scope:** [Lines 10-11, 40, 69-77](specs/013-guest-boundary-role-dashboards/plan.md#L10-L77) (`Summary`, `Constitution Check`, `Project Structure`)
*   **Discrepancy Description:** `spec.md` (FR-007, FR-010, Key Entities) mandates a persistent, audit-logged `Dossier Review Mark` set by a Staff Advisor to complete the `Advisor Review` milestone independently of vault completeness, but `plan.md` omits the model fields, Django migration, and staff admin action.
*   **Rationale:** Without persistence and an explicit staff action, `Advisor Review` cannot be implemented per spec.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid spec gap. Simplest path (Stage 8): add `dossier_reviewed_at` + `dossier_reviewed_by` on the existing student/dossier model via Django migration in `authentication` + one `StaffOTPAdminSite` admin action logging `AuditLogEntry`.
*   ***Proposed Edit:***
    *   Location: `Constitution Check` (Line 40), `Key Architectural Decisions` (new subsection), and `Project Structure` (`backend/authentication/` lines 70–77)
    *   Change: Document `dossier_reviewed_at` / `dossier_reviewed_by` migration in `backend/authentication/migrations/` and the audit-logged `StaffOTPAdminSite` dossier-review action.

### [Issue 3] [`egm-zoom-out`, `egm-design`, `egm-implementation-readiness`] - Severity: Blocker
*   **Affected Scope:** [Lines 11, 73, 86, 90](specs/013-guest-boundary-role-dashboards/plan.md#L11-L90) (`Summary`, `Project Structure`)
*   **Discrepancy Description:** `spec.md` (FR-009, US3) requires partnership stage transitions and advisor notes to be editable directly on the Staff Operations & University CRM dashboard, whereas `plan.md` only specifies read-only counts and changelist links.
*   **Rationale:** Leaves the inline POST handler, CSRF/permission checks, and audit logging unarchitected.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid spec gap. Simplest path (Stage 8): register a CSRF-protected POST view in `StaffOTPAdminSite.get_urls()` (reusing `admin_view()` TOTP/staff guard + `inquiries.change_institutionallead`) delegating to `inquiries/application/` and emitting `AuditLogEntry`.
*   ***Proposed Edit:***
    *   Location: `Key Architectural Decisions` and `Project Structure` (`backend/authentication/infrastructure/admin_site.py`, `backend/inquiries/application/`, `backend/templates/admin/index.html`)
    *   Change: Specify the inline POST view in `StaffOTPAdminSite.get_urls()` and its delegation to `inquiries/application/`.

### [Issue 4] [`egm-zoom-out`, `egm-comprehension`, `egm-design`, `egm-implementation-readiness`] - Severity: Blocker
*   **Affected Scope:** [Lines 9, 93-107](specs/013-guest-boundary-role-dashboards/plan.md#L9-L107) (`Summary`, `Project Structure`)
*   **Discrepancy Description:** `spec.md` (FR-002, SC-007) requires merging a Guest cart with an existing account cart at sign-in (`max(guest_qty, account_qty)` clamped to per-course caps). `plan.md` only states "preserving cart contents across login" with no storage boundary, merge contract, or failure handling.
*   **Rationale:** Implementers lack an unambiguous cart-merge contract and error-recovery path.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid architectural gap. Simplest path (Stage 8): document local guest cart vs. account cart storage, deterministic `max(guest_qty, account_qty)` merge clamped to per-course caps (dropping deleted/unavailable courses), and retaining the local guest cart with a retry banner on merge failure.
*   ***Proposed Edit:***
    *   Location: `Key Architectural Decisions` and `Project Structure` (`frontend/src/`)
    *   Change: Add the cart-merge contract and failure-recovery rule.

### [Issue 5] [`egm-design`, `egm-implementation-readiness`] - Severity: Blocker
*   **Affected Scope:** [Lines 30, 42, 102-103](specs/013-guest-boundary-role-dashboards/plan.md#L30-L103) (`Technical Context`, `Constitution Check`, `Project Structure`)
*   **Discrepancy Description:** `spec.md` (FR-003, SC-002) requires missing/unsafe `returnTo` to land Students on `/:lang/dashboard` and Staff/Superusers on the staff portal home, but Constitution Principle III mandates that the staff portal lives on an unlinked, non-default backend path that the public SPA must never expose.
*   **Rationale:** Hardcoding or exposing the staff admin URL in `frontend/src/utils/returnTo.ts` violates Principle III.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid security boundary conflict. Simplest path (Stage 8): explicitly separate the two login boundaries—SPA login (`/:lang/login`) is Student-only (fallback `/:lang/dashboard`, zero awareness of admin URLs), while `StaffOTPAdminSite` handles Staff/Superuser login and `next` sanitization (fallback staff portal home).
*   ***Proposed Edit:***
    *   Location: `Key Architectural Decisions` and `Project Structure` (`returnTo.ts`)
    *   Change: Document the separated SPA (Student-only) vs. `StaffOTPAdminSite` (Staff/Superuser) login/redirect boundaries.

### [Issue 6] [`egm-comprehension`] - Severity: Blocker
*   **Affected Scope:** [Lines 9-12, 50-64, 71, 74, 99](specs/013-guest-boundary-role-dashboards/plan.md#L9-L99) (`Summary`, `Documentation`, `Project Structure`)
*   **Discrepancy Description:** Core concepts (`cart merge`, `Document Vault checklist`, `Admissions Milestones`, `reconciliation health probes`, `InstitutionalLead`, `AuditLogEntry`, `returnTo`) are referenced without brief inline definitions, and sibling design artifacts are plain text instead of clickable links.
*   **Rationale:** A reader cannot understand `plan.md` without hunting down external files.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Comprehension gaps are never contested. Simplest path (Stage 8): add concise 1-sentence inline glosses, a short "Key Architectural Decisions" subsection, and clickable relative links to sibling artifacts.
*   ***Proposed Edit:***
    *   Location: `Summary`, `Key Architectural Decisions` (new subsection), and `Documentation` (Lines 50–64)
    *   Change: Add inline glosses, key architectural decisions, and clickable relative links (`./research.md`, `./data-model.md`, `./quickstart.md`, `./contracts/...`, `./tasks.md`).

### [Issue 7] [`egm-zoom-out`, `egm-inventive-catalyst`, `egm-design`, `egm-implementation-readiness`] - Severity: Major
*   **Affected Scope:** [Lines 10, 45, 75, 95](specs/013-guest-boundary-role-dashboards/plan.md#L10-L95) (`Summary`, `Constitution Check`, `Project Structure`)
*   **Discrepancy Description:** Monolithic `GET /api/v1/student/dashboard/` contradicts mandatory widget-level partial-failure isolation and retry (`spec.md` FR-008, Constitution Principle VI).
*   **Rationale:** If one sub-query fails, a flat `required` OpenAPI response returns HTTP 500 and blanks the entire dashboard.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid architectural contradiction. Simplest path (Stage 8): return per-section `{ data, error }` envelopes in `GET /api/v1/student/dashboard/` (HTTP 200 with degraded section state on partial failure, retry via TanStack Query `refetch()`), without adding a custom `?section=` multiplexer.
*   ***Proposed Edit:***
    *   Location: `Key Architectural Decisions` and `Constitution Check` (Line 45)
    *   Change: Specify per-section `{ data, error }` fault-isolation envelopes for `orders`, `document_vault`, and `milestones`.

### [Issue 8] [`egm-zoom-out`, `egm-design`] - Severity: Major
*   **Affected Scope:** [Lines 30, 46, 73-74, 79, 83-87](specs/013-guest-boundary-role-dashboards/plan.md#L30-L87) (`Constitution Check`, `Project Structure`)
*   **Discrepancy Description:** `StaffOTPAdminSite.index()` and `authentication/infrastructure/health.py` must read from `orders` and `inquiries`, but `plan.md` only defines a public application interface for student orders—inviting cross-module ORM imports in violation of Principle VII.
*   **Rationale:** Clean Architecture module boundaries must apply equally to admin/health aggregation.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid Principle VII gap. Add thin read-only application functions in `backend/orders/application/` (staff queue summary + stale `Pending_Payment` count) and `backend/inquiries/application/` (unanswered inquiries + partnership pipeline summary).
*   ***Proposed Edit:***
    *   Location: `Constitution Check` (Line 46) and `Project Structure` (`orders/application/`, `inquiries/application/`)
    *   Change: List the public read-only application interfaces in `orders/application/` and `inquiries/application/`.

### [Issue 9] [`egm-zoom-out`, `egm-inventive-catalyst`, `egm-design`] - Severity: Major
*   **Affected Scope:** [Lines 20, 28, 73-76](specs/013-guest-boundary-role-dashboards/plan.md#L20-L76) (`Technical Context`, `Project Structure`)
*   **Discrepancy Description:** Synchronous 4-probe health checks at ≤ 2s each risk 8s Gunicorn worker stalls, unbatched per-staff Redis lockout checks multiply timeouts by `N`, and a new periodic Celery Beat heartbeat task + Redis keys creates tension with Constitution Principle I.
*   **Rationale:** Over-engineered and risky during Redis/Celery degradation.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Simplest path (Stage 8): drop the periodic Celery Beat heartbeat task (use `control.inspect(timeout=0.5).ping()`), enforce ≤ 500ms per probe / ≤ 1.5s total budget, batch Redis lockout lookups with `MGET`, and short-circuit Redis-dependent checks if the Redis ping fails.
*   ***Proposed Edit:***
    *   Location: `Technical Context` (Lines 20, 28), `Key Architectural Decisions`, and `Project Structure` (remove new heartbeat task from `tasks.py`)
    *   Change: Update probe budget to ≤ 500ms per probe / ≤ 1.5s total with `MGET` batching and short-circuiting; drop the Celery Beat heartbeat task.

### [Issue 10] [`egm-design`, `egm-implementation-readiness`] - Severity: Major
*   **Affected Scope:** [Line 10](specs/013-guest-boundary-role-dashboards/plan.md#L10) (`Summary`, `Key Architectural Decisions`)
*   **Discrepancy Description:** Student Dashboard `orders` list is unbounded (violates Principle II.6 20-item pagination), `document_type` is an unconstrained string (should be 4 required categories + optional `other`, excluding `other` from `completeness_percent`), `label_key` is mismatched between `data-model.md` and OpenAPI, and `request.user` ownership enforcement on `invoice_url` / `preview_url` is unstated.
*   **Rationale:** Prevents pagination regressions, schema drift, and IDOR ambiguity.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid contract and security constraints. Document them concisely in `Key Architectural Decisions`.
*   ***Proposed Edit:***
    *   Location: `Key Architectural Decisions`
    *   Change: Specify 20-order cap on dashboard summary, `document_type` enum (4 required + `other` excluded from percentage) with `label_key`, and `request.user` ownership checks on `invoice_url` / `preview_url`.

### [Issue 11] [`egm-implementation-readiness`] - Severity: Major
*   **Affected Scope:** [Lines 11, 83-88](specs/013-guest-boundary-role-dashboards/plan.md#L11-L88) (`Summary`, `Project Structure`)
*   **Discrepancy Description:** `spec.md` (FR-009) requires "unanswered contact inquiries (newest 20)", but the plan does not specify the unanswered filter or 20-item cap.
*   **Rationale:** Eliminates implementer guesswork on the inquiries query.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Add a concise note in `inquiries/application/` specifying unanswered filter + newest 20 cap.
*   ***Proposed Edit:***
    *   Location: `Project Structure` (`inquiries/application/`)
    *   Change: Note unanswered contact inquiries query capped to newest 20.

### [Issue 12] [`egm-zoom-out`, `egm-design`, `egm-structural`, `egm-implementation-readiness`] - Severity: Major
*   **Affected Scope:** [Lines 42, 111-115](specs/013-guest-boundary-role-dashboards/plan.md#L42-L115) (`Constitution Check`, `Complexity Tracking`)
*   **Discrepancy Description:** `plan.md` still marks Principle III as `AMENDMENT REQUIRED (Planned)` (v2.2.0 → v2.3.0) and lists it as an active violation in `Complexity Tracking`, whereas `.specify/memory/constitution.md` is already ratified at v2.3.0 and `T001` is completed.
*   **Rationale:** Stale gate status misleads reviewers and implementers.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Verified against `.specify/memory/constitution.md` (v2.3.0).
*   ***Proposed Edit:***
    *   Location: Lines 42, 111–115
    *   Change: Update Line 42 to `PASS` (referencing Constitution v2.3.0) and mark `Complexity Tracking` as N/A (no active violations).

### [Issue 13] [`egm-codebase-details`] - Severity: Major
*   **Affected Scope:** [Lines 68-107](specs/013-guest-boundary-role-dashboards/plan.md#L68-L107) (`Project Structure`)
*   **Discrepancy Description:** Source tree omits `[Create]` / `[Modify]` / `[Delete]` markers and cites thin shim files (`backend/authentication/tasks.py`, `backend/authentication/urls.py`) instead of `backend/authentication/infrastructure/urls.py`.
*   **Rationale:** Explicit file action markers and real implementation paths prevent editing the wrong files.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Verified against codebase.
*   ***Proposed Edit:***
    *   Location: Lines 68–107
    *   Change: Add `[Create]` / `[Modify]` / `[Delete]` tags to each source tree entry and reference `backend/authentication/infrastructure/urls.py`.

### [Issue 14] [`egm-structural`] - Severity: Nit
*   **Affected Scope:** [Line 3](specs/013-guest-boundary-role-dashboards/plan.md#L3) (`Header Metadata`)
*   **Discrepancy Description:** Uses a machine-specific absolute `file://` URI for `spec.md`.
*   **Rationale:** Breaks portability across developer machines and Git web UIs.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Trivial 1-line portability fix.
*   ***Proposed Edit:***
    *   Location: Line 3
    *   Change: Replace absolute `file://` URI with `[spec.md](./spec.md)`.

### [Issue 15] [`egm-structural`] - Severity: Nit
*   **Affected Scope:** [Lines 93-107](specs/013-guest-boundary-role-dashboards/plan.md#L93-L107) (`Project Structure` — `frontend/`)
*   **Discrepancy Description:** `frontend/` source tree omits Vitest test files while `backend/` lists `tests/`.
*   **Rationale:** Restores structural symmetry.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Trivial 1-line addition.
*   ***Proposed Edit:***
    *   Location: `frontend/src/` tree
    *   Change: Add colocated `*.test.ts(x)` Vitest suite annotation.

### [Issue 16] [`egm-codebase-details`] - Severity: Nit
*   **Affected Scope:** [Line 81](specs/013-guest-boundary-role-dashboards/plan.md#L81) (`Project Structure` — `orders/infrastructure/views.py`)
*   **Discrepancy Description:** Does not explicitly note that `PaymobWebhookView` (`/api/v1/webhooks/paymob/`) must remain unauthenticated (HMAC-verified).
*   **Rationale:** Prevents accidental webhook regression when tightening `orders` views.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Worth adding a 5-word parenthetical note.
*   ***Proposed Edit:***
    *   Location: Line 81
    *   Change: Append `(keep PaymobWebhookView unauthenticated, HMAC-verified)`.

### [Issue 17] [`egm-implementation-readiness`] - Severity: Nit
*   **Affected Scope:** [Line 11](specs/013-guest-boundary-role-dashboards/plan.md#L11) (`Summary`)
*   **Discrepancy Description:** `MoU Signed` (space) vs. `MoU_Signed` (underscore) naming consistency across docs.
*   **Rationale:** Clarifies DB value vs. display label.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Quick clarification in `Key Architectural Decisions`.
*   ***Proposed Edit:***
    *   Location: `Key Architectural Decisions`
    *   Change: Note `MoU_Signed` as DB value and `"MoU Signed"` as display label.

### [Issue 18] [`egm-style`] - Severity: Nit
*   **Affected Scope:** [Lines 11, 28, 42, 109, 115](specs/013-guest-boundary-role-dashboards/plan.md#L11-L115) (`Summary`, `Technical Context`, `Constitution Check`, `Structure Decision`, `Complexity Tracking`)
*   **Discrepancy Description:** Vague qualifiers and filler ("flexible", "time out cleanly", "under normal load", "intentionally", repeated "strictly", "cleanly separated", "explicitly mandates", "directly violate").
*   **Rationale:** Tightens prose to objective, plain-English technical language.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Quick prose cleanup alongside the other edits.
*   ***Proposed Edit:***
    *   Location: Lines 11, 28, 42, 109, 115
    *   Change: Replace vague qualifiers and remove intensifier filler.
