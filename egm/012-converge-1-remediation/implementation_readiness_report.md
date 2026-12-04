# Stage 9: Implementation Readiness Test Report

**Target Document**: `specs/012-converge-1-remediation/plan.md` (Lines 1–105)
**Reviewers**: `egm-implementation-readiness`, `egm-codebase-details`, `egm-style`
**Standard Applied**: `implementation-readiness-standard.md`

---

## 1. Implementation Readiness Review (`egm-implementation-readiness`)

**Verdict**: **FAIL** — `plan.md` does not meet the `implementation-readiness-standard.md` bar (Zero-Decision Rule, explicit File Boundary, Phasing & Checkpoints, Actionable Steps, and Test Plan).

### Finding 1 — Blocker: Non-Explicit File Boundary (Directories & Ambiguous Paths)
- **Affected Scope**: `plan.md` lines 56–99 (`Project Structure → Source Code`)
- **Finding & Guidance**: Multiple entries in the source tree are directory paths or ambiguous placeholders rather than exact repository-relative file paths suitable for a Phase 5 write allowlist:
  - `backend/tests/` (line 77)
  - `frontend/src/locales/` (line 81)
  - `frontend/src/components/` (line 82)
  - `frontend/src/pages/auth/` (line 84)
  - `frontend/src/pages/contact/` (line 85)
  - `frontend/src/App.tsx / routes` (line 92)
  - `docker/nginx/` (line 94)
  Replace every directory/placeholder with the exact list of files to be created, modified, or deleted (including exact test files, locale JSON/TS files, component filenames, and Nginx config filenames).

