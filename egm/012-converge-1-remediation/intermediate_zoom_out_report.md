# Stage 8: Intermediate Zoom Out Review Report

**Target Document**: `specs/012-converge-1-remediation/plan.md` (Lines 1–105)
**Reviewer**: `egm-zoom-out`
**Standard Applied**: `zoom-out-standard.md`
**Prior Reference**: `egm/012-converge-1-remediation/zoom_out_report.md`

---

**Overall Assessment**: `plan.md` passes Context Sufficiency, Anti-Weeds (altitude control), and YAGNI/Simplicity checks. It introduces no new database tables, external services, or speculative abstractions, and actively simplifies the codebase by removing two dead backend modules and three drifting API alias routes. However, reviewing `plan.md` against the full spec suite (`spec.md`, `research.md`, `data-model.md`, `contracts/remediation-api.md`, `tasks.md`) surfaces 1 unresolved Major finding from Stage 5 and 2 Nits (1 new cross-artifact data-flow gap, 1 unresolved Stage 5 reuse note).

### Finding 1 (Unresolved from Stage 5)
- **Severity**: Major
- **Affected Scope**: `Summary` (line 10), `Constitution Check` (lines 29, 35), `Project Structure` (`backend/authentication/application/document_use_cases.py`, line 62); also reflected in `research.md` §1, `data-model.md` §2, and `tasks.md` T005.
- **Simplicity Rationale**: `spec.md` (Clarifications, Edge Cases, `FR-002`, `SC-001`) requires that overlapping in-flight uploads from the same verified student never persist more than 20 files or 50 MB. `plan.md` still only specifies Django ORM quota checks in `document_use_cases.py` without naming the transactional concurrency boundary (e.g., `transaction.atomic()` + `select_for_update()` on the owning `StudentUser` row in PostgreSQL). Without this native PostgreSQL serialization boundary, the design risks a TOCTOU race condition that patches sequential uploads without solving the root concurrency requirement.

### Finding 2 (New Cross-Artifact Data-Flow Gap)
- **Severity**: Nit
- **Affected Scope**: `Summary` (line 11) & `Project Structure` (`frontend/src/pages/contact/`, line 85; `frontend/src/pages/ServicesPage.tsx`, line 91); also reflected in `tasks.md` T010 & T021.
- **Simplicity Rationale**: `spec.md` (Clarifications, Edge Cases, `FR-011`) and `contracts/remediation-api.md` (§5) specify that non-education CTAs on `ServicesPage` navigate to `/:lang/contact?sector=<slug>` **for display only** on the Contact page, without sending or storing that query parameter in the inquiry API. `plan.md` (and `tasks.md` T010) omits `FR-011` from `frontend/src/pages/contact/`, leaving the receiving end of that data flow unaddressed (risking either a dead query parameter or accidental coupling to the inquiry API payload).

### Finding 3 (Unresolved from Stage 5)
- **Severity**: Nit
- **Affected Scope**: `Project Structure` (`frontend/src/pages/auth/`, `frontend/src/pages/contact/`, `frontend/src/pages/PartnershipsPage.tsx`, lines 82–90); also reflected in `tasks.md` T010–T013.
- **Simplicity Rationale**: `plan.md` duplicates identical WCAG 2.1 AA form wiring (`id`/`htmlFor`, `name`, `aria-invalid`, `aria-describedby`) and localized Zod v4 error rendering across four separate page files without referencing reuse of an existing shared form/input component in `frontend/src/components/`. Extending a shared primitive (if present) minimizes code and prevents future drift.
