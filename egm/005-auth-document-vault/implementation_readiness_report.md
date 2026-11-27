# Goldfish Implementation Readiness Review Report (Stage 9)

**Target:** `specs/005-auth-document-vault/plan.md` (`DetailedRange`: Lines 91..174)

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-implementation-readiness` | completed |
| `egm-codebase-details` | completed |
| `egm-style` | completed |

---

## Prioritized Findings (Blockers -> Major -> Nits)

### 1. Duplicate & Conflicting Document Vault Models (`DocumentVaultRecord` vs `StudentDocument`) - Severity: Blocker
* **Reviewer Lens:** `egm-codebase-details`
* **Affected Scope:** Line 125 (`Project Structure > Source Code`) vs `backend/common/models.py:71-129`
* **Discrepancy Description**: The codebase already contains an active production model `DocumentVaultRecord` in `backend/common/models.py` mapped to table `common_document_vault` with `bytea` storage (`file_data`), check constraints (`chk_doc_vault_size`, `chk_doc_vault_mime`), and document category enums. Line 125 proposes creating a new ORM model `StudentDocument` in `backend/authentication/infrastructure/models.py` (which `data-model.md` maps to table `authentication_student_document` with different column names: `category` vs `document_type`, `user_id` vs `student_id`). The plan fails to acknowledge `DocumentVaultRecord` or specify whether it is being deprecated, replaced, or migrated.
* **Finding & Guidance**: Reconcile schema duplication immediately. Either extend and reuse `common.models.DocumentVaultRecord` by adding a foreign key to `AUTH_USER_MODEL`, or explicitly document the formal deprecation and migration path from `common.DocumentVaultRecord` to `authentication.StudentDocument`.

---

### 2. Contradiction with Existing Frontend i18n Architecture - Severity: Blocker
* **Reviewer Lens:** `egm-codebase-details`
* **Affected Scope:** Lines 158–163 (`Project Structure > Source Code`) vs `frontend/src/i18n/index.ts:1-12` and `frontend/tests/unit/i18n-audit.test.ts`
* **Discrepancy Description**: Lines 158–163 propose creating isolated translation files `frontend/src/i18n/locales/{en,ar}/auth.json`. However, the existing frontend i18n loader (`frontend/src/i18n/index.ts`) does not load modular namespaces or scan `src/i18n/locales/`. It statically imports `frontend/src/locales/{en,ar}/translation.json`, and `frontend/tests/unit/i18n-audit.test.ts` enforces 100% key parity directly between those two files. Furthermore, `tasks.md` (T004) targets `frontend/src/locales/{en,ar}/translation.json`, directly contradicting `plan.md`.
* **Finding & Guidance**: Update `plan.md` to target `frontend/src/locales/{en,ar}/translation.json` under the `auth` namespace key, aligning with the real frontend loader and passing existing unit tests.

---

### 3. Absence of Execution Phasing, Rollout Sequence & Checkpoints - Severity: Blocker
* **Reviewer Lens:** `egm-implementation-readiness`
* **Affected Scope:** Lines 91–174 (`Project Structure`, `Complexity Tracking`)
* **Discrepancy Description**: Lines 91–174 contain only a static ASCII file tree and a single-sentence complexity assertion. There is no implementation phase breakdown, dependency ordering, migration rollout strategy, or verification checkpoints anywhere in `plan.md`. An implementer reading `plan.md` has no guidance on how the system should be constructed incrementally or what criteria define a stable milestone.
* **Finding & Guidance**: Incorporate an execution roadmap detailing incremental phases (Phase 1: Foundational Setup & Custom User Model; Phase 2: Database Session Authentication & Redis Rate Limiting; Phase 3: Celery Email Verification & Recovery; Phase 4: Document Vault & Nginx Buffering; Phase 5: Student Profile & Account Deletion), with clear exit criteria and verification commands.

---

### 4. Zero-Decision Rule Violations & Missing Concrete Logic Changes - Severity: Blocker
* **Reviewer Lens:** `egm-implementation-readiness`
* **Affected Scope:** Lines 110–168 (`backend/authentication/` and `frontend/src/`)
* **Discrepancy Description**: The file tree provides only single-phrase summaries (e.g. `use_cases.py # Register, Login...`, `serializers.py # DRF serializers...`). Critical implementation decisions are left unstated:
  - DTO schemas and dataclass attributes in `dto.py` are undefined.
  - Required Django session settings (`SESSION_ENGINE`, `SESSION_COOKIE_AGE`, `SESSION_COOKIE_HTTPONLY`, `SESSION_COOKIE_SECURE`, `SESSION_COOKIE_SAMESITE`) are not enumerated in `settings.py`.
  - Service method signatures, expected exceptions, and DRF error response formats are omitted.
* **Finding & Guidance**: Expand the file inventory to provide actionable implementation steps for each file: exact class/function signatures, input/output structures, specific Django settings keys, and explicit cross-references to `data-model.md` and `auth-api.json`.

---

