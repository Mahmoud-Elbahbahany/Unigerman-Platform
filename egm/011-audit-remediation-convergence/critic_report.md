# Critic Review Report (Stage 7)

**Target:** `specs/011-audit-remediation-convergence/plan.md` (`Lines 1-157`)
**Severity Breakdown:** 0 🔴 Blocker | 4 🟡 Major | 3 🟢 Nit

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-design` | completed |
| `egm-structural` | completed |
| `egm-style` | completed |

## Prioritized Findings (Blockers -> Major -> Nits)

### 1. Stale Constitution Amendment Placement & Complexity Tracking Drift - Severity: Major
* **Reviewer Lens:** `egm-structural`, `egm-design`
* **Affected Scope:** `Lines 14, 47, 154-157` (`Summary`, `Constitution Check`, `Complexity Tracking`)
* **Discrepancy Description**: Line 14 places the formal Constitution Principle III amendment for guest checkout in **Phase 4** (`"sync OpenAPI/SDD/Constitution (including formal Principle III amendment for guest checkout)"`), and `Complexity Tracking` (lines 156–157) still lists both the Principle III guest-checkout amendment and the 7th backend container (`celery_beat`) as active violations/exceptions. However, `.specify/memory/constitution.md` is already amended to `v2.2.0` (2026-12-01) ratifying both changes, `plan.md` line 47 already reports `PASS (v2.2.0)`, and `tasks.md` (`T001`) marks the amendment complete in Phase 1 Setup.
* **Rationale & Recommendation**: Governance amendments are pre-implementation prerequisites, not Phase 4 cleanup items. Update line 14 to remove the already-completed Principle III amendment from Phase 4 (keeping only OpenAPI/SDD sync), and mark both rows in `Complexity Tracking` as **Resolved in Constitution `v2.2.0`** (or remove them if only active exceptions belong there).

### 2. Unbridged Phase Numbering Between `plan.md` (Phases 0–4) and `tasks.md` (Phases 1–8) - Severity: Major
* **Reviewer Lens:** `egm-structural`
* **Affected Scope:** `Lines 9-14, 37, 67` (`Summary`, `Technical Context`, `Project Structure`)
* **Discrepancy Description**: `plan.md` and `quickstart.md` organize remediation into **Phases 0–4**, whereas `tasks.md` organizes execution into **Phases 1–8** (Phase 1 Setup, Phase 2 Foundational, Phases 3–7 mapping to User Stories 1–5 / Audit Phases 0–4, and Phase 8 Final Verification). `plan.md` does not document this mapping.
* **Rationale & Recommendation**: Add a one-line mapping note in `Summary` or `Project Structure` (e.g., *"Audit Phases 0–4 map 1:1 to User Stories 1–5 / `tasks.md` Phases 3–7, preceded by Setup/Foundational Phases 1–2 and followed by Phase 8 Verification"*) to prevent confusion when cross-referencing `plan.md`, `quickstart.md`, and `tasks.md`.

### 3. Missing Frontend Edge & Root Deployment Files in Source Code Tree - Severity: Major
* **Reviewer Lens:** `egm-design`, `egm-structural`
* **Affected Scope:** `Lines 106-148` (`Project Structure — Source Code`)
* **Discrepancy Description**: The Source Code tree omits several key files explicitly modified by `tasks.md` and required by Constitution Principles II & V: `frontend/nginx.conf` (`T020` — `add_header` override fixes on the Frontend Server), `frontend/Dockerfile` and `backend/Dockerfile` (`T022`, `T038`), `docker-compose.yml` (`T022`, `T032`, `T038`, `T040`), and `.env.example` (`T043`).
* **Rationale & Recommendation**: Add `frontend/nginx.conf`, `frontend/Dockerfile`, `backend/Dockerfile`, `docker-compose.yml`, and `.env.example` to the `Source Code` tree so the plan's architectural footprint matches `tasks.md` and reflects both servers of the two-server topology.

### 4. Unreconciled 5 MB vs. 6 MB Edge Upload Limit Nuance Against Constitution Principles I & III - Severity: Major
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** `Lines 35, 45, 135` (`Technical Context — Constraints`, `Constitution Check`, `Project Structure`)
* **Discrepancy Description**: `plan.md` specifies a `6 MB` Nginx multipart envelope (`client_max_body_size 6M`) while Django enforces the strict `5 MB` file limit before reading (`FR-021`). However, `.specify/memory/constitution.md` Principles I & III state verbatim that *"Nginx and Django MUST reject any single upload larger than 5 MB"* and *"The backend server Nginx MUST enforce the 5 MB upload limit."* `plan.md` marks Principle I as `PASS` without noting this nuance.
* **Rationale & Recommendation**: Explicitly document in `Constitution Check` (Principle I / III) or `Complexity Tracking` that `client_max_body_size 6M` exists solely to accommodate HTTP multipart framing overhead for valid `<= 5.0 MB` files while Django strictly enforces the `5,242,880`-byte ceiling before `.read()`, preventing a false-positive compliance rejection during audit review.

### 5. Stale `tasks.md` Comment and Cross-Artifact Reference Hygiene - Severity: Nit
* **Reviewer Lens:** `egm-structural`, `egm-style`
* **Affected Scope:** `Lines 62, 66-67` (`Project Structure — Documentation`)
* **Discrepancy Description**: Line 67 states `tasks.md # Phase 2 output (/speckit-tasks — not created here)`, which is now stale because `tasks.md` exists and is active. Additionally, line 66 cites `checklists/requirements.md` as `(16/16 passing)`, while `checklists/requirements.md` line 34 still has a stale note claiming `1 [NEEDS CLARIFICATION] marker remains in FR-016` (already resolved), and `quickstart.md` line 13 still refers to a `6-service backend stack` while listing 7 services.
* **Rationale & Recommendation**: Update line 67 in `plan.md` to `# Phase 2 output (/speckit-tasks)` and clean up the two stale notes in `checklists/requirements.md` (line 34) and `quickstart.md` (line 13) for full bundle parity.

### 6. Minor Python Version Ambiguity in Technical Context - Severity: Nit
* **Reviewer Lens:** `egm-style`, `egm-design`
* **Affected Scope:** `Line 18` (`Technical Context — Language/Version`)
* **Discrepancy Description**: Line 18 lists `Python 3.12+ / 3.15.2`, whereas `constitution.md` pins `Python 3.15.2`. The slash notation does not clarify whether `3.12+` is the local/CI floor and `3.15.2` is the target production runtime.
* **Rationale & Recommendation**: Clarify as `Python 3.15.2 (target runtime; 3.12+ local/CI compatible)` for precision.

### 7. Duplicate `docker/nginx/nginx.conf.template` Scope Clarity - Severity: Nit
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** `Line 135` (`Project Structure — docker/nginx/`)
* **Discrepancy Description**: Line 135 summarizes `nginx.conf.template` as `Port 80 301, 6M body, /static/, preview location, rate limits`, omitting `proxy_http_version 1.1`, `gzip on`, and `server_tokens off` which are planned in `research.md` (`R7`) and `tasks.md` (`T038`).
* **Rationale & Recommendation**: Optionally note `hardening/gzip/HTTP 1.1` in the inline comment for completeness.
