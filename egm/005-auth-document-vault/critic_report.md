# Goldfish Critic Review Report (Stage 7)

**Target:** `specs/005-auth-document-vault/plan.md` (`FeatureRange`: Lines 1..90)

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-design` | completed |
| `egm-structural` | completed |
| `egm-style` | completed |

---

## Prioritized Findings (Blockers -> Major -> Nits)

### 1. Missing Mandatory Feature Specification Blueprint Sections - Severity: Blocker
* **Reviewer Lens:** `egm-structural`
* **Affected Scope:** Lines 1–90
* **Discrepancy Description**: Under the Feature Specification Standard (`feature-spec-standard.md`), the active high-level design scope is missing mandatory structural sections:
  - `## Problem Statement` (Line 7 has `## Summary`, but it is an implementation stack description rather than user/business drivers).
  - `## Goals & Non-Goals` (Functional boundary limits and non-goals are absent).
  - `## Proposed Architecture` (Lines 13–57 describe runtime environments and lines 59–88 contain constitution checks, omitting high-level component diagrams/flows).
* **Rationale & Recommendation**: Explicitly insert or cross-link `Problem Statement`, `Goals & Non-Goals`, and `Proposed Architecture` in the high-level specification scope so any fresh engineer or AI session understands scope boundaries.

---

### 2. Unmitigated PostgreSQL `bytea` Storage Bloat & Buffer Pool Eviction - Severity: Blocker
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** Lines 23–25, 54–56 (`Technical Context > Storage`, `Scale/Scope`)
* **Discrepancy Description**: The plan targets 10,000+ students, each uploading up to 10 documents of 5 MB, producing a potential 500 GB raw binary footprint directly within PostgreSQL:
  - PostgreSQL TOAST tables will cycle out-of-line data through `shared_buffers`, evicting hot relational index pages and catalog tables from memory.
  - Multi-megabyte binary churn creates massive Write-Ahead Log (WAL) traffic, jeopardizing backup windows and 30-day retention restoration drills.
* **Rationale & Recommendation**: 
  1. Separate `file_data` `bytea` into an isolated 1-to-1 extension table (e.g. `StudentDocumentContent`) so listing queries never scan TOAST pointers or load binary data into memory.
  2. Mandate explicit TOAST compression settings (e.g. `ALTER TABLE ... SET (toast.compression = lz4)`).
  3. Include disk volume sizing guidelines and evaluate WAL generation rate and backup feasibility for the binary storage ceiling.

---

### 3. Connection Pool & Gunicorn Worker Starvation During Document Transfers - Severity: Blocker
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** Lines 23–25, 42–44 (`Technical Context > Storage`, `Performance Goals`)
* **Discrepancy Description**: The plan specifies connecting to PostgreSQL 16+ via PgBouncer on port 6432. Long-lived query executions for 5 MB binary data transfer will pin server connections in the pool if held open during transfer. Furthermore, serving 5 MB files directly out of Django/Gunicorn across slow client network links pins synchronous WSGI worker processes for seconds, starving all normal platform endpoints (catalog browsing, login).
* **Rationale & Recommendation**:
  1. Specify PgBouncer pooling mode compatibility (Transaction vs. Session) and connection allocation limits for document endpoints.
  2. Read binary data in short dedicated read transactions and immediately release the database connection before streaming chunked data.
  3. Configure Nginx proxy buffering (`proxy_request_buffering on;`, `proxy_buffering on;`) so slow clients do not hold Gunicorn workers hostage.

---

### 4. Absence of Technical Alternatives and Trade-off Analysis - Severity: Major
* **Reviewer Lens:** `egm-design`, `egm-structural`
* **Affected Scope:** Lines 12–57 (`Technical Context`)
* **Discrepancy Description**: The Target Standard explicitly mandates an evaluation of architectural alternatives with concrete technical trade-offs. The plan asserts chosen technologies (PostgreSQL `bytea`, `django.contrib.sessions.backends.db`, Redis rate limiting, Celery) without documenting rejected options, cost, or operational trade-offs within the plan itself (or directly referencing the trade-offs documented in `research.md`).
* **Rationale & Recommendation**: Add an explicit "Alternatives Considered" subsection in `plan.md` summarizing key decisions: direct `bytea` vs. chunked relational blocks, and DB session backend vs. cached DB with read replicas.

