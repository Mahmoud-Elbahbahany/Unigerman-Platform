# Goldfish Intermediate Zoom Out Review Report (Stage 8)

**Target:** `specs/005-auth-document-vault/plan.md` (Full file, Lines 1..174)

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-zoom-out` | completed |

---

## Executive Architectural Assessment

The implementation plan provides a robust technical foundation aligned with the UniGerman Constitution (database-backed cookie sessions, single-ORM PostgreSQL persistence, and strict client-side credential protection). However, a high-altitude re-evaluation in light of Stages 5, 6, and 7 reveals two critical architecture dead-ends and several areas of over-engineering:

1. **Framework-Incompatible Clean Architecture Over-Abstraction**: Wrapping standard Django authentication in pure Python domain entities, ports, and DTOs creates an artificial, unidiomatic translation layer that directly conflicts with Django's native authentication and session framework (`django.contrib.auth.login` expects concrete ORM user instances with backend tracking).
2. **Entity Duplication & Wheel Reinvention**: The plan introduces `StudentDocument` in `backend/authentication/` despite the codebase already possessing a fully constrained, indexed `DocumentVaultRecord` in `backend/common/models.py` (lines 71–131).
3. **Over-Engineering in Proposed Mitigations**: Complex mitigations proposed in earlier review stages—such as multi-table relational splitting for binary storage, custom intermediary session tables, or ASGI streaming services—must be resisted. PostgreSQL native TOAST out-of-line storage with QuerySet `.defer('file_data')`, Django's native `update_session_auth_hash()`, and standard Nginx reverse proxy buffering achieve the exact same performance and security isolation at a fraction of the architectural complexity.

---

## Prioritized Findings (Blockers -> Major -> Nits)

### 1. Framework-Incompatible Domain Over-Abstraction vs. Django Auth Primitives - Severity: Blocker
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Lines 86–88, 117–130 (`Constitution Check > Principle VII`, `Project Structure > Source Code`)
* **Discrepancy Description**: The plan proposes a multi-layered Clean Architecture layout within `backend/authentication/` featuring `UserEntity`, `TokenEntity`, `ports.py`, `dto.py`, and `repositories.py`. For standard authentication (register, login, logout, password reset), this introduces a 5-layer pass-through abstraction onion (`View -> Serializer -> UseCase -> DTO -> Repository -> Model`) that does nothing more than re-map attributes.
* **Architectural Dead-End**: Django's core authentication and session machinery (`django.contrib.auth.authenticate`, `django.contrib.auth.login`, `django.contrib.sessions`) is intrinsically coupled to `AbstractBaseUser` ORM model instances. Passing disconnected domain entities (`UserEntity`) into Django's session engine breaks `login(request, user)` (which expects `user.backend` and model attributes) or forces hacky manual synchronization adapters.
* **Simplicity Remedy**: Pragmatic Clean Architecture in a Django modular monolith should isolate *custom domain rules* (document vault quotas, upload magic-byte verification, action token TTL calculations, soft-gate verification permissions), while allowing DRF serializers and views to interface directly with Django's native `CustomUser` model and `authenticate()` / `login()` primitives. Eliminate redundant `UserEntity`, `TokenEntity`, and pass-through DTOs.

---

### 2. Unreconciled Entity Duplication of `common.DocumentVaultRecord` - Severity: Blocker
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Lines 9, 64, 125, 135 (`Summary`, `Constitution Check > Principle I`, `Project Structure > Source Code`)
* **Discrepancy Description**: The codebase already implements `DocumentVaultRecord` in `backend/common/models.py` (lines 71–131) with PostgreSQL `bytea` storage, 5 MB check constraint (`chk_doc_vault_size`), MIME constraint (`chk_doc_vault_mime`), and UUID primary key. The plan specifies introducing a new model `StudentDocument` in `backend/authentication/infrastructure/models.py` targeting a separate table `authentication_student_document`.
* **Architectural Risk**: Introducing a parallel document vault model creates schema divergence, duplicate database tables, and unmaintained dead debt.
* **Simplicity Remedy**: Enforce codebase reuse. Either:
  1. Consolidate entirely on `common.models.DocumentVaultRecord` by extending it with a foreign key to `settings.AUTH_USER_MODEL` and category choices, OR
  2. Explicitly document that `common.DocumentVaultRecord` was an early scaffolding placeholder that is formally deprecated and replaced by `authentication.StudentDocument`, including the migration path.

---

### 3. Session Revocation: Over-Complicated Custom Solutions vs. Native Auth Hash - Severity: Major
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Lines 9, 77, 123 (`Summary`, `Constitution Check > Principle III`, `Project Structure`)
* **Discrepancy Description**: The plan states that password reset "purges all active database sessions across devices". Per research §4.3, this is achieved by an O(N) full table scan decoding session blobs in Python memory. Earlier reviews debated introducing an indexed intermediary table `UserSession(user_id, session_key)` to track sessions.
* **Over-Engineering Evaluation**: Maintaining a custom `UserSession` tracking table introduces dual-write synchronization complexity, foreign key overhead, and dangling session cleanup bugs.
* **Simplicity Remedy**: Leverage Django’s built-in cryptographic session invalidation: `AbstractBaseUser.get_session_auth_hash()` and `update_session_auth_hash()`. When a password reset occurs, Django's native `user.set_password()` rotates the password hash. Django's `AuthenticationMiddleware` verifies the session's auth hash on every incoming request. All active sessions across all devices are immediately invalidated in O(1) time without scanning `django_session` or introducing a new tracking table.

---

### 4. Binary Storage Isolation: Simplicity via QuerySet `.defer()` and Nginx Buffering - Severity: Major
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Lines 23–25, 42–43, 128 (`Technical Context > Storage`, `Performance Goals`, `Project Structure`)
* **Discrepancy Description**: Critic Stage 7 raised concerns about PostgreSQL buffer bloat and Gunicorn worker starvation when handling 5 MB `bytea` uploads and downloads. Proposing to split the entity into two physical tables (`DocumentMetadata` and `DocumentBinary`) or creating an ASGI streaming microservice adds heavy relational joins and extra operational complexity.
* **High-Altitude Simplicity Remedy**:
  1. **Storage/Memory:** PostgreSQL natively stores attributes > 2 KB out-of-line in separate TOAST tables. The main table only stores a 32-byte pointer. Enforcing `.defer('file_data')` at the repository/manager level ensures that document listing queries and quota checks *never* load binary payloads into Django memory. No secondary 1-to-1 table is needed.
  2. **Worker Starvation:** Instead of complex streaming microservices, leverage standard Nginx reverse proxy buffering (`proxy_buffering on;`, `proxy_request_buffering on;`) and `X-Accel-Buffering: yes`. Django writes the 5 MB payload rapidly over localhost loopback to Nginx, immediately freeing the Gunicorn worker, while Nginx handles the slow mobile client transfer.

---

### 5. Altitude Drop into Speculative File Trees Omitting Architectural Interaction & Rollout - Severity: Major
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Lines 91–170 (`Project Structure`)
* **Discrepancy Description**: Over 45% of `plan.md` is an exhaustive list of speculative leaf files (`LoginModal.tsx`, `RegisterModal.tsx`, `dto.py`, `ports.py`, `tasks.py`), representing an altitude drop into implementation weeds. Meanwhile, the plan omits critical high-level architectural interactions:
  - The end-to-end credentialed CORS & CSRF handshake between React 19 SPA and Django REST Framework.
  - The phase-by-phase rollout sequence (Phase 1: Custom User & DB Sessions; Phase 2: Celery Email Verification; Phase 3: Document Vault & Nginx Buffering).
* **Simplicity Remedy**: Replace the exhaustive file trees with component boundary diagrams, an end-to-end authentication lifecycle interaction sequence, and a clear phased implementation roadmap.

---

### 6. YAGNI Premature Client Session Polling - Severity: Major
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Line 144 (`Project Structure > Source Code`)
* **Discrepancy Description**: Line 144 specifies `frontend/src/context/AuthContext.tsx` with "session polling". The system employs 14-day database-backed HTTP session cookies. Active polling is a classic YAGNI violation that generates unnecessary network chatter and constant PostgreSQL session table read queries.
* **Simplicity Remedy**: Adopt reactive authentication state: check current session on initial application mount (`GET /api/v1/auth/me/` via TanStack Query) and react to HTTP 401 Unauthorized responses via standard fetch/axios response interceptors.

---

### 7. Heavy External C-Dependency (`python-magic`) for Trivial File Signatures - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Lines 20, 131 (`Technical Context > Primary Dependencies`, `Project Structure`)
* **Discrepancy Description**: The plan lists `python-magic` as a primary backend dependency, requiring `libmagic1` system C-libraries across host and Docker environments. The vault accepts strictly three formats: JPEG, PNG, and PDF.
* **Simplicity Remedy**: Use a clean 10-line Python helper reading the first 16 header bytes (`b'\xFF\xD8\xFF'` for JPEG, `b'\x89PNG\r\n\x1a\n'` for PNG, `b'%PDF-'` for PDF). It is zero-dependency, container-portable, and immune to C-library vulnerabilities.

---

### 8. Unhandled Operational Session Bloat (`django_session`) - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Lines 24, 67 (`Technical Context`, `Constitution Check > Principle I`)
* **Discrepancy Description**: Database-backed sessions (`django.contrib.sessions.backends.db`) generate permanent row accumulation because Django does not automatically purge expired sessions from PostgreSQL.
* **Simplicity Remedy**: Specify a simple automated maintenance task (e.g. Celery Beat periodic task or daily cron running `python manage.py clearsessions`) to keep the session table lean and prevent IOPS degradation.