### Finding 2 — Blocker: Missing Concurrency Control Design for Overlapping Document Uploads (`FR-002`)
- **Affected Scope**: `plan.md` lines 10, 62 (`backend/authentication/application/document_use_cases.py`); `spec.md` lines 23, 106, 114, 138; `tasks.md` T005
- **Finding & Guidance**: `spec.md` explicitly requires that overlapping uploads from the same verified student must never persist more than 20 files or 50 MB (`SC-001`). Neither `plan.md` nor `research.md`/`data-model.md` specifies the concurrency mechanism. A plain ORM `count()`/`sum()` check will race under concurrent requests. Pre-determine and document the exact locking strategy (e.g., wrapping the quota check and insert in `transaction.atomic()` with `select_for_update()` on the student's `StudentUser` row inside the repository port/adapter) so the implementer does not have to make an architectural decision.

### Finding 3 — Blocker: Missing Phasing/Checkpoints, Per-File Actionable Steps, and Test Plan in `plan.md`
- **Affected Scope**: `plan.md` lines 1–105
- **Finding & Guidance**: `plan.md` contains only a high-level summary, technical context, constitution check, and file tree. It omits:
  1. **Phasing & Checkpoints** (incremental buildable/testable phases).
  2. **Actionable Steps** per file (exact logic changes, data transformations, and API updates).
  3. **Test Plan** enumerating specific happy-path and edge-case test cases (e.g., concurrent upload race test for `FR-002`, exact 5 MB / 50 MB / 20-file boundaries, `full_name` 2–150 char boundaries, `/:lang/catalog?ref=home` query-dropping redirect, and offline `/contact` & `/courses` states) mapped to exact test files.

### Finding 4 — Major: Unspecified Design Choices & Contract Drift
- **Affected Scope**: `plan.md` lines 10–11, 63–65, 73, 85, 91–92; `data-model.md` lines 16, 38; `contracts/remediation-api.md` lines 32, 41–43, 61
- **Finding & Guidance**:
  - **`full_name` bounds (`FR-005`)**: `spec.md` (lines 24, 117) requires 2–150 characters, but `data-model.md` (line 16) and `contracts/remediation-api.md` (line 32) only state "non-empty string". Specify trimmed `min_length=2, max_length=150` consistently in both the DRF serializer and frontend Zod schema.
  - **Contact API path & field persistence (`FR-004`)**: `contracts/remediation-api.md` (lines 41–43) uses hedged phrasing (`POST /api/v1/inquiries/contact/ (or existing contact endpoint)` and `service_interest / category` as `null`, `""`, or `"general-inquiry"`). Specify the exact endpoint path, exact request field name, and exact persisted DB value when the fallback is used.
  - **ServicesPage non-education imagery & `?sector=<slug>` display (`FR-011`)**: `plan.md` (line 91) and `tasks.md` (T021) do not specify the exact non-education sector slugs, the exact replacement image assets/paths, or how `ContactPage.tsx` renders the `?sector=<slug>` display-only context while excluding it from the inquiry API payload (`spec.md` line 123).
  - **Catalog redirect component (`FR-007`)**: `plan.md` (line 92) does not specify the exact redirect component/route pattern to read `:lang` from params and redirect `/:lang/catalog` (with or without trailing slash/query string) to `/:lang/courses` while dropping `location.search`.

---

## 2. Codebase Details Audit (`egm-codebase-details`)

### Finding 1 — Blocker: Wrong Target File for FR-004 (`General Inquiry` Fallback)
- **Affected Scope**: `plan.md` line 73 (`backend/inquiries/infrastructure/api.py # FR-004 (General Inquiry fallback)`) vs. `backend/inquiries/application/submit_inquiry.py` lines 28–30.
- **Discrepancy Description & Rationale**: `plan.md` maps FR-004 (`"General Inquiry"` fallback on Contact API) exclusively to `backend/inquiries/infrastructure/api.py` and omits `backend/inquiries/application/submit_inquiry.py`. In the actual codebase, `ContactView.post()` in `api.py` performs no `serviceInterest` validation and delegates directly to `inquiries.application.submit_inquiry.submit()`, where `if service_interest not in slugs:` (lines 28–30) enforces the published-category check. Implementing FR-004 requires modifying `backend/inquiries/application/submit_inquiry.py` (which is also required to uphold Constitution Principle VII Clean Architecture).

### Finding 2 — Major: Missing Explicit File Operations & Broad Directory Paths
- **Affected Scope**: `plan.md` lines 58–99 (`### Source Code (repository root)`).
- **Discrepancy Description & Rationale**: File operations (`Create`, `Modify`, `Delete`) are not explicitly marked for each listed path (only lines 70 and 74 are tagged `DELETE`). Multiple entries are broad directories rather than exact repository-relative file paths (`backend/tests/`, `frontend/src/locales/`, `frontend/src/components/`, `frontend/src/pages/auth/`, `frontend/src/pages/contact/`, `docker/nginx/`).

### Finding 3 — Major: Imprecise Routing File Reference (`App.tsx / routes` vs `routes/index.tsx`)
- **Affected Scope**: `plan.md` line 92 (`frontend/src/App.tsx / routes # FR-007 (/:lang/catalog redirect)`) vs. `frontend/src/routes/index.tsx`.
- **Discrepancy Description & Rationale**: `plan.md` cites `frontend/src/App.tsx / routes` instead of the exact file `frontend/src/routes/index.tsx`. In the repository, `App.tsx` only mounts `<AppRoutes />`, while all `<Route>` definitions and the `<RouteFallback>` `<Suspense>` spinner (`role="status" aria-live="polite"`, lines 47–51) live in `frontend/src/routes/index.tsx`.

### Finding 4 — Major: Missing Phasing, Actionable Steps, and Test Plan
- **Affected Scope**: `plan.md` lines 1–105 (entire document).
- **Discrepancy Description & Rationale**: Against the Implementation Readiness Standard, `plan.md` lacks **Phasing & Checkpoints**, **Actionable Steps**, and a **Test Plan**.

### Verified Accurate References
All other concrete file paths cited in `plan.md` exist in the repository: `backend/authentication/application/document_use_cases.py`, `backend/authentication/application/use_cases.py`, `backend/authentication/infrastructure/serializers.py`, `backend/authentication/infrastructure/urls.py` (contains the three drifting profile alias routes on lines 48–58), `backend/authentication/infrastructure/views.py`, `backend/catalog/infrastructure/pagination.py`, `backend/inquiries/infrastructure/sitemap_view.py`, `backend/config/settings.py`, `frontend/src/pages/CatalogPage.tsx`, `frontend/src/pages/CheckoutPage.tsx`, `frontend/src/pages/HomePage.tsx`, `frontend/src/pages/NotFoundPage.tsx`, `frontend/src/pages/PartnershipsPage.tsx`, `frontend/src/pages/ServicesPage.tsx`, `.env.example`, `Docs/Launch-Sys.md`, and `Docs/analysis/openapi.yaml`.

---

## 3. Style Copy Editor (`egm-style`)

- **Major (Line 21)**: "Zero regression in existing API/SPA latency" is uncalibrated (no benchmark or measurement method defined).
- **Nit (Lines 10–11)**: Inconsistent terminology ("drifting profile alias routes" vs. "duplicate aliases"); vague "Bilingual Polish" heading and 55-word overloaded sentence.
- **Nit (Line 30)**: Subjective/buzzword phrasing ("hardened with user-friendly localized fallbacks").
- **Nit (Lines 33, 37)**: Synonym redundancy ("Configuration parity aligned", "comply with Principles I–VII with zero violations").
