# Stage 5: Initial Zoom Out Review Report

**Target Document**: `specs/012-converge-1-remediation/plan.md` (Lines 1–105)
**Reviewers**: `egm-zoom-out`, `egm-inventive-catalyst`
**Standard Applied**: `zoom-out-standard.md`

---

## 1. Zoom Out Review (`egm-zoom-out`)

**Overall Assessment**: `plan.md` passes Context Sufficiency, Anti-Weeds, and YAGNI/Simplicity checks. It introduces no new database tables, external services, or speculative abstractions, stays at an appropriate architectural altitude, and actively reduces complexity by deleting dead modules and drifting API aliases. Two findings are flagged below (1 Major, 1 Nit).

### Finding 1
- **Severity**: Major
- **Affected Scope**: `Summary` (line 10) & `Project Structure` (`backend/authentication/application/document_use_cases.py`, line 62)
- **Simplicity Rationale**: `spec.md` (FR-002, SC-001, and Clarifications) explicitly requires that overlapping in-flight uploads from the same verified student never persist more than 20 files or 50 MB. `plan.md` (as well as `research.md` and `data-model.md`) only states that quotas are enforced via Django ORM in `document_use_cases.py`, without specifying the transactional concurrency boundary (e.g., serializing per-student uploads via `transaction.atomic()` + `select_for_update()` on the student row in PostgreSQL). Without explicitly defining this simple, native PostgreSQL locking mechanism in the plan, the implementation risks a naive check-then-insert TOCTOU race condition that patches the sequential symptom without solving the root concurrency requirement.

### Finding 2
- **Severity**: Nit
- **Affected Scope**: `Project Structure` (`frontend/src/pages/auth/`, `frontend/src/pages/contact/`, `frontend/src/pages/PartnershipsPage.tsx`, lines 82–90)
- **Simplicity Rationale**: The plan applies identical WCAG 2.1 AA form wiring (`id`/`htmlFor`, `name`, `aria-invalid`, `aria-describedby`) and localized Zod v4 error rendering across four separate form pages without noting reuse of any existing shared form/input component in `frontend/src/components/`. If a shared form field primitive already exists, extending it once rather than duplicating accessibility attributes across four pages will minimize code and prevent future drift.

---

## 2. Inventive Catalyst Review (`egm-inventive-catalyst`)

### Finding 1
- **Severity**: Major
- **Affected Scope**: Document Vault Per-Student Quotas (`plan.md` Summary & Constitution Check; `research.md` §1; `data-model.md` §2; `tasks.md` T005)
- **False Compromise**: `research.md` §1 frames quota enforcement as a binary trade-off between **application-layer Django ORM checks** (clean, unit-testable, structured `400` API error codes) and **database triggers** (atomic, rejected as opaque and harder to test). By choosing plain application-layer `count`/`sum` checks without a concurrency serialization mechanism, the design accepts a TOCTOU race window where two overlapping uploads from the same verified student (explicitly required to be bounded in `spec.md` FR-002 & Edge Cases) can both read `count = 19` or `sum = 48 MB` and both persist, violating the 20-file / 50 MB invariant.
- **Proposed Resolution**: **Preliminary Action + Intermediary (Per-Student Row-Level Lock via Domain Port)** — Keep the quota business rules and structured error codes in `document_use_cases.py`, but serialize concurrent uploads per student by acquiring a PostgreSQL row-level lock on the owning `StudentUser` row (`select_for_update()`) inside `transaction.atomic()` before running the `count`/`sum` aggregate check and inserting the `StudentDocument` row. Expose this behind a Clean Architecture repository/unit-of-work port method (e.g., `lock_student_for_upload(student_id)`) so domain/application unit tests remain pure and fast while production PostgreSQL guarantees strict per-student serialization with zero cross-student contention.
- **Secondary Liabilities**: Holds a row-level lock on the uploading student's `StudentUser` row for the duration of the `bytea` insert transaction (up to 5 MB payload write), briefly serializing concurrent profile mutations or simultaneous uploads for that single student; requires transaction-scoped pooling compatibility with PgBouncer and sensible statement/lock timeouts.

### Finding 2
- **Severity**: Nit
- **Affected Scope**: Localized Zod v4 Form Validation (`plan.md` Summary; `research.md` §2; `tasks.md` T010–T013)
- **False Compromise**: `research.md` §2 rejects a global Zod error map in favor of per-field `react-i18next` keys because field-specific hints (phone format, 12-char passphrase) need explicit keys. Treating these as mutually exclusive leaves future or unmapped Zod validation paths (e.g., unexpected `invalid_type` or schema additions in `Specify-11`/`Specify-12`) vulnerable to leaking raw English Zod v4 strings.
- **Proposed Resolution**: **Beforehand Cushioning (Layered Global Fallback Error Map + Explicit Field Keys)** — Retain explicit field-level `react-i18next` keys for all known field rules, and register a lightweight global Zod fallback error map that translates any unmapped validation code into a localized generic validation message. This preserves tailored UX while structurally guaranteeing `SC-002` (zero raw technical validation strings).
- **Secondary Liabilities**: Minor indirection in Zod error resolution (developers must remember that field-level messages override the global fallback map) and one additional shared i18n initialization hook to maintain.
