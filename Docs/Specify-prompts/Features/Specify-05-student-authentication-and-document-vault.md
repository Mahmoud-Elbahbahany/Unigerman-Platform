# Feature Specification Prompt: Student Authentication, Profile Management & PostgreSQL Document Vault

> **Prompt File:** `Docs/Specify-prompts/Specify-05-student-authentication-and-document-vault.md`  
> **Execution Order:** Step 05 of 10  
> **Suggested Branch Name:** `005-auth-document-vault`  
> **Target Feature Directory:** `specs/005-auth-document-vault`  
> **Prerequisites:** Step 01 (`specs/001-core-infrastructure`)  
> **Primary Components:** `CMP-004` (Persistence Layer), `CMP-005` (Authentication & Security Subsystem), `CMP-007` (Celery Background Worker)  
> **Primary Requirements & References:** `BR-005`, `BR-007`, `FR-011`, `FR-012`, `FR-013`, `FR-015`, `BRL-004`, `TM-004`, `TM-006`, `openapi.yaml` (`/auth/register/`, `/auth/login/`, `/auth/logout/`, `/auth/forgot-password/`), Constitution Principles I, III, VII

---

## Speckit execution contract

Pass this entire file as the only argument to one `/speckit-specify` invocation. Do not invoke `/speckit-specify` again from inside this file.

- `SPECIFY_FEATURE_DIRECTORY` is the **Target Feature Directory** in the header above. Create `spec.md` only there.
- `GIT_BRANCH_NAME` is the **Suggested Branch Name** in the header above.
- Fill `.specify/templates/spec-template.md` in order: user stories (priority, why, independent test, Given/When/Then), edge cases, functional requirements, key entities, success criteria, assumptions.
- Keep the constitution and the analysis bindings in this file. They are decided requirements, not optional implementation notes.
- Emit `[NEEDS CLARIFICATION: ...]` only for the items listed under **Open clarifications** below. If that list says none, emit zero markers and do not stop to ask.

### Open clarifications

- [NEEDS CLARIFICATION: login lockout window — Constitution uses 15 minutes; SRS FR-012 uses 5 minutes. Both are 5 failed attempts.]
- [NEEDS CLARIFICATION: password reset lifetime — Constitution uses 30 minutes; SRS FR-013 uses 60 minutes.]

---

## Feature Description & Context ($ARGUMENTS)

### 1. Business Context & Strategic Purpose
Educational consulting and German visa dossiers require handling sensitive student PII, high school diplomas (*Thanaweya Amma* / *IGCSE*), language test certificates (*Goethe-Zertifikat*), and passport copies. Security and compliance with both Egyptian Consumer Law 181/2018 and German academic verification bodies (UniAssist, APS) are paramount. The platform must provide secure, seamless student authentication without storing long-lived JWTs in client `localStorage` (mitigating XSS theft). Uploaded student documents must be validated, protected, and persisted directly within PostgreSQL `bytea` columns, completely avoiding third-party object storage leaks.

