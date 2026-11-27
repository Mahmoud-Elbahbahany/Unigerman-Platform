# Goldfish Zoom Out Review Report (Stage 5)

**Target:** `specs/005-auth-document-vault/plan.md` (Lines 1..174)

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-zoom-out` | completed |
| `egm-inventive-catalyst` | completed |

---

## Prioritized Findings (Blockers -> Major -> Nits)

### 1. Existing DocumentVaultRecord Duplication & Schema Divergence - Severity: Major
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Lines 64, 125, 135 (`Constitution Check`, `Project Structure`)
* **Discrepancy Description**: The codebase already defines `DocumentVaultRecord` in `backend/common/models.py` (lines 71–131) under table `common_document_vault` with PostgreSQL `bytea` storage, 5 MB check constraint (`chk_doc_vault_size`), and MIME check constraint (`chk_doc_vault_mime`). The implementation plan introduces a new model `StudentDocument` in `backend/authentication/infrastructure/models.py` targeting `authentication_student_document` with differing field naming (`category` vs `document_type`, `user` vs `student_id`) without specifying whether `common.DocumentVaultRecord` is deprecated, migrated, or replaced.
* **Rationale & Recommendation**: Creating two parallel document vault models creates schema divergence, duplicate database tables, and dead technical debt. Either explicitly consolidate on and extend `common.DocumentVaultRecord`, or document an explicit migration and deprecation path in `plan.md`.

---

### 2. Multi-Device Session Invalidation O(N) Table Scan Bottleneck - Severity: Major
* **Reviewer Lens:** `egm-zoom-out`, `egm-inventive-catalyst`
* **Affected Scope:** Lines 9, 77, 123 (`Summary`, `Constitution Check`, `Project Structure`)
* **Discrepancy Description**: The plan mandates that a password reset "purges all active database sessions across devices". Per `research.md §4.3`, this is achieved by scanning `django.contrib.sessions.models.Session`, decoding session data blobs in Python memory, and deleting matching entries. This accepts an O(N) full table scan and deserialization bottleneck, causing severe CPU spikes and database contention as active sessions scale.
* **Rationale & Recommendation**: Invert session revocation from physical table scanning to cryptographic validity verification (TRIZ Inversion #5). Leverage Django’s built-in `AbstractBaseUser.get_session_auth_hash()` / `update_session_auth_hash()` (or maintain a `session_version` counter on `CustomUser`). When password rotation occurs, updating the password hash invalidates all other active session cookies on their next request in O(1) time without scanning database rows. Alternatively, maintain an indexed intermediary table `UserSession(user_id, session_key)` to allow O(1) indexed deletion.

---

### 3. Monolithic Entity Coupling vs. Document List Memory Overhead - Severity: Major
* **Reviewer Lens:** `egm-inventive-catalyst`
* **Affected Scope:** Lines 9, 47, 125 (`Summary`, `Technical Context`, `Project Structure`)
* **Discrepancy Description**: `StudentDocument` stores document metadata (`filename`, `file_size_bytes`, `mime_type`, `category`) and the raw binary payload (`file_data bytea` up to 5 MB) within a single database table. Listing a student's 10 uploaded documents on `/profile` or performing quota checks will retrieve up to 50 MB of binary payload over the database connection into Django WSGI memory unless every query strictly defers the column.
* **Rationale & Recommendation**: Apply TRIZ Segmentation #1 or Extraction #2: Either partition the entity into `DocumentMetadata` and `DocumentBinary` with a 1-to-1 relation, or mandate `.defer('file_data')` at the repository port boundary for all listing and quota queries.

---

### 4. Synchronous WSGI Binary Buffering vs. Worker Starvation - Severity: Major
* **Reviewer Lens:** `egm-inventive-catalyst`
* **Affected Scope:** Lines 42–43, 128 (`Technical Context`, `Project Structure`)
* **Discrepancy Description**: Serving 5 MB files directly via `HttpResponse(doc.file_data)` loads the entire binary blob into a contiguous Python heap buffer and binds a synchronous Gunicorn WSGI worker for the duration of the client socket transfer. Under slow mobile network conditions, concurrent document previews/downloads will exhaust the limited Gunicorn worker pool, starving critical auth endpoints.
* **Rationale & Recommendation**: Apply TRIZ Intermediary #8 & Segmentation #1: Use `FileResponse(io.BytesIO(doc.file_data))` with chunked streaming and enable Nginx proxy buffering (`X-Accel-Buffering: yes`) so Django flushes binary bytes to local Nginx over loopback immediately, releasing WSGI workers while Nginx handles slow client transfers.

---

### 5. YAGNI Premature Client Session Polling - Severity: Major
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Line 144 (`Project Structure`)
* **Discrepancy Description**: The plan specifies `frontend/src/context/AuthContext.tsx` with "session polling". With 14-day database-backed session cookies, polling the server periodically is unnecessary overhead that generates pointless HTTP traffic and constant PostgreSQL session lookups.
* **Rationale & Recommendation**: Eliminate background polling loops. Use reactive state management: check the session once on initial application mount (`GET /api/v1/auth/me/`) and react to HTTP 401 Unauthorized responses via TanStack Query and API interceptors.

---

### 6. Altitude Drop into File Tree Weeds without Architectural Interaction Flow - Severity: Major
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Lines 91–174 (`Project Structure`)
* **Discrepancy Description**: Over 45% of `plan.md` consists solely of a directory tree listing speculative individual source files (`dto.py`, `ports.py`, `views.py`), yet the document omits the high-level architectural interaction flow (how CORS credentials, CSRF handshake, database session validation, Redis rate limiting, and PostgreSQL `bytea` streaming interact end-to-end) and lacks a staged phase rollout sequence.
* **Rationale & Recommendation**: Replace speculative boilerplate file listings with concrete component boundaries, interaction sequences, and phase-by-phase rollout milestones.

---

### 7. Unnecessary Heavy C-Dependency (`python-magic`) - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Lines 20, 131 (`Technical Context`, `Project Structure`)
* **Discrepancy Description**: The plan introduces `python-magic`, which requires underlying system C-libraries (`libmagic1`) to be installed and maintained across host environments and Docker containers.
* **Rationale & Recommendation**: Because allowed formats are strictly restricted to JPEG, PNG, and PDF, inspecting the first 8–16 bytes directly via lightweight Python byte comparison (`b'%PDF-'`, `b'\xFF\xD8\xFF'`, `b'\x89PNG\r\n\x1a\n'`) is zero-dependency, container-portable, and simpler.

---

### 8. Over-Abstraction of Django Auth Primitives - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Lines 117–130 (`Project Structure`)
* **Discrepancy Description**: Wrapping Django's standard session authentication (`authenticate`, `login`, `logout`) in redundant domain entities (`UserEntity`), ports, and use-case DTOs introduces excessive pass-through boilerplate.
* **Rationale & Recommendation**: Clarify that Clean Architecture isolation focuses on custom domain rules (document quotas, soft-verification gates, token expiration rules), while standard Django authentication session lifecycles interface directly with DRF serializers and views.

---

### 9. Strict Account/IP Rate Limiting Collateral Lockouts - Severity: Nit
* **Reviewer Lens:** `egm-inventive-catalyst`
* **Affected Scope:** Lines 41, 74, 130 (`Technical Context`, `Constitution Check`, `Project Structure`)
* **Discrepancy Description**: Imposing a hard 5-attempt limit per IP across 15 minutes can cause campus-wide or dorm-wide denial of service when hundreds of students share a single public NAT IP.
* **Rationale & Recommendation**: Apply TRIZ Dynamics #6: Differentiate account threshold (5 failed attempts per email) from origin IP threshold (higher limit such as 25–50 attempts or progressive delays/tarpitting) to prevent shared-network denial of service.
