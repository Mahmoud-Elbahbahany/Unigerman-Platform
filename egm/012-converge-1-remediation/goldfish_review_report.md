# Goldfish Annotated Review Report

**Target:** `specs/012-converge-1-remediation/plan.md` (`1-105`)

## Prioritized Findings & AI Suggestions

### [Issue 1] [`egm-design`, `egm-zoom-out`, `egm-inventive-catalyst`, `egm-implementation-readiness`] - Severity: Blocker
*   **Affected Scope:** [Lines 10-35](../../specs/012-converge-1-remediation/plan.md#L10-L35), [Line 62](../../specs/012-converge-1-remediation/plan.md#L62) (`Summary`, `Constitution Check`, `Project Structure`)
*   **Discrepancy Description:** `spec.md` (`FR-002`, `SC-001`) requires overlapping in-flight uploads from the same verified student to never persist more than 20 files or 50 MB total. `plan.md` only specifies Django ORM quota checks in `document_use_cases.py` without a concurrency serialization mechanism.
*   **Rationale:** Under PostgreSQL's default `READ COMMITTED` isolation, concurrent `POST /api/v1/documents/` requests from the same student can both pass `COUNT`/`SUM` checks and both persist, breaching the quota.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid blocker. Specifying `transaction.atomic()` + `select_for_update()` on the owning student row behind a Clean Architecture repository port resolves the TOCTOU race condition without database triggers or cross-student contention.
*   ***Proposed Edit:***
    *   Location: `## Summary` (Line 10), `## Constitution Check` (Line 29, 35), and new `## Actionable Steps` section
    *   Change: Specify per-student serialization via `transaction.atomic()` and `select_for_update()` on the student row behind a repository port method (`lock_student_for_upload(student_id)`) before computing `COUNT`/`SUM` and inserting `StudentDocument`, plus a concurrent-upload race test in the Test Plan.

### [Issue 2] [`egm-codebase-details`] - Severity: Blocker
*   **Affected Scope:** [Line 73](../../specs/012-converge-1-remediation/plan.md#L73) (`Project Structure → Source Code`)
*   **Discrepancy Description:** `plan.md` maps `FR-004` (`"General Inquiry"` fallback on Contact API) exclusively to `backend/inquiries/infrastructure/api.py` and omits `backend/inquiries/application/submit_inquiry.py`.
*   **Rationale:** Verified in the repository: `ContactView.post()` in `api.py` performs no `serviceInterest` validation and delegates directly to `backend/inquiries/application/submit_inquiry.py`, where `if service_interest not in slugs:` (lines 28–30) enforces the published-category check.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid codebase discrepancy. Adding `backend/inquiries/application/submit_inquiry.py` aligns the plan with the actual codebase and Constitution Principle VII (Clean Architecture).
*   ***Proposed Edit:***
    *   Location: `### Source Code (repository root)` (Lines 71–74)
    *   Change: Add `backend/inquiries/application/submit_inquiry.py # [Modify] FR-004 (allow/normalize "general-inquiry" fallback)` alongside `api.py`.

### [Issue 3] [`egm-implementation-readiness`, `egm-codebase-details`] - Severity: Blocker
*   **Affected Scope:** [Lines 56-99](../../specs/012-converge-1-remediation/plan.md#L56-L99) (`Project Structure → Source Code`)
*   **Discrepancy Description:** Seven entries are broad directories or ambiguous placeholders (`backend/tests/`, `frontend/src/locales/`, `frontend/src/components/`, `frontend/src/pages/auth/`, `frontend/src/pages/contact/`, `frontend/src/App.tsx / routes`, `docker/nginx/`), and file operations (`Create`, `Modify`, `Delete`) are unmarked except for two `DELETE` tags.
*   **Rationale:** The Implementation Readiness Standard requires an explicit, unambiguous file boundary allowlist. Additionally, `App.tsx / routes` should be `frontend/src/routes/index.tsx`.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid blocker. Replacing directory wildcards with exact repository-relative file paths (`frontend/src/locales/en/translation.json`, `frontend/src/locales/ar/translation.json`, `frontend/src/pages/auth/LoginPage.tsx`, `RegisterPage.tsx`, `frontend/src/pages/contact/ContactPage.tsx`, `frontend/src/routes/index.tsx`, `docker/nginx/nginx.conf.template`, etc.) and tagging each with `[Modify]`, `[Create]`, or `[Delete]` makes the file boundary enforceable.
*   ***Proposed Edit:***
    *   Location: `### Source Code (repository root)` (Lines 56–99)
    *   Change: Replace every directory/placeholder with exact repository-relative file paths and explicit `[Create]` / `[Modify]` / `[Delete]` tags.

### [Issue 4] [`egm-design`, `egm-structural`] - Severity: Blocker
*   **Affected Scope:** [Lines 1-105](../../specs/012-converge-1-remediation/plan.md#L1-L105) (Document-wide)
*   **Discrepancy Description:** `plan.md` omits `## Alternatives Considered` and `## Risks & Mitigations`, both required by `feature-spec-standard.md`.
*   **Rationale:** Operational failure modes—breaking clients on deleted profile alias routes (`FR-012`), `ADMIN_URL_PATH` rollout drift across environments (`FR-013`), concurrent 5 MB `bytea` memory pressure, and quota race conditions—have no documented mitigations, and rejected alternatives from `research.md` are not summarized.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid structural and design gap. Adding concise `## Alternatives Considered` (linking [research.md](../../specs/012-converge-1-remediation/research.md)) and `## Risks & Mitigations` sections closes the compliance gap without bloating the plan.
*   ***Proposed Edit:***
    *   Location: After `## Constitution Check`
    *   Change: Insert `## Alternatives Considered` and `## Risks & Mitigations` sections covering `FR-002` locking vs. DB triggers, `FR-012` route removal impact, `FR-013` env-var rollout coordination, and 5 MB `bytea` worker memory bounds.

### [Issue 5] [`egm-implementation-readiness`, `egm-codebase-details`] - Severity: Blocker
*   **Affected Scope:** [Lines 1-105](../../specs/012-converge-1-remediation/plan.md#L1-L105) (Document-wide)
*   **Discrepancy Description:** `plan.md` omits `## Phasing & Checkpoints`, per-file `## Actionable Steps`, and a `## Test Plan` enumerating happy-path and edge-case test cases.
*   **Rationale:** The Implementation Readiness Standard requires buildable phases, zero-decision per-file instructions, and concrete test coverage before execution.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid blocker. Adding concise `## Phasing & Checkpoints`, `## Actionable Steps`, and `## Test Plan` sections (aligned 1:1 with `tasks.md` and `quickstart.md`) makes `plan.md` self-sufficient for implementation.
*   ***Proposed Edit:***
    *   Location: Before `## Complexity Tracking`
    *   Change: Add `## Phasing & Checkpoints` (Phase 1 Backend Security/Hygiene, Phase 2 Frontend i18n/Forms/A11y, Phase 3 Frontend Layout/Routing/Content, Phase 4 Verification), `## Actionable Steps` (key logic changes per file), and `## Test Plan` (explicit unit, API, and Playwright cases).

### [Issue 6] [`egm-design`, `egm-implementation-readiness`] - Severity: Major
*   **Affected Scope:** [Line 10](../../specs/012-converge-1-remediation/plan.md#L10), [Line 22](../../specs/012-converge-1-remediation/plan.md#L22), [Lines 63-65](../../specs/012-converge-1-remediation/plan.md#L63-L65)
*   **Discrepancy Description:** `spec.md` (`FR-005`) requires `full_name` to be 2–150 trimmed characters, whereas `plan.md`, `data-model.md`, and `contracts/remediation-api.md` omit the 2–150 bounds and do not confirm whether a Django migration is needed for `full_name`.
*   **Rationale:** Dropping length bounds causes frontend/backend validation drift, and omitting migration status leaves an unverified schema assumption.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid contract drift. Explicitly specify trimmed `2–150` character validation in both DRF serializer and Zod schema, and document the persistence/migration status of `full_name` on the user model.
*   ***Proposed Edit:***
    *   Location: `## Summary` (Line 10) and `## Actionable Steps`
    *   Change: Specify `full_name` trimmed `min_length=2, max_length=150` across backend serializer and frontend Zod schema, and note whether an existing column or migration is used.

### [Issue 7] [`egm-design`, `egm-implementation-readiness`] - Severity: Major
*   **Affected Scope:** [Line 10](../../specs/012-converge-1-remediation/plan.md#L10), [Line 73](../../specs/012-converge-1-remediation/plan.md#L73)
*   **Discrepancy Description:** The Contact API `"General Inquiry"` fallback contract is underspecified (hedged endpoint/field names and unconfirmed PostgreSQL nullability).
*   **Rationale:** Verified in `backend/inquiries/infrastructure/models.py:23`: `Inquiry.service_interest` is `models.SlugField(max_length=64)` (non-nullable). Accepting `null` or `""` without normalizing to `"general-inquiry"` would risk a DB/validation error.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid major gap. Pinning the exact field (`service_interest`, `SlugField(max_length=64)`) and normalizing `null`/`""`/`"general-inquiry"` to `"general-inquiry"` in `submit_inquiry.py` guarantees zero migrations and zero `IntegrityError` risk.
*   ***Proposed Edit:***
    *   Location: `## Summary` (Line 10) and `## Actionable Steps`
    *   Change: Specify that `submit_inquiry.py` normalizes `null`, `""`, or `"general-inquiry"` to the `"general-inquiry"` slug persisted in `Inquiry.service_interest` (`SlugField(max_length=64)`, no migration required).

### [Issue 8] [`egm-design`, `egm-zoom-out`, `egm-implementation-readiness`] - Severity: Major
*   **Affected Scope:** [Line 11](../../specs/012-converge-1-remediation/plan.md#L11), [Line 85](../../specs/012-converge-1-remediation/plan.md#L85), [Lines 91-92](../../specs/012-converge-1-remediation/plan.md#L91-L92)
*   **Discrepancy Description:** `plan.md` omits: (a) `FR-011` on `frontend/src/pages/contact/ContactPage.tsx` to render `?sector=<slug>` as display-only context without sending it to the inquiry API; (b) explicit query-string stripping (`location.search` dropped) on `/:lang/catalog` → `/:lang/courses`; and (c) non-education sector slugs/imagery details.
*   **Rationale:** Leaves the receiving end of `?sector=<slug>` unmapped and risks leaking query strings on redirect.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid spec-to-plan drift. Adding `FR-011` to `ContactPage.tsx` and explicitly stating query-string stripping on `/:lang/catalog` aligns `plan.md` with `spec.md`.
*   ***Proposed Edit:***
    *   Location: `## Summary` (Line 11), `### Source Code` (Lines 85, 91–92), and `## Actionable Steps`
    *   Change: Tag `ContactPage.tsx` with `FR-011` (display-only `?sector=<slug>` banner, excluded from API payload) and specify that `/:lang/catalog` redirects to `/:lang/courses` while dropping `location.search`.

### [Issue 9] [`egm-comprehension`, `egm-structural`] - Severity: Major
*   **Affected Scope:** [Lines 1-11](../../specs/012-converge-1-remediation/plan.md#L1-L11), [Lines 62-98](../../specs/012-converge-1-remediation/plan.md#L62-L98)
*   **Discrepancy Description:** Missing `Problem Statement` and `Goals / Non-Goals`; undefined milestone names (`Converge 1`, `Specify-11`, `Specify-12`); unmapped identifier shift between `R1-01`–`R1-14` (Summary) and `FR-001`–`FR-014` (Project Structure).
*   **Rationale:** A fresh reader cannot determine the business motivation, out-of-scope boundaries, or how `R1-*` maps to `FR-*`.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid comprehension and structural gap.
*   ***Proposed Edit:***
    *   Location: `## Summary` (Lines 7–11)
    *   Change: Add a brief `## Problem Statement & Goals / Non-Goals` subsection, clarify that `Converge 1` is the pre-feature stabilization pass before `Specify-11`/`Specify-12`, and note that `R1-01`–`R1-14` map 1:1 to `FR-001`–`FR-014` in [spec.md](spec.md).

### [Issue 10] [`egm-comprehension`, `egm-structural`] - Severity: Major
*   **Affected Scope:** [Line 5](../../specs/012-converge-1-remediation/plan.md#L5), [Lines 10-11](../../specs/012-converge-1-remediation/plan.md#L10-L11), [Lines 22-37](../../specs/012-converge-1-remediation/plan.md#L22-L37), [Lines 43-54](../../specs/012-converge-1-remediation/plan.md#L43-L54)
*   **Discrepancy Description:** Referenced project documents (`.specify/memory/constitution.md`, `Docs/analysis/openapi.yaml`, `Docs/Launch-Sys.md`, `research.md`, `data-model.md`, `contracts/remediation-api.md`, `quickstart.md`) are plain text/code instead of clickable relative Markdown links, and several Summary items omit concrete targets (e.g., which profile alias routes are removed, `/not-found` target route).
*   **Rationale:** Prevents a reader from navigating directly to authoritative contracts or understanding concrete remediation targets.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid comprehension and formatting improvement.
*   ***Proposed Edit:***
    *   Location: Lines 5, 10–11, 22, 37, 43–54
    *   Change: Convert sibling and repo document references to relative Markdown links and name the 3 removed profile alias routes (`/profile/request-email-change/`, `/profile/confirm-email-change/`, `/profile/delete-account/`) and the `/not-found` target (`/:lang/courses`).

### [Issue 11] [`egm-structural`] - Severity: Major
*   **Affected Scope:** [Lines 15-23](../../specs/012-converge-1-remediation/plan.md#L15-L23) (`Technical Context`)
*   **Discrepancy Description:** Lines 15–23 are consecutive single-newline lines without bullet markers (`-`) or hard line breaks, causing standard Markdown renderers to collapse them into one run-on paragraph.
*   **Rationale:** Breaks visual readability in GitHub/IDE Markdown renderers.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid Markdown formatting defect.
*   ***Proposed Edit:***
    *   Location: `## Technical Context` (Lines 15–23)
    *   Change: Prefix each key-value line with `- `.

### [Issue 12] [`egm-style`] - Severity: Major
*   **Affected Scope:** [Line 21](../../specs/012-converge-1-remediation/plan.md#L21) (`Technical Context → Performance Goals`)
*   **Discrepancy Description:** "Zero regression in existing API/SPA latency" is an uncalibrated claim with no latency benchmark or measurement method in `Testing` (Line 18).
*   **Rationale:** Unmeasured claims violate precision and verifiability standards.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid style calibration finding. Remove the unmeasured latency claim and keep the verifiable viewport overflow goal (`375×812` and `1280×800`).
*   ***Proposed Edit:***
    *   Location: `## Technical Context` (Line 21)
    *   Change: Replace with `- **Performance Goals**: Zero horizontal overflow at `375×812` and `1280×800` viewports; no new synchronous network round-trips or database queries outside Document Vault quota enforcement.`

### [Issue 13] [`egm-inventive-catalyst`] - Severity: Nit
*   **Affected Scope:** [Line 11](../../specs/012-converge-1-remediation/plan.md#L11) (`Summary`)
*   **Discrepancy Description:** Relying solely on per-field Zod i18n keys leaves unmapped Zod v4 validation codes vulnerable to leaking raw English strings in future features.
*   **Rationale:** Adding a lightweight global Zod fallback error map alongside explicit per-field keys structurally guarantees `SC-002`.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Low-cost preventive improvement worth noting in the plan.
*   ***Proposed Edit:***
    *   Location: `## Summary` (Line 11) / `## Actionable Steps`
    *   Change: Note registering a lightweight global Zod v4 fallback error map alongside explicit per-field `react-i18next` keys.

### [Issue 14] [`egm-zoom-out`] - Severity: Nit
*   **Affected Scope:** [Lines 82-90](../../specs/012-converge-1-remediation/plan.md#L82-L90) (`Project Structure → Frontend`)
*   **Discrepancy Description:** WCAG 2.1 AA form wiring is listed across four separate form pages without noting reuse of a shared form-field primitive.
*   **Rationale:** Extending a shared component (if one exists) reduces duplication.
*   ***AI Suggestion:*** DECLINE
*   ***Justification:*** Nit — checking whether a shared form-field primitive exists is a standard implementation-time step and does not require bloating `plan.md`.
*   ***Proposed Edit:***
    *   Location: N/A
    *   Change: None (declined).

### [Issue 15] [`egm-comprehension`] - Severity: Nit
*   **Affected Scope:** [Lines 11, 17, 19, 29, 34](../../specs/012-converge-1-remediation/plan.md#L11-L34)
*   **Discrepancy Description:** `Document Vault` is not briefly defined inline, `IPA` is unexpanded, and `7-service Docker Compose backend server` is not linked to `Docs/Launch-Sys.md`.
*   **Rationale:** Improves self-containment for a fresh reader.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Quick, low-noise clarity fix.
*   ***Proposed Edit:***
    *   Location: Lines 11, 17, 19
    *   Change: Define `Document Vault` ("student uploaded document storage"), expand `IPA` ("International Phonetic Alphabet"), and link `7-service Docker Compose backend server` to [Docs/Launch-Sys.md](../../Docs/Launch-Sys.md).

### [Issue 16] [`egm-style`] - Severity: Nit
*   **Affected Scope:** [Lines 10-11, 30, 33, 37](../../specs/012-converge-1-remediation/plan.md#L10-L37)
*   **Discrepancy Description:** Minor terminology inconsistency ("drifting profile alias routes" vs. "duplicate aliases"), subjective phrasing ("Bilingual Polish", "hardened with user-friendly localized fallbacks"), and synonym redundancy ("Configuration parity aligned", "comply ... with zero violations").
*   **Rationale:** Tightens technical precision and removes fluff.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Simple editorial cleanup worth applying alongside the other edits.
*   ***Proposed Edit:***
    *   Location: Lines 10–11, 30, 33, 37
    *   Change: Use "duplicate profile alias routes", "Localization & Bilingual Fixes", "display localized fallback messages and retry controls", "Configuration parity enforced", and "comply with Principles I–VII".
