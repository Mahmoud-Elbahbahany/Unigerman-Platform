# Implementation Plan: Student Authentication, Profile Management & PostgreSQL Document Vault

**Branch**: `005-auth-document-vault` | **Date**: 2026-11-27 | **Spec**: [spec.md](spec.md)

---

## 1. Summary

This feature delivers the student authentication, profile management, and binary document vault subsystems for the UniGerman Platform:
- `CMP-004`: Persistence Layer / PostgreSQL
- `CMP-005`: Authentication & Security Subsystem
- `CMP-007`: Celery Background Worker

The implementation introduces a custom UUID-backed User model with Argon2id password hashing, database-backed session authentication (`HttpOnly`, `Secure`, `SameSite=Lax` cookies with CSRF token verification and zero tokens in client `localStorage`), Redis-backed login rate limiting (15-minute lockout after 5 failed attempts), asynchronous single-use expiring recovery links via Celery SMTP (30-minute password reset, 24-hour verification), self-service account deletion preserving historical paid orders (`user_id = NULL`) for Egyptian commercial compliance, and a PostgreSQL `bytea` binary document vault with pure-Python header validation (JPEG, PNG, PDF only; 5 MB cap; max 10 documents per student) supporting inline browser preview and download with `Cache-Control: private, no-store`.

---

## 2. Problem Statement

