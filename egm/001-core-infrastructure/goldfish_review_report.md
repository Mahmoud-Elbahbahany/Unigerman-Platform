# Goldfish Annotated Review Report

**Target:** `specs/001-core-infrastructure/plan.md` (`full file`, lines 1–125)  
**Status:** `resolved`

---

## Prioritized Findings & AI Suggestions

### 1. Contract & Specification Contradiction for `/api/health/` Payload [`egm-codebase-details` / `egm-zoom-out`] - Severity: Blocker
* **Affected Scope:** [plan.md#L62-L63](specs/001-core-infrastructure/plan.md#L62-L63), [plan.md#L89-L90](specs/001-core-infrastructure/plan.md#L89-L90); cross-reference `contracts/health-check.json` and `spec.md` FR-005.
* **Discrepancy Description:** `plan.md` directs implementation against `contracts/health-check.json`, which defines a nested response exposing internal infrastructure details (`pool: "pgbouncer"`, `latency_ms: 2.4`, `version: "1.0.0"`). This directly contradicts `spec.md` FR-005 and Clarification 6, which mandate a flat 3-field response containing strictly `status`, `database_connected`, and `redis_connected`.
* **Rationale:** Violates the Zero-Decision Rule and introduces security leakage of internal infrastructure pooler details on an unauthenticated public health endpoint.
* **AI Suggestion:** PROPOSE FIX
* **Justification:** `spec.md` FR-005 is the authoritative functional requirement. The contract schema and plan references must be reduced to the flat 3-field boolean schema.
* **Proposed Edit:**
  * Location: `specs/001-core-infrastructure/plan.md` (Project Structure & Contracts reference)
  * Change: Explicitly specify that `contracts/health-check.json` and `/api/health/` return strictly `{"status": "healthy", "database_connected": true, "redis_connected": true}` with HTTP 200/503 status codes.

---

### 2. Missing Mandatory Sections: Alternatives, Risks, and Problem Statement [`egm-structural` / `egm-design`] - Severity: Blocker
* **Affected Scope:** [plan.md#L7-L51](specs/001-core-infrastructure/plan.md#L7-L51)
* **Discrepancy Description:** `plan.md` violates `feature-spec-standard.md` by omitting an `Alternatives Considered` section (mandatory Alternatives Rule), a `Risks & Mitigations` section, and a root `Problem Statement`.
* **Rationale:** High-level specifications fail standard review if they propose a single implementation path without documenting evaluated and rejected alternatives, system limits, and failure modes.
* **AI Suggestion:** PROPOSE FIX
* **Justification:** Synthesizing the evaluations from `research.md` (in-database logging vs Sentry, `bytea` vs object storage, PgBouncer pooling modes) and documenting operational risks (DB logging failure cascades, single-VPS durability boundaries) brings the document into full compliance.
* **Proposed Edit:**
  * Location: Insert `## Problem Statement`, `## Alternatives Considered`, and `## Risks & Mitigations` into lines 7–51.
  * Change: Add structured subsections covering the business problem, evaluated alternatives with concrete trade-off links to `research.md`, and failure mitigations.

---

### 3. Total Absence of Implementation Phasing, Actionable Steps, and Stability Checkpoints [`egm-implementation-readiness`] - Severity: Blocker
* **Affected Scope:** [plan.md#L52-L125](specs/001-core-infrastructure/plan.md#L52-L125)
* **Discrepancy Description:** The implementation plan jumps directly from the file tree to Complexity Tracking without defining execution phases, step-by-step logic changes, or stability verification checkpoints.
* **Rationale:** Violates `implementation-readiness-standard.md`. An implementation plan must partition work into stable, testable phases so that an implementer does not make ad-hoc phasing decisions.
* **AI Suggestion:** PROPOSE FIX
* **Justification:** Embedding the phased implementation roadmap (Phases 1–6 corresponding to the 32 tasks in `tasks.md`) with explicit stability checkpoints provides complete end-to-end execution guidance.
* **Proposed Edit:**
  * Location: Insert `## Implementation Phases & Stability Checkpoints` after Project Structure.
  * Change: Add structured Phase 1 (Toolchain & Base Setup), Phase 2 (Foundational Persistence & Logging), Phase 3 (Topology & Health Check), Phase 4 (Monetary Precision), Phase 5 (Document Validation), and Phase 6 (Automated Backups & DR Verification).

---

### 4. Omission of Verification Test Plan and Explicit Test Assertions [`egm-implementation-readiness`] - Severity: Blocker
* **Affected Scope:** [plan.md#L52-L125](specs/001-core-infrastructure/plan.md#L52-L125)
* **Discrepancy Description:** No Test Plan section exists in `plan.md`. The document omits test suites (`backend/tests/`) and specific test case assertions (status codes, boundary tests, payload rejection).
* **Rationale:** Leaves verification criteria to the implementer's discretion, violating the Zero-Decision Rule.
* **AI Suggestion:** PROPOSE FIX
* **Justification:** Adding an explicit Test Plan mapping unit, integration, and security verification assertions (e.g. HTTP 413 on >5 MB upload, HTTP 400 on SVG/HTML, HTTP 200/503 on health check) ensures rigorous testability.
* **Proposed Edit:**
  * Location: Insert `## Test Plan & Verification Criteria` into `plan.md`.
  * Change: Define concrete test cases and assertions mapped to `quickstart.md` scenarios.

---

### 5. Phantom Component & Missing Monetary Serializer in `backend/common/serializers.py` [`egm-codebase-details`] - Severity: Blocker
* **Affected Scope:** [plan.md#L90](specs/001-core-infrastructure/plan.md#L90)
* **Discrepancy Description:** Line 90 annotates `serializers.py` as `# HealthCheck & DocumentVault serializers`. `spec.md` FR-010 explicitly forbids public document upload/download APIs in this milestone, while `tasks.md` T021 mandates the monetary precision serializer.
* **Rationale:** Invents speculative document vault serializers while omitting the mandatory monetary precision serialization field.
* **AI Suggestion:** PROPOSE FIX
* **Justification:** Prunes dead YAGNI serializers and aligns the plan with the monetary precision requirements in `spec.md` and `tasks.md`.
* **Proposed Edit:**
  * Location: Line 90 of `plan.md`
  * Change: Replace `# HealthCheck & DocumentVault serializers` with `# HealthCheck & Monetary precision serializers`.

---

### 6. Constitution Principle VII Numbering Collision [`egm-style`] - Severity: Blocker
* **Affected Scope:** [plan.md#L50](specs/001-core-infrastructure/plan.md#L50)
* **Discrepancy Description:** Line 50 lists `- **Principle VI (Modular Monolith & Clean Architecture)**: **PASS**`, duplicating Roman numeral `VI` used in Line 49 for `Bilingual RTL-Ready UX`.
* **Rationale:** Breaks traceability against `.specify/memory/constitution.md#L41` where Modular Monolith is Principle VII.
* **AI Suggestion:** PROPOSE FIX
* **Justification:** Objective typographical and structural correction.
* **Proposed Edit:**
  * Location: Line 50 of `plan.md`
  * Change: Replace `Principle VI (Modular Monolith...` with `- **Principle VII (Modular Monolith & Clean Architecture)**: **PASS**`.

---

### 7. Premature Frontend / Node Toolchain in Pure Backend Milestone [`egm-zoom-out` / `egm-comprehension`] - Severity: Major
* **Affected Scope:** [plan.md#L13](specs/001-core-infrastructure/plan.md#L13), [plan.md#L19](specs/001-core-infrastructure/plan.md#L19), [plan.md#L71-L72](specs/001-core-infrastructure/plan.md#L71-L72)
* **Discrepancy Description:** Mandates Node.js runtime, ESLint, Vitest, and Playwright in Technical Context and `.github/workflows/ci.yml` when the repository is backend-only with no `frontend/` directory or `package.json`.
* **Rationale:** Executing Vitest/ESLint in CI without a `package.json` causes build failure or creates dead configuration.
* **AI Suggestion:** PROPOSE FIX
* **Justification:** Reconcile CI quality gates to Python tooling (`ruff`, `pytest`) for this feature branch, noting frontend test runners as external to the backend repository.
* **Proposed Edit:**
  * Location: Lines 13, 19, 72 of `plan.md`
  * Change: Update Technical Context Testing to `pytest` and `ruff` for backend scope, and update line 72 to `# GitHub Actions: Ruff linting and pytest test execution`.

---

### 8. File Tree Action Markers and Missing Core Modules [`egm-implementation-readiness` / `egm-codebase-details` / `egm-style`] - Severity: Major
* **Affected Scope:** [plan.md#L67-L117](specs/001-core-infrastructure/plan.md#L67-L117)
* **Discrepancy Description:** The file tree lacks action markers (`[CREATE]`, `[MODIFY]`), and omits critical files mandated by `tasks.md`: `backend/pyproject.toml`, `backend/common/validators.py`, `backend/common/migrations/`, and `backend/tests/`.
* **Rationale:** Missing file paths in the plan boundary break automated allowlists and create ambiguity for implementers.
* **AI Suggestion:** PROPOSE FIX
* **Justification:** Update the file tree to include explicit `[CREATE]` markers and incorporate all omitted deliverable paths.
* **Proposed Edit:**
  * Location: Lines 67–117 of `plan.md`
  * Change: Add `pyproject.toml`, `validators.py`, `migrations/`, and `tests/` with `[CREATE]` tags.

---

### 9. Orphaned Clean Architecture Tree `backend/core/` [`egm-implementation-readiness` / `egm-zoom-out`] - Severity: Major
* **Affected Scope:** [plan.md#L92-L96](specs/001-core-infrastructure/plan.md#L92-L96)
* **Discrepancy Description:** `backend/core/` declares empty subpackages (`domain/`, `application/`, `infrastructure/`), but no tasks in `tasks.md` populate them.
* **Rationale:** Unimplemented directory skeletons without code or task allocation cause confusion.
* **AI Suggestion:** PROPOSE FIX
* **Justification:** Explicitly clarify that `backend/core/` is forward-looking scaffolding initialized with empty `__init__.py` files and domain base exceptions, while common cross-cutting infrastructure resides in `backend/common/`.
* **Proposed Edit:**
  * Location: Lines 92–96 of `plan.md`
  * Change: Annotate `backend/core/` as `# Core bounded context (scaffolding: base exceptions & value objects)`.

---

### 10. In-Database Error Logging Failure Coupling [`egm-inventive-catalyst` / `egm-design`] - Severity: Major
* **Affected Scope:** [plan.md#L9](specs/001-core-infrastructure/plan.md#L9), [plan.md#L35](specs/001-core-infrastructure/plan.md#L35), [plan.md#L48](specs/001-core-infrastructure/plan.md#L48), [plan.md#L88](specs/001-core-infrastructure/plan.md#L88)
* **Discrepancy Description:** Logging errors exclusively to PostgreSQL causes recursive crashes or lost diagnostics when PostgreSQL or PgBouncer is down.
* **Rationale:** Unmitigated cascading failure mode.
* **AI Suggestion:** PROPOSE FIX
* **Justification:** Specify that `PostgreSQLLogHandler` must catch all database connection/execution exceptions and immediately emit structured JSON to `sys.stderr`, captured by Docker's logging driver.
* **Proposed Edit:**
  * Location: Add to Constraints and Technical Context in `plan.md`.
  * Change: Explicitly document the dual-sink fallback: database write failure automatically falls back to `stderr` structured JSON output.

---

### 11. PgBouncer Transaction-Mode Pooling Safeguards [`egm-design`] - Severity: Major
* **Affected Scope:** [plan.md#L9](specs/001-core-infrastructure/plan.md#L9), [plan.md#L15](specs/001-core-infrastructure/plan.md#L15), [plan.md#L31](specs/001-core-infrastructure/plan.md#L31)
* **Discrepancy Description:** PgBouncer transaction mode (`pool_mode = transaction`) resets server connections after every transaction, which can break server-side cursors and prepared statements.
* **Rationale:** Hidden runtime instability if Django is not properly configured for transaction pooling.
* **AI Suggestion:** PROPOSE FIX
* **Justification:** Add explicit configuration constraints in `plan.md` requiring Django database settings to disable server-side cursors (`DISABLE_SERVER_SIDE_CURSORS = True`) and set `prepare_threshold: 0`.
* **Proposed Edit:**
  * Location: Section `Constraints` in `plan.md`
  * Change: Document PgBouncer transaction-mode operational settings.

---

### 12. Single-VPS Off-Volume Backup Durability Scope [`egm-comprehension` / `egm-design`] - Severity: Major
* **Affected Scope:** [plan.md#L9](specs/001-core-infrastructure/plan.md#L9), [plan.md#L28](specs/001-core-infrastructure/plan.md#L28), [plan.md#L34-L36](specs/001-core-infrastructure/plan.md#L34-L36)
* **Discrepancy Description:** Reviewers noted that storing backups in a host directory outside Docker volumes protects against container volume loss, but does not provide off-site disaster recovery if the single VPS host fails.
* **Rationale:** Clarifying the exact failure domain avoids false durability assumptions.
* **AI Suggestion:** PROPOSE FIX
* **Justification:** Clarify that local off-volume backups satisfy Constitution Principle I by isolating backups from Docker volume lifecycles on the VPS with RTO < 15m; external off-site backup transport is documented as an out-of-scope operational concern.
* **Proposed Edit:**
  * Location: Section `Constraints` in `plan.md`
  * Change: State clearly that "off-volume" denotes a dedicated host directory mounted into the backup runner, protecting against container/volume corruption; off-host transport is out-of-scope for this local milestone.

---

### 13. Health Check Latency SLA vs Multi-Hop Network Targets [`egm-design` / `egm-zoom-out`] - Severity: Major
* **Affected Scope:** [plan.md#L26](specs/001-core-infrastructure/plan.md#L26)
* **Discrepancy Description:** Setting a strict `< 20ms` SLA on `/api/health/` when traversing Nginx, Gunicorn, PgBouncer, Postgres, and Redis is unrealistic under concurrency, while `spec.md` clarifies latency > 20ms does not fail the check.
* **Rationale:** Misaligns performance target with specification failure criteria.
* **AI Suggestion:** PROPOSE FIX
* **Justification:** Reclassify `< 20ms` as a P95 target under warm connections, reiterating that latency exceeding 20ms does not fail the health check.
* **Proposed Edit:**
  * Location: Section `Performance Goals` in `plan.md`
  * Change: Update line 26 to `- `/api/health/` response P95 < 20ms under warm connections (latency > 20ms does not fail the check)`.

---

### 14. Health Check Probing Segmentation & Background Cache Heartbeat [`egm-inventive-catalyst`] - Severity: Major
* **Affected Scope:** [plan.md#L25-L26](specs/001-core-infrastructure/plan.md#L25-L26)
* **Discrepancy Description:** Inventive Catalyst proposed splitting health checks into `/live/` and `/ready/` with a background Celery/thread cache-aside heartbeat.
* **Rationale:** Premature optimization. `spec.md` FR-005 defines a single `/api/health/` endpoint.
* **AI Suggestion:** CONTEST
* **Justification:** Per `spec.md` FR-005 and the Stage 8 Intermediate Zoom Out evaluation, direct lightweight queries (`SELECT 1;` and `redis.ping()`) within a single view are completely sufficient and introduce zero thread/cache failure complexity.
* **Proposed Edit:**
  * Location: N/A
  * Change: None. Contested as unnecessary premature complexity.

---

### 15. Parallel Multi-Threaded Directory Dumps (`-F d -j`) [`egm-inventive-catalyst`] - Severity: Nit
* **Affected Scope:** [plan.md#L110-L111](specs/001-core-infrastructure/plan.md#L110-L111)
* **Discrepancy Description:** Proposing directory-format parallel dumps instead of standard compressed SQL text dumps.
* **Rationale:** Unwarranted complexity for Day-1 small databases.
* **AI Suggestion:** DECLINE
* **Justification:** Standard compressed single-file `.sql.gz` dumps are simpler to rotate and script. Parallel directory archives can be adopted when database size warrants it.
* **Proposed Edit:**
  * Location: N/A
  * Change: None. Retain standard compressed dump scripts.

---

### 16. Technical Copy & Formatting Nits [`egm-style`] - Severity: Nit
* **Affected Scope:** [plan.md#L9](specs/001-core-infrastructure/plan.md#L9), [plan.md#L17](specs/001-core-infrastructure/plan.md#L17), [plan.md#L44](specs/001-core-infrastructure/plan.md#L44), [plan.md#L114](specs/001-core-infrastructure/plan.md#L114), [plan.md#L121-L125](specs/001-core-infrastructure/plan.md#L121-L125)
* **Discrepancy Description:** Inconsistent SQL casing (`numeric(10, 2)` vs `NUMERIC(10, 2)`), "Document Vault" metaphor, `celery` vs `celery_worker` service naming, and unremoved template directive in Complexity Tracking.
* **Rationale:** Polish and precision improvements.
* **AI Suggestion:** PROPOSE FIX
* **Justification:** Straightforward editorial calibration.
* **Proposed Edit:**
  * Location: Lines 9, 17, 44, 114, 121–125
  * Change: Standardize on `NUMERIC(10, 2)`, `celery_worker`, remove "Document Vault" jargon in favor of "binary document storage", and clean up the Complexity Tracking section.