### 5. Structural Discrepancies Between `plan.md` and `tasks.md` - Severity: Major
* **Reviewer Lens:** `egm-implementation-readiness`
* **Affected Scope:** Lines 117–168 vs `specs/005-auth-document-vault/tasks.md`
* **Discrepancy Description**: Direct contradictions exist between the file paths in `plan.md` and `tasks.md`:
  1. *Use Cases*: `plan.md` places all use cases in a monolithic `use_cases.py`, whereas `tasks.md` splits them into `use_cases.py` (T016), `password_reset_use_cases.py` (T023), `document_use_cases.py` (T028), and `profile_use_cases.py` (T033).
  2. *Document Vault UI*: `plan.md` lists `pages/DocumentVaultPage.tsx`, whereas `tasks.md` (T030) specifies `components/profile/DocumentVaultView.tsx` embedded in `ProfilePage.tsx`.
  3. *Missing Infrastructure*: `docker/nginx/nginx.conf` (T036), `authentication/infrastructure/logging.py` (T037), `frontend/src/types/auth.ts` (T003), and `frontend/src/components/layout/Header.tsx` (T020) exist in `tasks.md` but are omitted from `plan.md`.
* **Finding & Guidance**: Align the `Project Structure` tree in `plan.md` with `tasks.md` so that file paths and modular decomposition match 1:1.

---

### 6. Missing Scope in URL Routing (`/api/v1/profile/` Omitted) - Severity: Major
* **Reviewer Lens:** `egm-codebase-details`
* **Affected Scope:** Lines 114, 133 vs `contracts/auth-api.json:341-480`
* **Discrepancy Description**: Line 114 specifies `urls.py # Mount /api/v1/auth/ and /api/v1/documents/`. However, OpenAPI contract `contracts/auth-api.json` and User Story 4 in `spec.md` define an entire endpoint tree under `/api/v1/profile/` (`update/`, `request-email-change/`, `confirm-email-change/`, `delete/`). Omitting `/api/v1/profile/` leaves profile management and account deletion unreachable.
* **Finding & Guidance**: Explicitly mount `/api/v1/profile/` in `backend/config/urls.py` and map profile views in `authentication/infrastructure/urls.py`.

---

### 7. Missing File Operation Actions (`[CREATE]`, `[MODIFY]`, `[DELETE]`) in Repository Layout - Severity: Major
* **Reviewer Lens:** `egm-codebase-details`
* **Affected Scope:** Lines 110–168 (`Project Structure > Source Code`)
* **Discrepancy Description**: The source tree mixes existing files (`settings.py`, `urls.py`) with new files without tagging each entry with `[CREATE]`, `[MODIFY]`, or `[DELETE]`. Per the target standard, every entry must explicitly indicate its modification action to prevent ambiguity during execution.
* **Finding & Guidance**: Annotate every file path in the tree with its explicit operation (`[CREATE]`, `[MODIFY]`).

---

### 8. Complete Omission of Test Plan & Concrete Assertions - Severity: Major
* **Reviewer Lens:** `egm-implementation-readiness`, `egm-codebase-details`
* **Affected Scope:** Lines 136–140, 164–168 (`backend/tests/`, `frontend/tests/`)
* **Discrepancy Description**: Test files are listed merely by name without test cases, fixtures, or assertions. Shared test infrastructure (such as mock Redis resets, session test clients, and dummy file byte generators in `conftest.py`) is completely neglected.
* **Finding & Guidance**: Add a dedicated Test Plan section in `plan.md` mapping test files to concrete verification scenarios: rate-limit headers (`Retry-After`), magic-byte polyglot rejection, document multi-tenancy authorization (`HTTP 403`), and database order retention (`Order.user_id = NULL`).

---

### 9. Internal Factual Contradiction in Complexity Tracking - Severity: Major
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** Lines 172–174 (`## Complexity Tracking`)
* **Discrepancy Description**: Line 174 claims technical selections only implement Principles I, II, III, and VII, directly contradicting lines 60–88, which explicitly evaluate and pass Principles I through VII (including Principle IV for financial compliance, Principle V for secret hygiene, and Principle VI for bilingual RTL design).
* **Finding & Guidance**: Calibrate the text to: `None. All architectural selections adhere strictly to Constitution Principles I through VII with zero constitutional violations or unapproved complexity.`

---

### 10. Missing Mandatory `Structure Decision` Clause - Severity: Major
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** Lines 168–171
* **Discrepancy Description**: The standard Spec-Kit plan template mandates an explicit `**Structure Decision**` clause immediately following the source code tree to record the architectural layout rationale. The text skips this clause entirely.
* **Finding & Guidance**: Insert the required `**Structure Decision**` clause documenting why the standalone React SPA + Django Clean Architecture modular monolith layout was chosen.

---

### 11. Omission of Root Specification (`spec.md`) in Documentation Manifest - Severity: Major
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** Lines 93–106 (`### Documentation (this feature)`)
* **Discrepancy Description**: The feature documentation tree lists downstream artifacts (`plan.md`, `research.md`, `data-model.md`, `quickstart.md`, `contracts/auth-api.json`, `checklists/requirements.md`, `tasks.md`), but omits the root requirement document `spec.md`.
* **Finding & Guidance**: Add `spec.md` to the documentation tree.

---

### 12. Monolithic Test Path vs Bounded Context Collocation - Severity: Nit
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** Lines 136–140 (`backend/tests/`)
* **Discrepancy Description**: The layout places backend tests under top-level `backend/tests/` rather than collocating them within the bounded context (`backend/authentication/tests/`), which deviates from the self-contained module pattern.
* **Finding & Guidance**: Either collocate tests under `backend/authentication/tests/` or document why central integration tests under `backend/tests/` were retained.

---

### 13. Comment Formatting Alignment - Severity: Nit
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** Line 127
* **Discrepancy Description**: Ragged `#` delimiter on line 127 misaligned by one column relative to adjacent lines.
* **Finding & Guidance**: Align the comment delimiter across all tree entries.