1. **Vulnerability of Client-Side Token Storage**: Storing long-lived bearer JWTs in browser `localStorage` leaves student identities vulnerable to cross-site scripting (XSS) extraction. The platform requires database-backed sessions with `HttpOnly`, `Secure`, and `SameSite` cookies.
2. **PII and Academic Credential Protection**: Educational consulting for German visa and university admission (UniAssist, APS) requires handling sensitive student PII, high school diplomas (*Thanaweya Amma*, *IGCSE*), language certificates (*Goethe-Zertifikat*), and passports under Egyptian Consumer Law 181/2018. Third-party cloud object storage (S3/R2) introduces external leak vectors and contradicts [Constitution Principle I](../../.specify/memory/constitution.md#i-single-orm-postgresql-persistence--exact-monetary-integrity).
3. **Brute-Force and Enumeration Risks**: Public authentication interfaces require strict rate limiting (5 failed attempts per 15 minutes) and uniform timing-safe responses to prevent credential stuffing and user enumeration.
4. **Relational Integrity upon Account Deletion**: When students exercise their right to delete their personal accounts, personal credentials and uploaded documents must be permanently erased, while completed commercial orders must be retained with `user_id = NULL` to satisfy Egyptian tax and audit regulations.

---

## 3. Goals & Non-Goals

### Goals
- **Custom User Model**: UUIDv4 primary key, email-as-username (`USERNAME_FIELD = "email"`), Argon2id password hasher (`django.contrib.auth.hashers.Argon2PasswordHasher`), minimum 12-character passwords without restrictive composition rules.
- **Session Authentication Boundary**: Standard Django database-backed sessions (`django.contrib.sessions.backends.db`) with `sessionid` (`HttpOnly`, `Secure`, `SameSite=Lax`, 14-day lifetime) and `csrftoken` cookies, verified on all state-changing endpoints (`POST`, `PUT`, `PATCH`, `DELETE`).
- **Enumeration-Safe Rate Limiting**: Redis cache-aside rate limiting enforcing a 15-minute lockout upon 5 failed login attempts per account or IP, returning HTTP 429 Too Many Requests with a `Retry-After` header.
- **Asynchronous Token Workflows**: Single-use 24-hour signup verification links (soft-gate: login allowed, checkout and vault uploads gated) and 30-minute password reset links dispatched via Celery SMTP workers over TLS.
- **O(1) Multi-Device Session Invalidation**: Leveraging Django's native `AbstractBaseUser.get_session_auth_hash()` to invalidate all active sessions across devices upon password reset without scanning database session tables.
- **PostgreSQL Binary Document Vault**: Reusing and extending `common.models.DocumentVaultRecord` in table `common_document_vault` with `bytea` storage, 5 MB check constraint, pure-Python magic-byte inspection (JPEG, PNG, PDF only), 10-document quota per student, and `.defer('file_data')` to eliminate TOAST buffer bloat.
- **Worker Starvation Mitigation**: Nginx reverse proxy buffering (`proxy_buffering on;`, `X-Accel-Buffering: yes`) and `FILE_UPLOAD_MAX_MEMORY_SIZE = 6291456` (6 MB) ensuring fast loopback transfers from Django/Gunicorn to Nginx.
- **Self-Service Account Deletion**: Password-confirmed student account deletion purging credentials, sessions, and vault files while preserving historical paid orders (`user_id = NULL`).
- **Bilingual Accessible SPA**: React 19 views (Login, Register, Forgot Password, Reset Password, Profile Dashboard, and Document Vault) supporting English and Arabic RTL mirroring with visible `loading`, `empty`, `error`, and `success` states.

### Non-Goals
- **External Cloud Object Storage**: Third-party storage (AWS S3, Cloudflare R2, MinIO) is strictly excluded by [Constitution Principle I](../../.specify/memory/constitution.md#i-single-orm-postgresql-persistence--exact-monetary-integrity).
- **Client-Side Auth Tokens**: Zero authentication tokens (JWTs, session keys) stored in `localStorage` or `sessionStorage` per [Constitution Principle III](../../.specify/memory/constitution.md#iii-security-first-authentication-staff-isolation--transport-hardening).
- **Student 2FA / TOTP in v1**: Student TOTP setup is out of scope in the v1 React SPA; `is_totp_enabled` defaults to `False`. TOTP 2FA is reserved exclusively for staff in Django Admin.
- **Staff Administration in SPA**: Staff access to other students' records stays exclusively inside Django Admin on the backend server.
- **Client-Side Session Polling**: No background polling loops in `AuthContext.tsx`; session state is fetched on mount and validated via HTTP 401 response interceptors.

---

## 4. Proposed Architecture & System Topologies

```mermaid
flowchart TD
    subgraph Client ["Client Layer (React 19 SPA)"]
        SPA["React SPA<br/>(AuthContext, Modals, Profile, Vault)"]
    end

    subgraph Edge ["Edge Reverse Proxy"]
        Nginx["Nginx Reverse Proxy<br/>(TLS, 5MB upload limit, proxy_buffering on)"]
    end

    subgraph BackendTopology ["Backend Server (6-Service Docker Topology)"]
        Gunicorn["Gunicorn WSGI / Django 6.1<br/>(Session Middleware, Argon2, Clean Arch)"]
        Celery["Celery Worker<br/>(Transactional SMTP over TLS)"]
        PgBouncer["PgBouncer<br/>(Transaction Connection Pooling)"]
        Postgres["PostgreSQL 16+<br/>(User, Token, bytea Document Vault, Sessions)"]
        Redis["Redis 7+<br/>(Login Rate Limiter, Celery Broker)"]
    end

    SPA -->|HTTPS REST with credentials & X-CSRFToken| Nginx
    Nginx -->|HTTP reverse proxy / fast loopback| Gunicorn
    Gunicorn -->|Auth credentials & Sessions| PgBouncer
    Gunicorn -->|Rate limit checks / increments| Redis
    Gunicorn -->|Enqueue email tasks| Redis
    Redis -->|Consume tasks| Celery
    Celery -->|SMTP over TLS| MailProvider["Transactional SMTP"]
    PgBouncer --> Postgres
```

### Component Architecture & Clean Architecture Bounded Context
The subsystem is encapsulated in `backend/authentication/` (`CMP-005`), interfacing with `common.models.DocumentVaultRecord` (`CMP-004`) and Celery email workers (`CMP-007`):
- **Domain Layer (`backend/authentication/domain/`)**: Pure business logic, value objects, domain exceptions (`InvalidCredentialsError`, `DocumentQuotaExceededError`, `UnverifiedEmailError`), and repository interfaces. Free of Django, DRF, and Celery imports per [Constitution Principle VII](../../.specify/memory/constitution.md#vii-modular-monolith--clean-architecture-per-module).
- **Application Layer (`backend/authentication/application/`)**: Use cases coordinating domain rules (`RegisterStudent`, `LoginStudent`, `VerifySignupEmail`, `ResetPassword`, `UploadDocument`, `DeleteAccount`).
- **Infrastructure Layer (`backend/authentication/infrastructure/`)**: Framework adapters implementing domain ports:
  - Custom User model (`authentication.models.User`) and Token model (`authentication.models.AuthToken`).
  - Document vault adapter delegating to `common.models.DocumentVaultRecord` with `.defer('file_data')`.
  - Pure Python magic-byte validator (`common.validators.validate_document_bytes`).
  - Redis-backed rate limiter (`rate_limiters.py`).
  - Celery asynchronous email tasks (`tasks.py`).
  - DRF serializers and views (`serializers.py`, `views.py`).

---

## 5. Alternatives Considered & Trade-Off Analysis

1. **Document Vault Model: Consolidating on `common.models.DocumentVaultRecord` vs Creating `authentication.StudentDocument`**:
   - *Evaluated*: Step 001 already created and migrated `DocumentVaultRecord` in `backend/common/models.py` with `table = "common_document_vault"`, `bytea` storage, 5 MB check constraint (`chk_doc_vault_size`), and MIME type check constraint (`chk_doc_vault_mime`).
   - *Decision*: Consolidate on `common.models.DocumentVaultRecord` by adding a foreign key `user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, null=True, blank=True, related_name="vault_documents")`. This avoids table duplication, reuses existing migration coverage, and aligns `backend/tests/test_vault.py`.
2. **Magic-Byte Inspection: Pure Python Byte Verification vs `python-magic` C-Library**:
   - *Evaluated*: Relying on `python-magic` (which requires the system C-library `libmagic1`).
   - *Decision*: Use pure-Python byte inspection (`common.validators.validate_document_bytes`) checking the first 16 bytes for `%PDF-`, `\xFF\xD8\xFF`, and `\x89PNG\r\n\x1a\n` and inspecting the first 1024 bytes for disallowed XML/HTML/ELF/PE headers. This eliminates external C-library runtime failures and reduces Docker container build weight.
3. **Multi-Device Session Invalidation: Django Native Session Auth Hash vs Table Scan**:
   - *Evaluated*: Querying `django_session` table and decoding Python session pickles in an O(N) loop to purge user sessions upon password reset.
   - *Decision*: Use Django's native `AbstractBaseUser.get_session_auth_hash()`. When a student resets their password, the password hash rotates automatically. On subsequent requests from other devices, Django's `AuthenticationMiddleware` verifies the session auth hash against the database user in O(1) time and rejects the stale session, eliminating O(N) database scans.
4. **Session Storage: Database-Backed Sessions vs Redis Sessions**:
   - *Evaluated*: Storing sessions in Redis for fast in-memory access.
   - *Decision*: Use database-backed sessions (`django.contrib.sessions.backends.db`) per Constitution Principles I & III. PostgreSQL guarantees durability across restarts, simplifies single-volume backups, and keeps Redis strictly dedicated to cache-aside catalog JSON and Celery task broker.

---

## 6. Technical Context & Calibrated Server-Side Latency Budgets

**Language/Version**:
- Backend: Python 3.15.2
- Frontend: TypeScript 5.8+ (Strict Mode), Node.js 26.13.1 LTS ("Lithium")

**Primary Dependencies**:
- Backend: Django 6.1.3, Django REST Framework 3.16+, Celery 5.4+, `argon2-cffi` 23+, `django-cors-headers`, `redis` 5+
- Frontend: React 19.3.1, React Router 7+, TanStack Query 5+, React Hook Form 7+, Zod 3+, `react-i18next`, Tailwind CSS 4+

**Storage & Infrastructure**:
- PostgreSQL 16+ via PgBouncer on port 6432 (`bytea` document storage <= 5 MB, relational tables, database sessions).
- Redis 7+ on port 6379 (rate limiter cache-aside, Celery message broker).
- 6-service Docker Compose topology: `nginx`, `backend` (Django/Gunicorn), `celery_worker`, `pgbouncer`, `postgres`, `redis`.

**Server-Side Latency Budgets (Target SLOs, excluding client network transit)**:
- Session login & password verification (Argon2id): < 150 ms server processing
- Forgot-password & verification task enqueue: < 30 ms server processing
- Redis rate limiter check: < 15 ms
- Document metadata listing with `.defer('file_data')`: < 25 ms for 10 records
- Document upload stream & validation: < 350 ms server processing for 5 MB payload
- Document stream delivery to Nginx: < 100 ms server transfer over loopback

**Constraints & Settings**:
- `FILE_UPLOAD_MAX_MEMORY_SIZE = 6291456` (6 MB) to prevent disk spooling during file upload inspection.
- Upload size strictly capped at 5 MB (5,242,880 bytes) at both Nginx (`client_max_body_size 5M`) and Django layers.
- Redis connection failure policy: Fail-open with high-priority error logging to prevent total login outage during transient cache blips.
- Daily session cleanup scheduled via Celery Beat executing `python manage.py clearsessions`.

---

## 7. Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Principle I: Single-ORM PostgreSQL Persistence & Exact Monetary Integrity**:
  - `PASS`: Documents stored directly in PostgreSQL `bytea` columns in `common_document_vault` capped at 5 MB; magic bytes enforce JPEG/PNG/PDF only; external object storage (S3/R2) completely excluded; user sessions in database session store.
- **Principle II: Two-Server Architecture**:
  - `PASS`: Standalone React 19 SPA and Django REST Framework backend communicate strictly over network HTTP APIs with credentials (`credentials: 'include'`) and CSRF tokens; zero direct DB access from frontend.
- **Principle III: Security-First Authentication & Staff Isolation**:
  - `PASS`: Argon2id password hashing (min 12 chars); database-backed sessions with `HttpOnly`, `Secure`, `SameSite=Lax` cookies; zero tokens in `localStorage`; 15-minute lockout for 5 failed attempts; uniform enumeration-safe responses; 30-minute password reset link invalidating all sessions via session auth hash; self-service account deletion preserving historical paid orders (`user_id = NULL`); student TOTP inactive in v1 SPA.
- **Principle IV: Abstracted Payment Gateway & Idempotent Processing**:
  - `PASS`: Account self-deletion disassociates user references (`user_id = NULL`) on paid orders, preserving Paymob transaction records and commercial audit trails without corrupting payment state.
- **Principle V: Reproducible Two-Server Topology & Observability**:
  - `PASS`: Backend secrets originate from environment variables; structured JSON logging explicitly sanitizes passwords, session cookies, CSRF tokens, and document bytes.
- **Principle VI: Bilingual RTL-Ready UX & Mandatory Screen States**:
  - `PASS`: All auth modals, verification banners, and profile screens support English and Arabic RTL mirroring with mobile-first 375px layouts and visible `loading`, `empty`, `error`, `success` states.
- **Principle VII: Modular Monolith & Clean Architecture per Module**:
  - `PASS`: `backend/authentication/` structured with clean separation: pure domain entities & ports, application use cases, and framework infrastructure adapters.

---

## 8. Execution Phases, Rollout Milestones & Verification Checkpoints

### Phase 1: Foundation & Custom User Model
- **Scope**: Initialize `backend/authentication/` app, configure `AUTH_USER_MODEL = "authentication.User"` with Argon2 password hasher, create `CustomUser` model with UUIDv4, email credential, `is_email_verified`, `is_totp_enabled`, generate initial migration, and establish frontend types and translations.
- **Verification Checkpoint**:
  ```bash
  docker compose exec django python manage.py makemigrations authentication
  docker compose exec django python manage.py migrate
  docker compose exec django pytest backend/tests/test_auth_session.py -k "test_custom_user_creation"
  ```

### Phase 2: Authentication API & Redis Rate Limiter
- **Scope**: Implement login, logout, me, and CSRF endpoints. Implement Redis-backed `LoginRateLimiter` with 15-minute lockout upon 5 failed attempts per account/IP. Build `AuthContext.tsx` with TanStack Query and create `LoginModal.tsx` and `RegisterModal.tsx`.
- **Verification Checkpoint**:
  ```bash
  docker compose exec django pytest backend/tests/test_auth_session.py backend/tests/test_rate_limit.py -v
  docker compose exec frontend npm run test:unit -- src/components/auth/
  ```

### Phase 3: Celery Email Workflows (Verification & Password Reset)
- **Scope**: Implement `AuthToken` model for 24-hour verification links and 30-minute password reset links. Implement Celery SMTP tasks over TLS. Wire up `POST /auth/forgot-password/` and `POST /auth/reset-password/` with O(1) multi-device session invalidation. Implement `ForgotPasswordModal.tsx` and `ResetPasswordPage.tsx`.
- **Verification Checkpoint**:
  ```bash
  docker compose exec django pytest backend/tests/test_password_reset.py -v
  docker compose logs --tail=50 celery_worker | grep "email"
  ```

### Phase 4: Document Vault & Nginx Buffering
- **Scope**: Consolidate `common.models.DocumentVaultRecord` with `user` foreign key and `.defer('file_data')`. Enforce pure-Python magic-byte validation (JPEG, PNG, PDF only), 5 MB cap, and 10-document quota. Implement dual inline preview and attachment download with `Cache-Control: private, no-store`. Build `DocumentVaultView.tsx` with drag-and-drop dropzone and preview modal.
- **Verification Checkpoint**:
  ```bash
  docker compose exec django pytest backend/tests/test_vault.py backend/tests/test_document_vault.py -v
  ```

### Phase 5: Student Profile & Account Lifecycle
- **Scope**: Implement `/profile/` endpoints (phone update, password change retaining current session, email change confirmation). Implement student self-service account deletion permanently erasing credentials and vault files while setting `Order.user_id = NULL`. Build `ProfilePage.tsx` and deletion modal.
- **Verification Checkpoint**:
  ```bash
  docker compose exec django pytest backend/tests/test_profile_lifecycle.py -v
  docker compose exec frontend npm run test:unit
  ```

---

## 9. Project Structure

### Documentation Manifest (this feature)

```text
specs/005-auth-document-vault/
├── spec.md              # Feature specification with prioritized user stories
├── plan.md              # This implementation plan
├── research.md          # Technical decisions and architectural rationale
├── data-model.md        # Relational schema, check constraints, state transitions
├── quickstart.md        # End-to-end verification commands and scenarios
├── contracts/           # API contracts
│   └── auth-api.json    # OpenAPI 3.1.0 contract for authentication & document vault
├── checklists/          # Quality checklists
│   └── requirements.md  # 16/16 validation checklist
└── tasks.md             # Tasks decomposition (generated by /speckit-tasks)
```

### Source Code Tree Layout & Operations

```text
backend/
├── config/
│   ├── settings.py                          # [MODIFY] Register 'authentication' app & AUTH_USER_MODEL, configure Argon2
│   └── urls.py                              # [MODIFY] Mount /api/v1/auth/, /api/v1/profile/, /api/v1/documents/
├── common/
│   ├── models.py                            # [MODIFY] Consolidate DocumentVaultRecord with user FK (related_name="vault_documents")
│   └── validators.py                        # [EXISTING] validate_document_bytes (5MB cap, magic bytes)
├── authentication/                          # [CREATE] Clean Architecture Bounded Context (CMP-005)
│   ├── __init__.py                          # [CREATE] Package initializer
│   ├── apps.py                              # [CREATE] AppConfig (name: "authentication")
│   ├── domain/                              # [CREATE] Pure domain business rules
│   │   ├── __init__.py                      # [CREATE] Domain initializer
│   │   ├── entities.py                      # [CREATE] UserEntity, DocumentEntity, TokenEntity
│   │   ├── exceptions.py                    # [CREATE] Domain exceptions (InvalidCredentials, QuotaExceeded)
│   │   └── ports.py                         # [CREATE] Repository interfaces
│   ├── application/                         # [CREATE] Application use cases
│   │   ├── __init__.py                      # [CREATE] Application initializer
│   │   ├── dto.py                           # [CREATE] Input/output DTOs
│   │   ├── use_cases.py                     # [CREATE] Register, Login, VerifyEmail use cases
│   │   ├── password_reset_use_cases.py      # [CREATE] RequestPasswordReset, ResetPassword use cases
│   │   ├── document_use_cases.py            # [CREATE] UploadDocument, ListDocuments, DeleteDocument use cases
│   │   └── profile_use_cases.py             # [CREATE] UpdateProfile, ChangePassword, DeleteAccount use cases
│   ├── infrastructure/                      # [CREATE] Framework adapters
│   │   ├── __init__.py                      # [CREATE] Infrastructure initializer
│   │   ├── models.py                        # [CREATE] CustomUser, AuthToken ORM models
│   │   ├── repositories.py                  # [CREATE] Django ORM repository implementations
│   │   ├── serializers.py                  # [CREATE] DRF serializers aligned with contracts
│   │   ├── views.py                         # [CREATE] DRF API views (Auth, Profile, Vault)
│   │   ├── permissions.py                   # [CREATE] IsDocumentOwner, IsEmailVerified
│   │   ├── rate_limiters.py                 # [CREATE] Redis-backed LoginRateLimiter (15-min lockout)
│   │   ├── validators.py                    # [CREATE] Adapter delegating to common.validators
│   │   ├── tasks.py                         # [CREATE] Celery async email tasks over TLS
│   │   ├── logging.py                       # [CREATE] Structured JSON log sanitization per Principle V
│   │   └── urls.py                          # [CREATE] Internal URL routes for auth, profile, documents
│   └── migrations/                          # [CREATE] Migration package
│       ├── __init__.py                      # [CREATE]
│       └── 0001_initial.py                  # [CREATE] CustomUser, AuthToken migrations
├── docker/
│   └── nginx/
│       └── nginx.conf                       # [MODIFY] Configure client_max_body_size 5M & proxy_buffering on
└── tests/
    ├── test_auth_session.py                 # [CREATE] Session login, Argon2, CSRF, rate-limit tests
    ├── test_rate_limit.py                   # [CREATE] Dedicated Redis 5-failure 15-min lockout tests
    ├── test_password_reset.py               # [CREATE] 30-min token expiry, Celery SMTP, session invalidation
    ├── test_document_vault.py               # [CREATE] 5MB cap, magic bytes, 10-quota, preview/download tests
    └── test_profile_lifecycle.py            # [CREATE] Phone update, password change, account deletion

frontend/
├── src/
│   ├── types/
│   │   └── auth.ts                          # [CREATE] TypeScript interfaces and Zod validation schemas
│   ├── services/
│   │   ├── authApi.ts                       # [CREATE] Auth API client with credentials & CSRF
│   │   └── documentApi.ts                   # [CREATE] Document upload, preview, download, delete client
│   ├── api/
│   │   └── client.ts                        # [MODIFY] Ensure X-CSRFToken header injection on state-changing requests
│   ├── context/
│   │   └── AuthContext.tsx                  # [CREATE] Session state, user queries, login/logout actions
│   ├── components/
│   │   ├── auth/
│   │   │   ├── LoginModal.tsx               # [CREATE] Accessible login dialog with Zod validation
│   │   │   ├── RegisterModal.tsx            # [CREATE] Registration dialog (email, 12+ char password)
│   │   │   ├── ForgotPasswordModal.tsx      # [CREATE] Forgot password request dialog
│   │   │   └── VerificationBanner.tsx       # [CREATE] Soft-gate email verification reminder banner
│   │   ├── profile/
│   │   │   └── DocumentVaultView.tsx        # [CREATE] Dropzone, document list, preview modal, delete
│   │   └── layout/
│   │       └── Header.tsx                   # [MODIFY] Integrate user profile menu and auth modal triggers
│   ├── pages/
│   │   ├── ProfilePage.tsx                  # [CREATE] Student dashboard (/profile)
│   │   ├── ResetPasswordPage.tsx            # [CREATE] Standalone reset password page (/:lang/reset-password)
│   │   └── VerifyEmailPage.tsx              # [CREATE] Standalone email verification page (/:lang/verify-email)
│   ├── routes/
│   │   └── index.tsx                        # [MODIFY] Register /profile and /reset-password routes
│   └── locales/
│       ├── en/
│       │   └── translation.json             # [MODIFY] English translation strings under "auth" key
│       └── ar/
│           └── translation.json             # [MODIFY] Arabic RTL translation strings under "auth" key
└── tests/
    └── components/
        ├── AuthModals.test.tsx              # [CREATE] Login/Register modal component tests
        ├── PasswordReset.test.tsx           # [CREATE] Password reset component tests
        ├── DocumentVault.test.tsx           # [CREATE] Vault dropzone, preview, download tests
        └── ProfilePage.test.tsx             # [CREATE] Profile dashboard component tests
```

**Structure Decision**: A Two-Server Web Application layout separating the backend Django modular monolith (`backend/`) from the standalone React 19 SPA (`frontend/`), communicating strictly across network REST APIs with credentials enabled.

---

## 10. Complexity Tracking

> **Constitution Compliance Notice**: No architectural violations or unjustified complexity introduced. All technical selections directly implement Constitution Principles I through VII without exceptions.
