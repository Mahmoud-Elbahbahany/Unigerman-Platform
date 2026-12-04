# Consolidated EGM Review Report: `specs/012-converge-1-remediation/plan.md`

**Target Document**: `specs/012-converge-1-remediation/plan.md` (Lines 1–105, evaluated as full file — no `## Detailed Implementation Plan` split boundary present)
**Execution Mode**: Uninterrupted Full Flow (Stages 5, 6, 7, 8, 9)
**Stage Reports**:
- Stage 5 (Initial Zoom Out + Inventive Catalyst): `egm/012-converge-1-remediation/zoom_out_report.md`
- Stage 6 (Comprehension Test): `egm/012-converge-1-remediation/comprehension_report.md`
- Stage 7 (Critic Review): `egm/012-converge-1-remediation/critic_report.md`
- Stage 8 (Intermediate Zoom Out): `egm/012-converge-1-remediation/intermediate_zoom_out_report.md`
- Stage 9 (Implementation Readiness Test): `egm/012-converge-1-remediation/implementation_readiness_report.md`

---

## Executive Summary

`plan.md` is concise, stays aligned with Constitution Principles I–VII, and avoids speculative abstractions or new infrastructure. However, it **fails** both `feature-spec-standard.md` and `implementation-readiness-standard.md` in its current form due to **5 Blockers**, **7 Majors**, and **7 Nits** after cross-stage deduplication.

The highest-risk technical defect—flagged independently by 5 reviewers across Stages 5, 7, 8, and 9—is an **unmitigated TOCTOU concurrency race condition** in Document Vault quota enforcement (`FR-002` / `SC-001`), followed by a **wrong target file** for the Contact API `"General Inquiry"` fallback (`FR-004`), which actually lives in `backend/inquiries/application/submit_inquiry.py` rather than `backend/inquiries/infrastructure/api.py`.

---

## Consolidated Action Items

### 🔴 Blockers (Must Fix Before Implementation)

#### `ACT-01` — Specify Concurrency Control for Document Vault Quotas (`FR-002`, `SC-001`)
- **Affected Scope**: `plan.md` lines 10, 29, 35, 62; `research.md` §1; `data-model.md` §2; `tasks.md` T005, T007
- **Problem**: `spec.md` requires overlapping in-flight uploads from the same verified student to never exceed 20 files or 50 MB total. Plain Django ORM `COUNT`/`SUM` checks under PostgreSQL's default `READ COMMITTED` isolation allow two concurrent uploads to pass validation simultaneously and breach the quota.
- **Required Fix**: Specify per-student serialization in `plan.md` (and `research.md` / `data-model.md`): acquire a PostgreSQL row-level lock on the owning `StudentUser` row (`select_for_update()`) inside `transaction.atomic()` behind a repository/unit-of-work port method (e.g., `lock_student_for_upload(student_id)`) before computing `COUNT`/`SUM` and inserting `StudentDocument`. Add a concurrent-upload race test to `T007`.

#### `ACT-02` — Correct Target File for Contact API `"General Inquiry"` Fallback (`FR-004`)
- **Affected Scope**: `plan.md` line 73
- **Problem**: `plan.md` maps `FR-004` exclusively to `backend/inquiries/infrastructure/api.py`. In the actual codebase, `ContactView.post()` performs no `serviceInterest` validation and delegates directly to `backend/inquiries/application/submit_inquiry.py` (`if service_interest not in slugs:`, lines 28–30).
- **Required Fix**: Add `backend/inquiries/application/submit_inquiry.py` to the file boundary for `FR-004` (preserving Constitution Principle VII Clean Architecture).

#### `ACT-03` — Replace Broad Directories & Ambiguous Paths with Explicit File Boundary
- **Affected Scope**: `plan.md` lines 56–99 (`Project Structure → Source Code`)
- **Problem**: Seven entries are broad directories or ambiguous placeholders (`backend/tests/`, `frontend/src/locales/`, `frontend/src/components/`, `frontend/src/pages/auth/`, `frontend/src/pages/contact/`, `frontend/src/App.tsx / routes`, `docker/nginx/`), and file operations (`Create` / `Modify` / `Delete`) are unmarked except for two `DELETE` tags. Additionally, `App.tsx / routes` should be `frontend/src/routes/index.tsx`.
- **Required Fix**: Enumerate every exact repository-relative file path to be created, modified, or deleted, explicitly tagged with its operation.

#### `ACT-04` — Add Missing `feature-spec-standard.md` Sections (`Alternatives Considered` & `Risks & Mitigations`)
- **Affected Scope**: `plan.md` (document-wide)
- **Problem**: `plan.md` omits `## Alternatives Considered` (rejected options and trade-offs) and `## Risks & Mitigations` (failure modes: breaking clients on deleted profile alias routes `FR-012`, `ADMIN_URL_PATH` rollout drift `FR-013`, concurrent 5 MB `bytea` memory/timeout pressure, and quota race conditions).
- **Required Fix**: Add `## Alternatives Considered` (summarizing and linking `research.md`) and `## Risks & Mitigations` covering these operational and security failure modes.