---

### 5. High Write Contention, Session Table Bloat & Missing Cleanup Strategy - Severity: Major
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** Lines 23–25, 67 (`Technical Context`, `Constitution Check > Principle I`)
* **Discrepancy Description**: Storing user sessions in PostgreSQL database tables (`django.contrib.sessions.backends.db`) with 14-day session age creates heavy write traffic. Django does not automatically purge expired sessions from PostgreSQL. Over time, `django_session` accumulates millions of dead rows, degrading index performance and wasting database IOPS. The plan contains no operational cleanup task.
* **Rationale & Recommendation**: Specify an automated Celery Beat task or cron schedule to run `python manage.py clearsessions` daily during off-peak hours.

---

### 6. Uncalibrated Performance Targets & Misaligned Latency Assumptions - Severity: Major
* **Reviewer Lens:** `egm-design`, `egm-style`
* **Affected Scope:** Lines 38–44 (`Performance Goals`)
* **Discrepancy Description**: 
  - Argon2id is intentionally CPU- and memory-intensive (80–150 ms single-core CPU time per hash verification). Concurrently achieving `< 200 ms` login latency in a two-server topology with CSRF validation, DB session creation, and Redis checks will throttle under load.
  - Asserting `< 1000 ms for 5 MB payload` upload time fails to distinguish client network transit (which takes seconds over mobile connections) from server-side ingestion, and ignores Django's disk spooling threshold (`FILE_UPLOAD_MAX_MEMORY_SIZE` default 2.5 MB).
* **Rationale & Recommendation**: Calibrate performance numbers as server-side latency budgets / target SLOs (excluding client WAN transit), specify Argon2 hasher configuration tuning, and configure Django's `FILE_UPLOAD_MAX_MEMORY_SIZE` (e.g. 6 MB) to prevent disk spill during validation.

---

### 7. Broken Heading Anchors in Markdown Links - Severity: Nit
* **Reviewer Lens:** `egm-structural`
* **Affected Scope:** Lines 46 & 47 (`**Constraints**`)
* **Discrepancy Description**: Markdown links targeting `.specify/memory/constitution.md` use incorrect anchor slugs:
  - Line 46 uses `#principle-iii-security-first-authentication-staff-isolation--transport-hardening` instead of `#iii-security-first-authentication-staff-isolation--transport-hardening`.
  - Line 47 uses `#principle-i-single-orm-postgresql-persistence--exact-monetary-integrity` instead of `#i-single-orm-postgresql-persistence--exact-monetary-integrity`.
* **Rationale & Recommendation**: Correct the anchor slugs to match the generated GitHub Markdown header anchors.

---

### 8. Unspecified Failure Mode & Fallback for Redis Rate Limiter - Severity: Nit
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** Lines 25, 41 (`Technical Context`)
* **Discrepancy Description**: The plan fails to define the fallback policy when Redis is unreachable. If it fails closed, all logins are blocked; if it fails open, brute-force protection is bypassed.
* **Rationale & Recommendation**: Explicitly document whether rate limiter failures fail open with high-priority logging, or fail closed, and specify Redis socket timeouts (e.g. 500 ms).

---

### 9. Rhetorical Superlatives & Wordy Summary - Severity: Nit
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** Lines 9, 46–50 (`Summary`, `Constraints`)
* **Discrepancy Description**: Summary is a 107-word run-on block duplicating downstream constraints. Constraints use repetitive rhetorical superlatives ("Absolute prohibition", "strictly forbidden", "strictly capped", "restricted strictly") instead of objective RFC 2119 keywords (`MUST`, `MUST NOT`).
* **Rationale & Recommendation**: Split summary into clear domain sentences; replace rhetorical superlatives with objective RFC 2119 imperatives.

---

### 10. Defensive Inactive-Feature Caveats - Severity: Nit
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** Line 79 (`Constitution Check > Principle III`)
* **Discrepancy Description**: The statement "Student TOTP inactive in v1; TOTP 2FA reserved exclusively for staff in Django Admin" introduces an unprompted defensive disclaimer about an out-of-scope feature.
* **Rationale & Recommendation**: Classify as `CALIBRATE`: state only what is enforced: `TOTP 2FA enforced exclusively for staff access via Django Admin.`
