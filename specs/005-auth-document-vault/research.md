# Research & Technical Decisions: Student Authentication, Profile Management & PostgreSQL Document Vault

**Feature Branch**: `005-auth-document-vault`  
**Feature Directory**: `specs/005-auth-document-vault`  
**Date**: 2026-11-27  
**Status**: Completed  

---

## 1. Custom User Model Architecture & PostgreSQL Migration Strategy

### Problem Statement
Django's default `auth.User` model uses integer primary keys and treats `username` as the primary credential. The UniGerman Platform Constitution (Principles I, III, VII) requires UUIDv4 primary keys, email-as-username (`USERNAME_FIELD = "email"`), Argon2 password hashing, zero plain/MD5 hashes, and Clean Architecture modular isolation (`CMP-005`).

### Decision
Implement `CustomUser` in `backend/authentication/infrastructure/models.py` subclassing `AbstractBaseUser` and `PermissionsMixin`:
- `id`: `models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)`
- `email`: `models.EmailField(unique=True, db_index=True)`
- `phone`: `models.CharField(max_length=32, blank=True, default="")`
- `is_active`: `models.BooleanField(default=True)`
- `is_staff`: `models.BooleanField(default=False)`
- `is_email_verified`: `models.BooleanField(default=False, db_index=True)`
- `is_totp_enabled`: `models.BooleanField(default=False)`
- `date_joined`: `models.DateTimeField(default=timezone.now)`
- Configure `AUTH_USER_MODEL = "authentication.User"` in `backend/config/settings.py`.
- Custom `UserManager` (`BaseUserManager`) implementing `create_user` and `create_superuser` normalizing emails and enforcing Argon2 hashing.

### Rationale
- Using UUIDv4 prevents sequential enumeration attacks on student profiles across APIs.
- Setting `email` as `USERNAME_FIELD` matches modern applicant workflows where students remember their email rather than an arbitrary username.
- `is_email_verified` cleanly supports the soft-verification gate clarified for this feature (immediate login allowed, but checkout and document vault uploads require verification).
- `is_totp_enabled` defaults to `False`; student TOTP remains inactive in v1 SPA, reserving TOTP enforcement strictly for staff in Django Admin per Constitution Principle III.

### Alternatives Considered
- *Using Django's default `auth.User` with a `Profile` OneToOne model*: Rejected because it leaves integer IDs on the authentication principal, fragments authentication queries, and complicates `USERNAME_FIELD` customization.
- *Third-party packages (e.g. `django-allauth`, `dj-rest-auth`)*: Rejected because they bring extensive opinionated templates, OAuth assumptions, and third-party dependencies conflicting with Constitution Principle VII (Clean Architecture modular monolith).

---

## 2. Session Authentication & Cookie Security Across Two-Server Topology

### Problem Statement
Constitution Principle II dictates total separation of frontend (React 19 SPA) and backend (Django REST Framework) across network boundaries. Principle III strictly forbids storing authentication tokens (JWTs, bearer tokens) in browser `localStorage` or `sessionStorage` to eliminate XSS token theft.

### Decision
Use standard database-backed Django sessions (`django.contrib.sessions.backends.db`) with `sessionid` and `csrftoken` HTTP cookies:
- **Cookie Security Attributes**:
  - `SESSION_COOKIE_HTTPONLY = True` (inaccessible to JavaScript).
  - `SESSION_COOKIE_SECURE = not DEBUG` (enforces HTTPS in staging/production; allows HTTP in local development).
  - `SESSION_COOKIE_SAMESITE = "Lax"` (or `"None"` over HTTPS when frontend and backend reside on distinct top-level domains).
  - `SESSION_COOKIE_AGE = 1209600` (14 days per Constitution Principle III).
- **CSRF Protection**:
  - Enforce `CsrfViewMiddleware` on all state-changing endpoints (`POST`, `PUT`, `PATCH`, `DELETE`).
  - Provide a lightweight `GET /api/v1/auth/csrf/` endpoint that ensures a CSRF cookie is set for the SPA client.
  - The React SPA client includes the `X-CSRFToken` header (read from the non-HttpOnly `csrftoken` cookie) and dispatches all cross-origin fetch requests with `credentials: 'include'`.

### Rationale
- Database sessions allow instant server-side revocation on logout, password change, password reset, or account deletion.
- `HttpOnly` cookie storage provides absolute immunity against malicious script extraction from `localStorage`.
- CSRF tokens coupled with `SameSite=Lax` prevent cross-site request forgery attacks.

### Alternatives Considered
- *Stateless JWTs in `localStorage`*: Explicitly forbidden by Constitution Principle III due to token theft vulnerabilities.
- *JWTs in `HttpOnly` cookies*: While secure against XSS, revoking individual JWTs requires building a distributed Redis token-blocklist, replicating session storage without the native durability and auditability of Django's database session engine.

---

## 3. Login Rate Limiting & User Enumeration Defense

### Problem Statement
Constitution Principle III mandates login rate limiting of 5 failed attempts per account or IP address per 15 minutes, returning HTTP 429 Too Many Requests with retry-after information. Furthermore, authentication and recovery endpoints must prevent user enumeration.