#### `ACT-05` — Add Implementation Readiness Sections (`Phasing & Checkpoints`, `Actionable Steps`, `Test Plan`)
- **Affected Scope**: `plan.md` (document-wide)
- **Problem**: `plan.md` omits incremental buildable phases, per-file actionable logic changes, and a concrete test plan enumerating happy-path and edge-case tests (concurrent uploads, 5 MB / 50 MB / 20-file boundaries, `full_name` 2–150 char boundaries, query-dropping `/:lang/catalog` redirect, offline `/contact` & `/courses`).
- **Required Fix**: Add `## Phasing & Checkpoints`, per-file `## Actionable Steps`, and `## Test Plan` (or explicitly embed/link verified task checkpoints if `tasks.md` is the canonical execution breakdown, while ensuring `plan.md` satisfies the Zero-Decision Rule).

---

### 🟡 Majors (Should Fix to Eliminate Ambiguity & Drift)

#### `ACT-06` — Align `full_name` Bounds (`2–150` Chars) & Confirm Migration Status (`FR-005`)
- **Affected Scope**: `plan.md` lines 10, 22; `data-model.md` line 16; `contracts/remediation-api.md` line 32
- **Problem**: `spec.md` requires `full_name` to be 2–150 trimmed characters, but `data-model.md` and `contracts/remediation-api.md` only state "non-empty string". `plan.md` also does not confirm whether `StudentUser.full_name` already exists with `max_length >= 150` or requires a Django migration.
- **Required Fix**: Enforce trimmed `min_length=2, max_length=150` across DRF serializer, Zod schema, `data-model.md`, and `contracts/remediation-api.md`, and state whether a migration is needed.

#### `ACT-07` — Pin Down Contact API Fallback Contract & DB Nullability (`FR-004`)
- **Affected Scope**: `plan.md` lines 10, 73; `contracts/remediation-api.md` lines 41–43
- **Problem**: `contracts/remediation-api.md` uses hedged phrasing (`POST /api/v1/inquiries/contact/ (or existing contact endpoint)` and `service_interest / category as null, "", or "general-inquiry"`) without confirming PostgreSQL column nullability.
- **Required Fix**: Specify the exact endpoint path, request field name, accepted sentinel value(s), persisted DB value, and whether any migration is required.

#### `ACT-08` — Specify `ServicesPage` Imagery/Slugs, `?sector=<slug>` Display-Only Flow, & `/:lang/catalog` Redirect (`FR-007`, `FR-011`)
- **Affected Scope**: `plan.md` lines 11, 85, 91–92; `contracts/remediation-api.md` lines 59–61; `tasks.md` T010, T021
- **Problem**: `plan.md` omits: (a) exact non-education sector slugs and replacement image paths; (b) `FR-011` on `frontend/src/pages/contact/` to render `?sector=<slug>` as display-only context without sending it to the inquiry API; and (c) explicit query-string stripping (`location.search` dropped) on `/:lang/catalog` → `/:lang/courses`.
- **Required Fix**: Document all three details explicitly in `plan.md` and `contracts/remediation-api.md`.

#### `ACT-09` — Add `Problem Statement` & `Goals / Non-Goals`, and Define Project Identifiers (`R1-*` ↔ `FR-*`)
- **Affected Scope**: `plan.md` lines 1, 7–11, 62–98
- **Problem**: `plan.md` lacks `Problem Statement` and `Goals & Non-Goals`, uses undefined milestone names (`Converge 1`, `Specify-11`, `Specify-12`), and mixes `R1-01`–`R1-14` (Summary) with `FR-001`–`FR-014` (Project Structure) without a mapping.
- **Required Fix**: Add brief Problem Statement and Goals/Non-Goals, define milestone names, and map `R1-01`–`R1-14` to `FR-001`–`FR-014`.

#### `ACT-10` — Add Clickable Links to Referenced Project Documents & Self-Contained Fix Summaries
- **Affected Scope**: `plan.md` lines 5, 10–11, 22, 25–37, 43–54, 66, 86–98
- **Problem**: Referenced documents (`.specify/memory/constitution.md`, `Docs/analysis/openapi.yaml`, `Docs/Launch-Sys.md`, `research.md`, `data-model.md`, `contracts/remediation-api.md`, `quickstart.md`) are plain text/code instead of Markdown links, and several Summary items list symptoms without stating the concrete fix (e.g., which profile alias routes are removed, what the `/not-found` link target is).
- **Required Fix**: Convert all sibling/repo document references to relative Markdown links and state concrete targets for removed routes and fixed links.

