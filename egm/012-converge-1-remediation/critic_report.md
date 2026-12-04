# Stage 7: Critic Review Report

**Target Document**: `specs/012-converge-1-remediation/plan.md` (Lines 1–105)
**Reviewers**: `egm-design`, `egm-structural`, `egm-style`
**Standards Applied**: `feature-spec-standard.md` (design, structural)

---

## 1. Hostile Design Critique (`egm-design`)

### Finding 1 — Unmitigated Concurrency Race Condition on Document Vault Quotas (`FR-002`, `SC-001`)
- **Severity**: Blocker
- **Affected Scope**: `plan.md` lines 10–35, 62; `research.md` lines 7–12; `tasks.md` lines 51–53
- **Finding & Recommendation**: `spec.md` (lines 23, 106, 114, 138) explicitly mandates that overlapping/concurrent uploads from the same verified student MUST NOT exceed 20 files or 50 MB total. However, `plan.md` (and `research.md` / `data-model.md`) proposes only an application-layer check in `document_use_cases.py` with no concurrency control. Under PostgreSQL's default `READ COMMITTED` isolation, two simultaneous `POST /api/v1/documents/` requests from the same student will both read `count=19` (or `sum=48 MB`), both pass validation, and both commit—violating `FR-002` and `SC-001`.
  - **Recommendation**: Specify a concrete per-student serialization mechanism in `plan.md` (e.g., locking the student's `StudentUser` row with `SELECT ... FOR UPDATE` inside `transaction.atomic()` via a repository port, or `pg_advisory_xact_lock`, compatible with PgBouncer transaction pooling) before computing `COUNT`/`SUM` and inserting `StudentDocument`. Add a concurrent-upload test case to `T007`.

### Finding 2 — Standard Compliance Gap: Missing Risks, Limits, and Failure Mode Analysis
- **Severity**: Blocker
- **Affected Scope**: `plan.md` lines 1–105
- **Finding & Recommendation**: `feature-spec-standard.md` mandates an explicit **Risks & Limits** section (failure modes, security implications, scalability limits, mitigations) and **Alternatives Considered** with concrete trade-offs. `plan.md` contains neither. Critical operational risks go unaddressed:
  1. Breaking existing clients or bookmarks when deleting `/profile/request-email-change/`, `/profile/confirm-email-change/`, and `/profile/delete-account/` (`FR-012`).
  2. Rollout/coordination risk when changing `ADMIN_URL_PATH` across `settings.py`, `.env.example`, and `docker/nginx/` (`FR-013`) if deployed environments override or omit the env var.
  3. Gunicorn worker memory pressure / timeout behavior when validating up to 5 MB `bytea` uploads concurrently before DB persistence.
  - **Recommendation**: Add `## Risks & Mitigations` and `## Alternatives Considered` sections (or explicitly summarize and link `research.md` trade-offs) in `plan.md` addressing each of these failure modes.

### Finding 3 — Drift on `full_name` Validation Bounds & Unverified Schema/Migration Impact (`FR-005`)
- **Severity**: Major
- **Affected Scope**: `plan.md` lines 10, 22; `data-model.md` lines 12–16; `contracts/remediation-api.md` line 32
- **Finding & Recommendation**: `spec.md` (FR-005, line 117) requires `full_name` to be **2 to 150 characters**. `plan.md`, `data-model.md`, and `contracts/remediation-api.md` drop these bounds and only state "non-empty trimmed string". Additionally, `plan.md` asserts "No new database tables" without confirming whether `StudentUser` already has a `full_name` column with `max_length >= 150` or whether a Django migration is required.
  - **Recommendation**: Enforce the exact `2–150` character trimmed length in `data-model.md` and `contracts/remediation-api.md`, and explicitly document in `plan.md` whether a migration is needed for `StudentUser.full_name`.

### Finding 4 — Underspecified Contact API Fallback Contract & Nullability (`FR-004`)
- **Severity**: Major
- **Affected Scope**: `plan.md` lines 10, 73; `contracts/remediation-api.md` lines 41–43
- **Finding & Recommendation**: `contracts/remediation-api.md` uses placeholder phrasing (`POST /api/v1/inquiries/contact/ (or existing contact endpoint)` and `service_interest / category as null, "", or "general-inquiry"`). It does not confirm whether `ContactInquiry`'s category field is currently nullable in PostgreSQL; if it is a non-null FK, accepting `null`/`""` in the API without a migration will cause an `IntegrityError` (HTTP 500).
  - **Recommendation**: Pin down the exact endpoint URL, payload field name, sentinel value, and database column nullability/migration requirement in `plan.md` and `contracts/remediation-api.md`.

### Finding 5 — Minor Spec-to-Plan Drift on Redirect Query Stripping & Display-Only `sector` Param (`FR-007`, `FR-011`)
- **Severity**: Nit
- **Affected Scope**: `plan.md` lines 11, 91–92; `contracts/remediation-api.md` lines 59–61
- **Finding & Recommendation**: `spec.md` explicitly requires `/:lang/catalog` redirects to **drop the query string** (`FR-007`) and requires `/:lang/contact?sector=<slug>` to be **display-only** without sending or storing `sector` on the inquiry API (`FR-011`). `plan.md` and `contracts/remediation-api.md` omit the query-stripping requirement and loosely allow "(or equivalent inquiry context)".
  - **Recommendation**: Tighten `plan.md` and `contracts/remediation-api.md` to explicitly state query-string stripping on `/:lang/catalog` and display-only handling of `?sector=<slug>`.

---

## 2. Structural Validation (`egm-structural`)

**Heading Hierarchy Check**: PASS — Sequential nesting (`H1` → `H2` → `H3` → `H2`) with no skipped heading levels and no unclosed code blocks.

### Finding 1 — Missing Required Section: Alternatives Considered
- **Severity**: Blocker
- **Affected Scope**: Document-wide (`plan.md`, lines 1–105)
- **Discrepancy Description & Rationale**: `feature-spec-standard.md` ("The Alternatives Rule") mandates an explicit evaluation of rejected design alternatives with concrete technical or scope trade-offs. `plan.md` contains no `## Alternatives Considered` section.

### Finding 2 — Missing Required Section: Risks & Mitigations
- **Severity**: Blocker
- **Affected Scope**: Document-wide (`plan.md`, lines 1–105; `## Technical Context`, line 22)
- **Discrepancy Description & Rationale**: `feature-spec-standard.md` ("Risks & Limits") requires explicitly identifying potential failure modes, security implications, scalability limits, and their mitigations. `plan.md` lacks a dedicated `## Risks & Mitigations` section.

### Finding 3 — Missing Required Sections: Problem Statement & Goals / Non-Goals
- **Severity**: Major
- **Affected Scope**: `## Summary` (lines 7–11)
- **Discrepancy Description & Rationale**: `feature-spec-standard.md` expects a **Problem Statement** (business/user motivation) and **Goals & Non-Goals**. `plan.md` jumps directly into a remediation list referencing opaque identifiers (`R1-01`–`R1-14`, `Specify-11`, `Specify-12`) without stating the business/user problem or explicitly defining non-goals/out-of-scope boundaries.

### Finding 4 — Malformed List / Paragraph Collapsing in Technical Context
- **Severity**: Major
- **Affected Scope**: `## Technical Context` (lines 15–23)
- **Discrepancy Description & Rationale**: Lines 15–23 (`**Language/Version**` through `**Scale/Scope**`) are formatted as consecutive single-newline lines without bullet markers (`-`) or trailing hard line breaks. Standard Markdown renderers will collapse all nine key-value fields into a single run-on paragraph.

### Finding 5 — Inconsistent Cross-Document Link Formatting
- **Severity**: Nit
- **Affected Scope**: Line 5 (`**Input**`) and Line 37 (`**Post-Design Re-Check**`)
- **Discrepancy Description & Rationale**: Line 3 uses a relative Markdown link (`[spec.md](spec.md)`), whereas line 5 uses an inline code path with a leading slash (`` `/specs/012-converge-1-remediation/spec.md` ``) and line 37 references sibling artifacts (`data-model.md`, `contracts/remediation-api.md`, `quickstart.md`) as plain inline code rather than clickable relative links.

---

## 3. Style Copy Editor (`egm-style`)

### Finding 1 — Uncalibrated Performance Claim
- **Severity**: Major
- **Affected Scope**: Technical Context — Performance Goals (Line 21)
- **Style Rationale**: "Zero regression in existing API/SPA latency" is an uncalibrated claim: the Testing line (Line 18) lists `pytest`, `vitest`, linters, and manual Playwright visual verification, with no latency benchmark or baseline measurement defined.
- **Action**: `CALIBRATE` — Either specify the concrete measurement method/baseline used to verify latency non-regression, or remove the unmeasured latency claim and keep only the verifiable viewport overflow requirement (`375×812` and `1280×800`).

### Finding 2 — Inconsistent Terminology & Overloaded Summary Sentence
- **Severity**: Nit
- **Affected Scope**: Summary (Lines 10–11)
- **Style Rationale**:
  - Line 10 uses the metaphorical term "drifting profile alias routes", whereas Line 66 refers to them precisely as "duplicate aliases". Use "duplicate" or "undocumented" consistently.
  - Line 11 uses the vague, subjective heading "Bilingual Polish" (prefer "Localization" or "Bilingual Fixes") and packs 10+ distinct UI changes into a single 55-word semicolon-delimited sentence.

### Finding 3 — Subjective/Buzzword Phrasing in Constitution Check
- **Severity**: Nit
- **Affected Scope**: Constitution Check — Principle II (Line 30)
- **Style Rationale**: "hardened with user-friendly localized fallbacks" relies on subjective/buzzword phrasing ("hardened", "user-friendly"). Replace with concrete behavior (e.g., "display localized fallback messages and retry controls").

### Finding 4 — Synonym Redundancy
- **Severity**: Nit
- **Affected Scope**: Constitution Check — Principle V (Line 33) & Post-Design Re-Check (Line 37)
- **Style Rationale**:
  - Line 33: "Configuration parity aligned" — "parity" already denotes alignment. Use "Configuration aligned" or "Configuration parity enforced".
  - Line 37: "comply with Principles I–VII with zero violations" — "comply" already means zero violations. Drop "with zero violations".