### 2. Detailed Scope
- **In Scope:**
  - Django Custom User Model (`User`):
    - `id` (UUIDv4), `email` (unique, `USERNAME_FIELD`), `phone` (max 32), `is_totp_enabled` (bool, default False), `date_joined`, standard Django permission flags.
    - Argon2 password hashing (`django.contrib.auth.hashers.Argon2PasswordHasher`).
  - Session Authentication & Security Boundaries:
    - Standard Django database-backed sessions with `HttpOnly`, `Secure`, `SameSite=Lax` cookies.
    - 14-day session lifetime matching Django defaults.
    - Mandatory CSRF verification (`X-CSRFToken` request header) enforced on every state-changing endpoint (`POST`, `PUT`, `DELETE`). Zero authentication tokens stored in client `localStorage`.
    - Login rate limiting: 5 failed attempts per account/IP per 15 minutes, returning HTTP 429 Too Many Requests with informative retry-after headers.
    - Uniform authentication responses: Login and password-reset responses return identical messages whether or not an email exists, preventing user enumeration.
  - Authentication & Account Lifecycle Endpoints:
    - `POST /api/v1/auth/register/`: Registers student, triggers email verification token via Celery.
    - `POST /api/v1/auth/login/`: Validates credentials, sets session cookie.
    - `POST /api/v1/auth/logout/`: Deletes database session and clears cookie.
    - `POST /api/v1/auth/forgot-password/`: Dispatches single-use, 30-minute expiring reset link via Celery SMTP worker over TLS.
    - `POST /api/v1/auth/reset-password/`: Validates reset token, sets new Argon2 password, and purges all existing database sessions for that user.
    - Student self-service account deletion: Deletes user sessions and anonymizes personal data while preserving paid order records for legal accounting.
  - Student Document Vault (`StudentDocument`):
    - PostgreSQL model: `id` (UUID), `user` (FK), `document_type` (e.g. `passport`, `transcript`), `file_name`, `file_data` (`bytea`), `file_size_bytes`, `mime_type`, `uploaded_at`.
    - Strict validation: 5 MB cap enforced at Nginx and Django; file type inspection via magic bytes (JPEG, PNG, PDF only; SVG, HTML, and executables rejected with HTTP 400).
    - Access control: Students can view/download only their own uploaded documents.
  - Frontend SPA Views:
    - Login and Registration modals/pages with React Hook Form and Zod validation.
    - `/forgot-password` request and reset form.
    - `/profile` dashboard displaying student information, order history, and uploaded document management with upload dropzone and deletion controls.
- **Out of Scope:**
  - Staff administration interface (handled in Step 06).
  - External S3/R2 storage integration (strictly excluded by Constitution Principle I).

---

## User Scenarios & Acceptance Criteria

### User Story 1 — Secure Student Registration & Argon2 Session Login (Priority: P1)
As a prospective applicant, I want to create an account and log in securely so that my application progress and booked services are linked to my identity.

**Independent Test:**
Register a new student via `POST /api/v1/auth/register/` and log in via `POST /api/v1/auth/login/`. Verify the response sets a `sessionid` cookie with `HttpOnly; Secure; SameSite=Lax`. Verify the password in PostgreSQL is hashed using Argon2 (`argon2$argon2id$...`).

**Acceptance Scenarios:**
1. **Given** valid registration details (email, 12+ char password), **When** submitted, **Then** an account is created with Argon2 hashing and a verification email is enqueued in Celery.
2. **Given** correct credentials, **When** `POST /api/v1/auth/login/` is executed with valid CSRF header, **Then** HTTP 200 is returned along with `HttpOnly; Secure; SameSite=Lax` session cookies.
3. **Given** 5 consecutive failed login attempts within 15 minutes, **When** a 6th attempt is made, **Then** the API returns HTTP 429 Too Many Requests.

---

### User Story 2 — Single-Use Expiring Password Reset via Celery (Priority: P1)
As a student who forgot my password, I want to request a password reset link to my email so that I can regain access securely.

**Independent Test:**
Call `POST /api/v1/auth/forgot-password/` with an email address. Verify Celery delivers an SMTP email containing a signed token. Use the token to submit a new password. Verify the token cannot be reused and old sessions are invalidated.

**Acceptance Scenarios:**
1. **Given** any email address submitted to `/auth/forgot-password/`, **When** executed, **Then** the API responds with a generic success message ("If this email is registered, instructions have been sent.") within 50ms, offloading email dispatch to Celery.
2. **Given** a valid reset token generated within 30 minutes, **When** submitted with a new password, **Then** the password updates and all existing sessions are deleted.
3. **Given** a reset link older than 30 minutes or already used, **When** submitted, **Then** the request is rejected with HTTP 400 Expired Token.

---

### User Story 3 — Secure Binary Document Vault (`bytea`) (Priority: P2)
As a student preparing for university admission, I want to upload my high school diploma and passport PDF so that UniGerman advisors can verify my eligibility.