### Decision
Implement an atomic rate-limiter service (`LoginRateLimiter`) backed by Redis cache (`redis_cache`):
- **Cache Keys**:
  - `ratelimit:login:ip:<client_ip_hash>`
  - `ratelimit:login:email:<normalized_email_hash>`
- **Tracking Algorithm**:
  - On failed credentials, increment both IP and email counters with a TTL of 900 seconds (15 minutes).
  - On the 6th failed attempt within the 15-minute window, fail fast with HTTP 429 Too Many Requests and a `Retry-After: <remaining_seconds>` header.
  - On successful login, reset the counter for that specific account and IP.
- **Enumeration Protection**:
  - `POST /api/v1/auth/login/`: Returns HTTP 401 with generic message `{"detail": "Invalid email or password."}` whether the email exists or not.
  - `POST /api/v1/auth/forgot-password/`: Always returns HTTP 200 with generic message `{"detail": "If an account exists with this email, instructions have been sent."}`.
  - Timings for non-existent vs existent accounts are equalized by executing dummy Argon2 password verification when an account is not found (`make_password(None)` dummy check).

### Rationale
- Redis TTL guarantees automatic expiration and cleanup of rate-limiting buckets without lingering database bloat.
- Hashing IP and email before building keys avoids PII leakage into Redis memory and logs.
- Dummy password hashing protects against timing side-channel enumeration.

### Alternatives Considered
- *Database-backed attempt logging*: Incurs unnecessary disk write I/O on brute force attacks, creating denial-of-service risks.
- *`django-ratelimit` / `django-axes`*: Added external dependency complexity; a clean, targeted Redis adapter encapsulates all requirements within 50 lines of clean code.

---

## 4. Single-Use Expiring Recovery & Verification Tokens via Celery SMTP

### Problem Statement
Password recovery links must expire in 30 minutes, be single-use, and invalidate all active database sessions upon completion (Constitution Principle III). Email verification links must expire in 24 hours, be single-use, and support unverified account resends. Emails must be sent asynchronously via Celery over TLS without blocking HTTP requests.

### Decision
1. **Token Persistence**:
   - Store tokens in `authentication_token` with fields: `id` (UUID), `user_id` (FK), `token_hash` (SHA-256 hash of secret token), `token_type` (`SIGNUP_VERIFICATION`, `PASSWORD_RESET`, `EMAIL_CHANGE`), `new_email` (nullable, for email changes), `created_at`, `expires_at`, and `consumed_at`.
   - The raw cryptographically secure token (`secrets.token_urlsafe(32)`) is transmitted only via email URL and never stored in plaintext in the database (protecting against database dump compromise).
2. **Asynchronous Celery Workers**:
   - `send_verification_email_task(user_id, raw_token)`
   - `send_password_reset_email_task(user_id, raw_token)`
   - `send_email_change_confirmation_task(user_id, new_email, raw_token)`
   - Tasks use Django's `send_mail` with backend transactional SMTP configured over TLS. Celery retry policy: up to 3 retries with exponential backoff on network failures.
3. **Session Invalidation on Reset**:
   - Upon successful password reset, Django's native cryptographic `AbstractBaseUser.get_session_auth_hash()` / `user.set_password()` rotation invalidates active sessions across all devices in $O(1)$ time without scanning or deserializing database rows.

### Rationale
- Offloading email dispatch to Celery ensures API response times stay < 50 ms.
- Hashing tokens in PostgreSQL prevents token reuse if database backups are inspected.
- Centralizing session termination directly prevents compromised sessions from persisting after a credential change.

---

## 5. PostgreSQL `bytea` Binary Document Vault & Magic-Byte Validation

### Problem Statement
Constitution Principle I dictates:
- All student verification files MUST be stored directly in PostgreSQL `bytea` columns.
- Nginx and Django MUST reject any upload larger than 5 MB (5,242,880 bytes).
- Accepted formats are strictly JPEG, PNG, and PDF. SVG, HTML, scripts, and executables MUST be rejected.
- External object storage (S3, R2, MinIO) is strictly prohibited.
- Files must be protected by object-level authorization (student can access only their own files).
- Spec clarification enforces a 10-document quota per student and dual preview (`inline`) / download (`attachment`) delivery with `Cache-Control: private, no-store`.

### Decision
1. **Model & Constraints**:
   - Consolidate on `common.models.DocumentVaultRecord` (table `common_document_vault`):
     - `id`: UUID primary key.
     - `user`: Foreign key to `authentication.User` (`on_delete=CASCADE`).
     - `document_type`: `models.CharField(max_length=32, choices=CATEGORY_CHOICES)` (`passport`, `high_school_transcript`, `language_certificate`, `university_admission`, `other`).
     - `filename`: Sanitized original filename.
     - `file_size_bytes`: Positive integer.
     - `file_data`: `models.BinaryField()`.
     - `mime_type`: Validated MIME type (`image/jpeg`, `image/png`, `application/pdf`).
     - `uploaded_at`: Datetime with timezone.
   - Database check constraints: `chk_doc_vault_size` (`file_size_bytes > 0 AND file_size_bytes <= 5242880`) and `chk_doc_vault_mime` (`mime_type IN ('image/jpeg', 'image/png', 'application/pdf')`).