#### `ACT-11` — Fix Collapsed Markdown Formatting in `## Technical Context`
- **Affected Scope**: `plan.md` lines 15–23
- **Problem**: Consecutive single-newline key-value lines without `-` bullets or trailing spaces collapse into one run-on paragraph in standard Markdown renderers.
- **Required Fix**: Prefix each line (lines 15–23) with `- ` (or format as a Markdown table).

#### `ACT-12` — Calibrate Unmeasured Latency Claim in `Performance Goals`
- **Affected Scope**: `plan.md` line 21
- **Problem**: "Zero regression in existing API/SPA latency" has no benchmark or measurement method in `Testing` (line 18).
- **Required Fix**: Either define the latency measurement method/baseline or remove the unmeasured claim and retain only the verifiable viewport overflow goal (`375×812` and `1280×800`).

---

### 🟢 Nits (Polish & Preventive Improvements)

#### `ACT-13` — Add Global Zod v4 Fallback Error Map Alongside Per-Field i18n Keys
- **Affected Scope**: `plan.md` line 11; `research.md` §2; `tasks.md` T010–T013
- **Suggestion**: Register a lightweight global Zod v4 fallback error map in addition to explicit per-field `react-i18next` keys so unmapped validation codes in future features (`Specify-11`/`Specify-12`) cannot leak raw English strings.

#### `ACT-14` — Check Reuse of Shared Form Field Primitive for WCAG 2.1 AA Wiring
- **Affected Scope**: `plan.md` lines 82–90; `tasks.md` T010–T013
- **Suggestion**: Reuse or extend a shared form-field component in `frontend/src/components/` rather than duplicating `id`/`htmlFor`, `aria-invalid`, and `aria-describedby` across four separate form pages.

#### `ACT-15` — Define `Document Vault`, Expand `IPA`, and Link 7-Service Topology
- **Affected Scope**: `plan.md` lines 11, 17, 19, 29, 31, 34, 35
- **Suggestion**: Add a brief inline definition for `Document Vault`, expand `IPA` (International Phonetic Alphabet), and link `7-service Docker Compose backend server` to `Docs/Launch-Sys.md`.

#### `ACT-16` — Clean Up Terminology, Subjective Phrasing, and Redundancy
- **Affected Scope**: `plan.md` lines 10–11, 30, 33, 37
- **Suggestion**:
  - Replace "drifting profile alias routes" (line 10) with "duplicate alias routes" to match line 66.
  - Replace "Bilingual Polish" (line 11) with "Localization" and split the 55-word sentence.
  - Replace "hardened with user-friendly localized fallbacks" (line 30) with concrete behavior ("display localized fallback messages and retry controls").
  - Remove redundancies: "Configuration parity aligned" → "Configuration parity enforced" (line 33); "comply with Principles I–VII with zero violations" → "comply with Principles I–VII" (line 37).

---

## Traceability Matrix

| Action Item | Priority | Stage 5 (Zoom Out / Catalyst) | Stage 6 (Comprehension) | Stage 7 (Design / Structural / Style) | Stage 8 (Int. Zoom Out) | Stage 9 (Readiness / Codebase / Style) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `ACT-01` | 🔴 Blocker | ZoomOut-F1, Catalyst-F1 | — | Design-F1 | IntZoomOut-F1 | Readiness-F2 |
| `ACT-02` | 🔴 Blocker | — | — | — | — | Codebase-F1 |
| `ACT-03` | 🔴 Blocker | — | — | — | — | Readiness-F1, Codebase-F2, Codebase-F3 |
| `ACT-04` | 🔴 Blocker | — | — | Design-F2, Structural-F1, Structural-F2 | — | — |
| `ACT-05` | 🔴 Blocker | — | — | — | — | Readiness-F3, Codebase-F4 |
| `ACT-06` | 🟡 Major | — | — | Design-F3 | — | Readiness-F4 |
| `ACT-07` | 🟡 Major | — | — | Design-F4 | — | Readiness-F4 |
| `ACT-08` | 🟡 Major | — | — | Design-F5 | IntZoomOut-F2 | Readiness-F4 |
| `ACT-09` | 🟡 Major | — | Comp-F1 | Structural-F3 | — | — |
| `ACT-10` | 🟡 Major | — | Comp-F2, Comp-F3 | Structural-F5 | — | — |
| `ACT-11` | 🟡 Major | — | — | Structural-F4 | — | — |
| `ACT-12` | 🟡 Major | — | — | Style-F1 | — | Style-F1 |
| `ACT-13` | 🟢 Nit | Catalyst-F2 | — | — | — | — |
| `ACT-14` | 🟢 Nit | ZoomOut-F2 | — | — | IntZoomOut-F3 | — |
| `ACT-15` | 🟢 Nit | — | Comp-F4, Comp-F5 | — | — | — |
| `ACT-16` | 🟢 Nit | — | — | Style-F2, Style-F3, Style-F4 | — | Style-F2, Style-F3, Style-F4 |