**Independent Test:**
Log in as a student and upload a 2 MB valid PDF transcript via `/api/v1/documents/`. Verify the file is stored in PostgreSQL `bytea`. Attempt to upload a 6 MB file (rejected by Nginx 413) and an `.exe` disguised as `.pdf` (rejected by Django magic byte validation 400).

**Acceptance Scenarios:**
1. **Given** an authenticated student, **When** they upload a JPEG, PNG, or PDF under 5 MB, **Then** the binary data is inserted into PostgreSQL `student_documents` and the document appears in their `/profile` document list.
2. **Given** an upload containing executable headers or SVG XML, **When** inspected by Django, **Then** it is rejected with HTTP 400 Bad Request.
3. **Given** a request by Student A to download a document belonging to Student B, **When** requested, **Then** the API returns HTTP 403 Forbidden.

---

## Requirements & Business Rules

### Functional & Technical Requirements
- **FR-011:** Django session authentication (Email + Password) with Argon2 hashing, issuing `Secure`, `HttpOnly`, `SameSite=Lax` cookies with CSRF token verification.
- **FR-012:** Login rate limits: max 5 failed attempts per account/IP per 15 minutes, HTTP 429. SRS §3.3 says 5 minutes; Constitution Principle III and this prompt keep 15 minutes. Mark that difference as one clarification; do not silently pick the shorter window.
- **FR-013:** Single-use reset tokens dispatched via Celery SMTP over TLS. Constitution Principle III expires them after 30 minutes. SRS §3.3 says 60 minutes. Keep 30 minutes unless clarification changes the constitution, and record the SRS figure beside it.
- **Permissions:** Registered Student may manage the cart, submit checkout, pay, and view `/profile` plus order history. Anonymous visitors cannot open `/profile`. `ASM` student PII stays in PostgreSQL.
- **FR-015:** Student uploaded documents stored as binary data (`bytea`) directly in PostgreSQL, with 5 MB caps enforced at Nginx and Django (JPEG, PNG, PDF only).
- **BR-005:** Student Authentication & Portal management.
- **BR-007:** Consumer Protection & Legal Compliance.
- **BRL-004:** Student PII and academic records stored securely and shared only upon authenticated consent.
- **TM-004:** Malicious file upload prevention via magic byte inspection and size caps.
- **TM-006:** Session hijacking mitigation via HttpOnly/Secure cookies and zero tokens in `localStorage`.
- **NFR-005:** pytest covers Argon2 login, rate limits, reset-token expiry, and the 5 MB bytea upload rules. Playwright covers the student login and upload screens. Both run in the Specify-01 CI gate. Test fixtures must not log passwords, reset tokens, or document bytes.

### Constitutional Constraints (Constitution v1.6.0)
- **Principle I:** Stored files in `bytea` capped at 5 MB. JPEG, PNG, PDF only. SVG/HTML/executables rejected. No external cloud buckets.
- **Principle III:** Sessions valid for 14 days. Passwords minimum 12 characters. Password reset link expires after 30 minutes and deletes all existing sessions upon completion. Free SMTP tier.

---

## Edge Cases & Error Handling
1. **Concurrent Logins from Multiple Devices:** Sessions are tracked independently in the database. Logging out on one device only removes that specific session, while password reset purges all active sessions.
2. **Account Deletion with Paid Orders:** If a student requests account deletion, their `User` credentials, profile details, and uploaded documents are deleted/anonymized, while their `Order` records are retained with `user_id = NULL` to satisfy Egyptian financial accounting laws.
3. **MIME-Type Spoofing:** Uploaded files named `document.pdf` that contain HTML or script payloads are inspected using `python-magic` to detect actual file signatures, rejecting deceptive uploads immediately.

---

## Success Criteria & Measurable Outcomes
- **SC-001:** Passwords stored in PostgreSQL verify as Argon2 hashes (`argon2id`).
- **SC-002:** Rate limiter activates after exactly 5 failed login attempts from the same IP/account.
- **SC-003:** Password reset emails are dispatched by Celery in < 5 seconds.
- **SC-004:** Zero unauthorized access to other students' uploaded documents in authorization tests.