2. **Binary Magic-Byte Inspection**:
   - Inspect the file header bytes using `python-magic` (libmagic) or strict byte header verification (`%PDF-`, `\xFF\xD8\xFF`, `\x89PNG\r\n\x1a\n`).
   - If magic bytes do not match JPEG, PNG, or PDF, reject immediately with HTTP 400 Bad Request.
   - SVG XML tags (`<svg`, `<?xml`) or HTML tags (`<html`, `<script`) are rejected regardless of file extension.
3. **Serving & Streaming**:
   - `GET /api/v1/documents/{id}/`: Supports query parameter `?disposition=inline` (default for image/PDF preview) or `?disposition=attachment` (download).
   - Serves response via `HttpResponse(doc.file_data, content_type=doc.mime_type)`.
   - Headers:
     - `Content-Disposition: <inline|attachment>; filename="<sanitized_filename>"`
     - `Cache-Control: private, no-store, no-cache, must-revalidate`
     - `X-Content-Type-Options: nosniff`
4. **Quota Enforcement**:
   - Before reading file data into memory, check `DocumentVaultRecord.objects.filter(user=request.user).count() >= 10`. If true, return HTTP 400 with `{"detail": "Maximum document limit of 10 reached."}`.
5. **Hard Deletion**:
   - `DELETE /api/v1/documents/{id}/` executes `doc.delete()` in a database transaction, immediately reclaiming PostgreSQL disk pages.

### Rationale
- Storing files in `bytea` maintains 100% transactional consistency with student records and simplifies single-volume PostgreSQL backups.
- Magic-byte validation completely neutralizes extension-spoofing and polyglot executable upload exploits.
- `private, no-store` prevents intermediate caching or proxy leakage of sensitive student academic PII.

### Alternatives Considered
- *External object storage (AWS S3, Cloudflare R2)*: Expressly forbidden by Constitution Principle I.
- *Local filesystem storage (`MEDIA_ROOT`)*: Violates two-server container topology (frontend and backend run on isolated nodes; local file sharing between nodes is forbidden by Principle II).

---

## 6. Clean Architecture Modular Structure

### Bounded Context Layout
To adhere strictly to Constitution Principle VII, the authentication subsystem will be implemented in `backend/authentication/`:
```text
backend/authentication/
├── apps.py                          # AppConfig (name: "authentication")
├── domain/                          # Pure business rules (no Django/DRF/Celery imports)
│   ├── entities.py                  # UserEntity, DocumentEntity, TokenEntity
│   ├── exceptions.py                # Domain-level exceptions (InvalidCredentials, QuotaExceeded, etc.)
│   └── ports.py                     # Repository interfaces, PasswordHasherPort, EmailSenderPort
├── application/                     # Application use cases
│   ├── use_cases.py                 # RegisterUser, LoginUser, VerifyEmail, ResetPassword, UploadDocument, etc.
│   └── dto.py                       # Data Transfer Objects
├── infrastructure/                  # Framework and third-party adapters
│   ├── models.py                    # User, AuthToken ORM models
│   ├── repositories.py              # Django ORM implementations of domain ports
│   ├── serializers.py              # DRF serializers with strict Zod/schema alignment
│   ├── views.py                    # DRF API views (session auth, CSRF, vault, profile endpoints)
│   ├── permissions.py              # IsOwnerOrReadOnly, IsEmailVerified
│   ├── rate_limiters.py            # Redis-backed LoginRateLimiter
│   ├── tasks.py                    # Celery asynchronous email tasks
│   └── urls.py                     # Internal URL routing (/api/v1/auth/, /api/v1/profile/, /api/v1/documents/)
└── tests/                           # Unit and integration test suite (located in backend/tests/)
```

---

## 7. Frontend SPA Architecture & Bilingual Accessibility

### Decisions
1. **Authentication Context & Queries**:
   - `frontend/src/context/AuthContext.tsx`: Manages user state (`user`, `isAuthenticated`, `isEmailVerified`, `isLoading`).
   - Uses TanStack Query (`useQuery({ queryKey: ['auth', 'user'], queryFn: fetchCurrentUser })`) to verify session status on initial mount.
   - Provides `login`, `register`, `logout` methods interacting with the DRF session API via `fetch` with `credentials: 'include'` and `X-CSRFToken`.
2. **Form Validation**:
   - Built with `react-hook-form` and `@hookform/resolvers/zod`.
   - Zod schemas enforce minimum 12-character passwords and valid email format.
3. **Bilingual RTL Layout (Constitution Principle VI)**:
   - Full translation strings for English and Arabic in `frontend/src/locales/en/translation.json` and `frontend/src/locales/ar/translation.json`.
   - Modal and profile layouts mirror cleanly with bidirectional Tailwind utilities (`ltr:`, `rtl:`, `start-`, `end-`).
   - Explicit `loading`, `empty`, `error`, and `success` states for document vault and profile forms.
