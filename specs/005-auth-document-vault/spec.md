# Feature Specification: Student Authentication, Profile Management & PostgreSQL Document Vault

**Feature Branch**: `005-auth-document-vault`

**Created**: 2026-11-27

**Status**: Draft

**Input**: User description: "Docs/Specify-prompts/Specify-05-student-authentication-and-document-vault.md"

## Clarifications

### Session 2026-11-27

- Q: What should be the login lockout cooldown window after 5 failed attempts? → A: 15 minutes (Constitution Principle III): Enforce 15-minute lockout window after 5 failed attempts per account/IP to provide stricter brute-force defense aligning with the supreme platform constitution (resolving conflict with SRS FR-012's 5-minute figure).
- Q: What should be the expiration lifetime for a single-use password reset link? → A: 30 minutes (Constitution Principle III): Enforce 30-minute expiration lifetime for single-use recovery links dispatched via Celery SMTP (resolving conflict with SRS FR-013's 60-minute figure).
- Q: What is the login policy regarding email verification after student registration? → A: Immediate login allowed; email verification required before checkout & document upload (Soft gate). Students can log in and explore their profile immediately upon registration, but protected actions (order checkout and document vault uploads) remain gated behind email verification with an accessible prompt banner.
- Q: What document quota and categorization rules should be enforced in the document vault? → A: Max 10 documents total per student, allowing multiple files per category (`passport`, `high_school_transcript`, `language_certificate`, `university_admission`, `other`), with each file capped at 5 MB.
- Q: How should document replacement and deletion be handled in PostgreSQL? → A: Explicit deletion and re-upload with immediate hard-deletion of `bytea` binary data rows from PostgreSQL to prevent orphaned database storage.
- Q: How should student documents be served when viewed or downloaded from the vault? → A: Support both: inline preview (`Content-Disposition: inline`) for PDF/images in browser plus explicit download button (`Content-Disposition: attachment`), served with `Cache-Control: private, no-store`.
- Q: Is TOTP two-factor authentication (2FA) exposed for student accounts in the React SPA in v1? → A: No, TOTP 2FA is reserved exclusively for staff in Django Admin (Constitution Principle III); student `is_totp_enabled` field defaults to `false` and remains inactive in the v1 React SPA.
- Q: How should the student email change workflow function in the profile? → A: Password verification required; single-use confirmation link valid for 24 hours sent to the new email address. The existing email address and active sessions remain operational until the new address is verified via the link (Constitution Principle III).
- Q: How long should a signup email-verification link stay valid? → A: 24 hours, single use.
- Q: How can a student get a new signup verification link after the first one expires or is lost? → A: A resend verification form always returns a generic success message; if an unverified account exists, a new 24-hour link is enqueued and previous unused signup links are invalidated.
- Q: Which personal fields does registration collect in this feature? → A: Email and password only. Phone is optional on the profile later. This feature has no name field.
- Q: What should registration return when the email is already registered? → A: HTTP 400 with a clear "email already registered" message.
- Q: While logged in, can a student set a new password from the profile without using the email reset link? → A: Yes. Current password is required, new password must be at least 12 characters. Other active sessions are deleted, while the current session remains valid.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Secure Student Registration & Argon2 Session Authentication (Priority: P1)

As a prospective applicant or enrolled student, I want to create an account and authenticate securely using my email and a strong password so that my educational applications, booked consultation services, and personal data are safely associated with my identity without risking token theft.

**Why this priority**: Fundamental gateway to all authenticated user capabilities across the platform (`BR-005`, `FR-011`, `CMP-005`, Constitution Principle III). Enforcing robust password hashing and secure, database-backed HTTP cookies eliminates the security vulnerabilities of client-side token storage in `localStorage`.

**Independent Test**: Register a new student profile via the registration interface with a valid email and 12+ character password. Inspect the backend database to verify the password is encrypted using Argon2 (`argon2$argon2id$...`). Submit valid login credentials and verify the student can log in immediately with a soft-verification status. Confirm the browser receives an encrypted session cookie marked `HttpOnly`, `Secure`, and `SameSite=Lax`, with zero authentication tokens placed in browser `localStorage`. Attempt to upload a document or proceed to checkout, verifying that the interface prompts the student to verify their email first. Open the single-use verification link within 24 hours, verifying that full checkout and document vault capabilities unlock. Attempt 5 consecutive failed login submissions from the same IP/account and verify that a 6th attempt is throttled with HTTP 429 Too Many Requests.

**Acceptance Scenarios**:

1. **Given** a prospective student submitting unique registration details with an email and a 12+ character password, **When** the registration form is submitted, **Then** an account is created with Argon2 hashing, a single-use email verification link valid for 24 hours is queued for asynchronous dispatch via Celery, and the student is informed to check their inbox while being granted immediate initial login access.
2. **Given** valid student credentials and a valid CSRF token, **When** submitting the login form, **Then** the server responds with HTTP 200 OK, sets an encrypted session cookie configured with `HttpOnly`, `Secure`, and `SameSite=Lax`, and updates the client interface to authenticated state without writing credentials to browser `localStorage`.
3. **Given** an unverified student account logged in, **When** viewing any platform page or profile, **Then** an accessible verification reminder banner is displayed with a "Resend Verification Email" action, and attempts to proceed to order checkout or document upload are intercepted with an email-verification requirement modal.
4. **Given** incorrect credentials submitted during login, **When** the attempt fails, **Then** the system returns a uniform generic error message ("Invalid email or password") that gives no indication of whether the email is registered in the system.
5. **Given** 5 consecutive failed login attempts within the 15-minute lockout window for an account or IP, **When** a 6th login attempt is submitted, **Then** the request is rejected with HTTP 429 Too Many Requests containing a `Retry-After` header indicating the remaining cooldown seconds.
6. **Given** an authenticated student session, **When** the student clicks "Log Out", **Then** the active database session is immediately deleted on the server, the session cookie is invalidated and cleared in the browser, and subsequent authenticated API calls are rejected with HTTP 401 Unauthorized.
7. **Given** a registration submission whose email is already registered, **When** the form is submitted, **Then** the system returns HTTP 400 with a clear "email already registered" message and does not create a second account.
8. **Given** a signup verification link older than 24 hours or already used, **When** the student opens it, **Then** the request is rejected with an informative expiration message and an option to request a new link.
9. **Given** any email submitted on the resend-verification form, **When** the form is submitted, **Then** the interface shows one generic message that instructions were sent if an unverified account exists. If that email belongs to an unverified account, a new 24-hour single-use link is queued and every previous unused signup link for that account stops working.

---

### User Story 2 - Expiring Single-Use Password Recovery via Transactional Celery SMTP (Priority: P1)

As a student who has forgotten my password, I want to request a single-use, time-limited password reset link delivered to my registered email address so that I can regain access to my account securely without administrative intervention.

**Why this priority**: Essential self-service account recovery required to prevent applicant abandonment while maintaining strict security boundaries against account takeover (`FR-013`, `CMP-005`, `CMP-007`, Constitution Principle III).

**Independent Test**: Navigate to the forgot-password interface and submit an email address. Confirm the server returns a generic acknowledgment message within 50 ms. Verify an asynchronous worker sends a reset email over TLS containing a secure, signed token link. Open the link, submit a new 12+ character password, and verify the password updates in the database. Confirm that all previous active sessions across all devices are terminated and that navigating to the reset link a second time fails with an expiration error.

**Acceptance Scenarios**:

1. **Given** any email address submitted to the password reset request endpoint, **When** the form is submitted, **Then** the interface presents a uniform success message ("If an account exists with this email, reset instructions have been sent.") within 50 ms, preventing account enumeration.
2. **Given** a registered user email submitted for password recovery, **When** processed by the backend, **Then** an asynchronous background worker delivers a single-use reset link containing a cryptographically signed token over TLS expiring after 30 minutes.
3. **Given** an unexpired, unused reset token link, **When** the student provides a new compliant password (minimum 12 characters), **Then** the password hash updates to the new Argon2 value, all existing active database sessions for that user account are purged immediately, and the student is prompted to log in. If the email was not yet verified, it remains unverified until a signup verification link is used.
4. **Given** a reset link that has exceeded its 30-minute expiration window or has already been consumed, **When** the student attempts to access or submit the reset form, **Then** the request is rejected with HTTP 400 Expired/Invalid Token and an option to request a new link is displayed.

---

### User Story 3 - PostgreSQL Binary Document Vault (`bytea`) with Magic-Byte Validation (Priority: P2)

As an authenticated student preparing visa and university application packages, I want to securely upload up to 10 educational and identification files (diploma, language certificate, passport, university admission) directly into a protected PostgreSQL document vault so that my records are safely persisted and accessible for preview and download.

**Why this priority**: Fulfills critical document compliance under Egyptian Consumer Law 181/2018 and German academic verification requirements (UniAssist/APS) while adhering strictly to Constitution Principle I (persisting files in PostgreSQL `bytea` columns, capping file size at 5 MB, and completely excluding external third-party cloud storage) (`BR-007`, `FR-015`, `TM-004`).

**Independent Test**: Log in as a verified student and navigate to the `/profile` document vault. Upload a 2 MB valid PDF transcript with category `high_school_transcript`. Verify the document is stored directly in PostgreSQL as binary data (`bytea`) with accurate metadata (MIME type, file size, timestamp). Preview the document in the browser via inline view (`Content-Disposition: inline`) and test downloading it via attachment (`Content-Disposition: attachment`), verifying headers contain `Cache-Control: private, no-store`. Upload 9 additional valid files across allowed categories. Attempt to upload an 11th file and confirm rejection due to the 10-document quota. Delete one document and verify the binary row is immediately hard-deleted from PostgreSQL `bytea`. Log in as a different student and attempt to access the document ID, verifying an HTTP 403 Forbidden response.

**Acceptance Scenarios**:

1. **Given** an authenticated and email-verified student on their profile document vault, **When** uploading a valid PDF, JPEG, or PNG file under 5 MB with a category of `passport`, `high_school_transcript`, `language_certificate`, `university_admission`, or `other`, **Then** the binary content is stored in PostgreSQL `bytea`, linked to the student's account, and displayed in their uploaded documents list with category, file name, size, upload timestamp, preview, download, and delete actions. Multiple files sharing the same category are permitted.
2. **Given** a student who already has 10 uploaded documents in the vault, **When** attempting to upload an 11th file, **Then** the system rejects the upload with HTTP 400 Bad Request indicating the 10-document maximum quota has been reached.
3. **Given** an upload payload exceeding 5 MB (5,242,880 bytes), **When** submitted, **Then** the request is rejected immediately with HTTP 413 Payload Too Large by the web proxy and application layer.
4. **Given** an upload containing non-whitelisted formats (e.g. SVG XML, HTML scripts, executables, or disguised binaries), **When** inspected via binary magic byte validation, **Then** the upload is rejected with HTTP 400 Bad Request and a clear validation error is shown.
5. **Given** an authenticated student clicking "Preview" or "Download" on their own document, **When** the document is delivered, **Then** the API serves the binary payload with appropriate `Content-Type`, `Content-Disposition` (`inline` for preview or `attachment; filename="..."` for download), and `Cache-Control: private, no-store`.
6. **Given** an authenticated student clicking "Delete" on their document, **When** confirmed, **Then** the document record and its underlying `bytea` binary data are immediately hard-deleted from PostgreSQL, decrementing the student's document count.
7. **Given** an authenticated student attempting to view, download, or delete a document belonging to another student, **When** the request is processed, **Then** the system denies access with HTTP 403 Forbidden.
8. **Given** an unauthenticated visitor, **When** attempting to access any document vault endpoint or profile document URL, **Then** the system redirects to login or responds with HTTP 401 Unauthorized.

---

### User Story 4 - Student Profile Management & Self-Service Data Deletion with Legal Retention (Priority: P2)

As an enrolled student, I want to view my profile details, manage my optional phone number, change my password, update my email address, and exercise my right to delete my account when I no longer need the service, while understanding that legally mandated transaction records are preserved for commercial compliance.

**Why this priority**: Required for compliance with student data rights, privacy principles, and financial audit standards (`BR-007`, `BRL-004`, Constitution Principle III). Ensures personal data is erased upon request while order accounting integrity remains intact.

**Independent Test**: Log in as a student with uploaded documents, an optional phone number, and at least one paid order. Review email, phone, order history, and documents in `/profile`. Confirm the profile has no name field and no student 2FA/authenticator-app setup controls. Initiate an email change request with the current password; verify a confirmation link is sent to the new email and the current email remains active until confirmed. Initiate account self-service deletion, entering password confirmation. Verify that user sessions are terminated, email and phone are anonymized or removed, vault documents are deleted, and previous paid order records remain preserved in PostgreSQL with the user association set to null (`user_id = NULL`) for financial auditing.

**Acceptance Scenarios**:

1. **Given** an authenticated student, **When** accessing `/profile`, **Then** the interface displays the student's email, optional phone number, order history, uploaded document vault, and security actions (change password, change email, logout, delete account).
2. **Given** an authenticated student submitting their current password and a new password of at least 12 characters, **When** the profile password change is saved, **Then** the password hash updates, every other session for that account is deleted, and the current session remains signed in.
3. **Given** an authenticated student submitting a new unused email address alongside their correct current password, **When** submitted, **Then** a single-use confirmation link valid for 24 hours is sent to the new address; the existing email remains the active login email until the link is verified.
4. **Given** an authenticated student submitting a new email that already belongs to another registered account, **When** submitted, **Then** the system returns HTTP 400 with "email already registered", keeps the current email active, and sends no confirmation link.
5. **Given** an authenticated student updating their optional phone number, **When** submitted, **Then** the phone number updates immediately without requiring a password re-entry.
6. **Given** an authenticated student requesting account deletion, **When** they confirm the action with their current password, **Then** their credentials, email, phone, active sessions, and uploaded documents are permanently erased or anonymized from PostgreSQL.
7. **Given** a student account scheduled for self-service deletion that possesses historical paid orders, **When** deletion executes, **Then** the historical orders are retained in PostgreSQL for financial compliance with their user reference set to null (`user_id = NULL`).

---

### Edge Cases

- **Concurrent Multi-Device Sessions**: A student logged into both a mobile browser and a desktop browser has independent database sessions. Logging out on one device invalidates only that specific session cookie, allowing the student to remain logged in on the other device. Conversely, executing a password reset purges all active database sessions across all devices unconditionally.
- **MIME-Type & Magic Byte Spoofing**: Files renamed to `.pdf` or `.png` containing HTML, JavaScript payloads, or Windows/ELF binaries are inspected by low-level magic byte detection. The system inspects file headers directly rather than trusting the client-supplied `Content-Type` header, rejecting polyglot files with HTTP 400.
- **Document Quota Boundary**: If a student attempts to upload an 11th document when 10 documents are already present, the API rejects the request with HTTP 400 Bad Request before accepting or processing the file binary.
- **Account Deletion with Unpaid Draft Orders**: If a student requests account deletion while unpaid orders exist in their cart/checkout history, the unpaid orders are canceled and purged alongside profile credentials. Only completed, paid orders are retained for financial audit records.
- **Simultaneous Reset Token Submissions**: If a student submits the password reset form twice simultaneously using the same single-use token, the database transaction ensures only the first request succeeds; the concurrent request fails cleanly with an invalid token error.
- **Email Change Verification & Expiration**: If the 24-hour confirmation link for an email change expires or is rejected, the student's email remains the existing address without interruption. Submitting a new email change request supersedes and invalidates any previous pending email change token.
- **Logged-in Password Change**: A signed-in student may set a new password of at least 12 characters by supplying the current password. Other sessions for that account are deleted. The session that submitted the change stays valid. This is separate from the email reset link, which deletes every session.
- **Resend Signup Verification**: A resend form always returns the same generic message. Only an unverified account receives a new 24-hour link, and that send invalidates earlier unused signup links for the account.
- **Database Session Expiration**: Sessions older than 14 days automatically fail authentication on subsequent requests, prompting the user to log in again cleanly.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-011**: The system MUST authenticate students via Email and Password using standard database-backed Django sessions, issuing encrypted session cookies configured with `HttpOnly`, `Secure`, and `SameSite=Lax` (or `SameSite=None` across distinct domains over HTTPS) with mandatory CSRF token verification on all state-changing endpoints.
- **FR-011.1**: Passwords MUST be hashed using the Argon2 algorithm (`Argon2PasswordHasher`), enforcing a strict minimum length of 12 characters with no restrictive composition rules that reject long passphrases.
- **FR-011.2**: Authentication tokens, access tokens, or sensitive credentials MUST NOT be stored in browser `localStorage` or `sessionStorage`.
- **FR-011.3**: Student registration MUST allow immediate login with a soft-verification status. The system MUST send a single-use email verification link valid for 24 hours. Unverified accounts can explore profile and catalog, but protected operations (order checkout and document vault uploads) MUST be blocked until the email is verified.
- **FR-011.4**: Registration MUST collect email and password only. A duplicate email MUST return HTTP 400 with a clear "email already registered" message. Phone MAY be added later in `/profile` and is optional. This feature MUST NOT collect or store a name.
- **FR-011.5**: `is_totp_enabled` MUST default to false. This feature MUST NOT offer student authenticator-app enrollment in the v1 SPA. Staff two-factor authentication remains exclusively on Django Admin per Constitution Principle III.
- **FR-011.6**: A student MAY change their profile email only after supplying the correct current password. The confirmation link MUST be single-use and expire after 24 hours. The current email MUST remain the active login email until the link is verified. If the new address already belongs to another account, the system MUST return HTTP 400 with "email already registered" and send no link. Updating the optional phone MUST NOT require a password check.
- **FR-011.7**: A signed-in student MUST be able to set a new password of at least 12 characters by supplying their current password in `/profile`. That change MUST delete every other session for the account and MUST keep the session that submitted the change.
- **FR-012**: The system MUST enforce login rate limiting of 5 failed attempts per account or IP address within a 15-minute lockout window (enforcing Constitution Principle III over SRS FR-012's 5-minute figure), returning HTTP 429 Too Many Requests with a `Retry-After` header.
- **FR-012.1**: Login and password reset responses MUST return uniform messages regardless of whether an email exists in the system, preventing user enumeration attacks.
- **FR-013**: The system MUST support single-use, time-limited password reset links dispatched asynchronously via Celery SMTP workers over TLS.
- **FR-013.1**: Password reset links MUST expire after 30 minutes (enforcing Constitution Principle III over SRS FR-013's 60-minute figure).
- **FR-013.2**: A successful password reset MUST immediately purge all existing database sessions for that user account across all devices.
- **FR-013.3**: A successful password reset MUST NOT mark an unverified email as verified. Protected operations MUST remain gated until a signup verification link is used.
- **FR-014**: The system MUST provide student self-service account deletion requiring password confirmation, which deletes active sessions, removes email and phone, and permanently deletes uploaded documents, while retaining paid order history with disassociated user references (`user_id = NULL`) for financial auditing.
- **FR-015**: The system MUST store uploaded student documents directly as binary data (`bytea`) within PostgreSQL, strictly rejecting external object storage services.
- **FR-015.1**: Document uploads MUST be capped at a maximum of 5 MB (5,242,880 bytes), enforced at both the reverse proxy (Nginx `client_max_body_size`) and application layer.
- **FR-015.2**: The system MUST validate uploaded files by inspecting binary magic bytes, accepting only JPEG, PNG, and PDF formats, and rejecting SVG, HTML, scripts, or executables with HTTP 400 Bad Request.
- **FR-015.3**: The system MUST enforce strict object-level access control ensuring students can view, download, or delete only their own uploaded documents.
- **FR-015.4**: Each upload MUST require a document category: `passport`, `high_school_transcript`, `language_certificate`, `university_admission`, or `other`. Multiple files of the same category are permitted, up to a total quota of 10 documents per student. Exceeding 10 documents MUST return HTTP 400 Bad Request.
- **FR-015.5**: Deleting a document MUST execute an immediate hard-deletion of the relational row and its underlying `bytea` binary data in PostgreSQL.
- **FR-015.6**: Document endpoints MUST support both inline preview (`Content-Disposition: inline`) for PDF/images in the browser and forced attachment download (`Content-Disposition: attachment`), served with `Cache-Control: private, no-store`.
- **FR-016**: The frontend SPA MUST provide responsive, accessible authentication modals/pages (Login, Register, Forgot Password, Reset Password) and a Student Profile dashboard (`/profile`) supporting both English and Arabic RTL layouts with explicit `loading`, `empty`, `error`, and `success` states.

---

### Key Entities

- **User**: Represents a student identity in the system. Key attributes include unique identifier (UUIDv4), unique email address (login credential), optional phone number (max 32 characters, empty until set on the profile), password hash (Argon2), `is_totp_enabled` (boolean, default false, unused by this feature), email-verified flag (`is_email_verified`), active status, staff flag, and registration timestamp (`date_joined`). There is no name attribute.
- **UserSession**: Represents an active, database-backed authentication session managed via Django's standard session engine (table `django_session`). Key attributes include session key, session data payload, and expiration timestamp (default 14 days).
- **AuthToken**: Unified single-use cryptographic security token for email verification, email changes, and password recovery. Key attributes include token identifier (UUIDv4), user foreign reference, token hash (SHA-256), token type enum (`SIGNUP_VERIFICATION`, `PASSWORD_RESET`, `EMAIL_CHANGE`), staged target email (`new_email`), creation timestamp, expiration timestamp (30 minutes for reset, 24 hours for verification/change), and consumption timestamp (`consumed_at`).
- **DocumentVaultRecord**: Represents an uploaded educational or identification file stored directly in PostgreSQL `bytea` (table `common_document_vault`). Key attributes include document identifier (UUIDv4), user foreign reference, required document type (`passport`, `high_school_transcript`, `language_certificate`, `university_admission`, or `other`), original file name, binary file data (`bytea`), file size in bytes (capped at 5 MB), MIME type, and upload timestamp. A student may possess up to 10 rows.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of stored user passwords verify as Argon2id hashes (`argon2$argon2id$...`), with zero plaintext or legacy MD5/SHA1 hashes.
- **SC-002**: Rate limiting activates on exactly the 6th failed login attempt within the 15-minute lockout window from the same IP or account, responding with HTTP 429 in < 25 ms.
- **SC-003**: Password recovery notification tasks are enqueued and accepted by the asynchronous Celery worker queue in under 50 ms from form submission.
- **SC-004**: 100% of files containing executable headers, scripts, or SVG content disguised as valid documents are detected and rejected by binary inspection before database insertion.
- **SC-005**: 100% of unauthorized cross-account document access attempts by non-owner students result in HTTP 403 Forbidden with zero data disclosure.
- **SC-006**: Self-service account deletion purges 100% of the user's active database sessions and uploaded document binaries while preserving 100% of historical paid order accounting records.
- **SC-007**: 100% of document serving responses include `Cache-Control: private, no-store` and appropriate `Content-Disposition` headers (`inline` or `attachment`).
- **SC-008**: 100% of upload attempts that would exceed the 10-document quota per student are rejected with HTTP 400 before file persistence.
- **SC-009**: 100% of registration attempts for an already registered email return HTTP 400 and create zero additional user rows.
- **SC-010**: 100% of signed-in password changes delete every other session for that account and leave the submitting session valid.

---

## Assumptions

- **Session Persistence**: Sessions are persisted in the PostgreSQL database using Django's standard session engine (`django.contrib.sessions.backends.db`) rather than in-memory caches, guaranteeing session durability across application restarts.
- **Cookie Security Across Topologies**: In local development, cookies are served over HTTP with `SameSite=Lax`. In production and staging, `Secure=True` is enforced alongside Let's Encrypt TLS.
- **Free SMTP Tier**: Email dispatch utilizes standard transactional SMTP over TLS within a free provider tier, queueing messages through Celery and Redis to prevent blocking HTTP request workers.
- **Document Storage Volume**: PostgreSQL `bytea` storage is appropriate for the student document vault based on the 5 MB ceiling and max 10 documents per student in v1, with database backups encompassing both tabular data and binary documents.
- **Frontend State Flow**: Authentication state in the React SPA is managed via TanStack Query and React context, synchronizing with the backend session cookie without storing JWTs or session keys in `localStorage`.
- **Bilingual Experience**: All authentication and profile interfaces conform to Constitution Principle VI, supporting dynamic English and Arabic RTL mirroring with visible labels and accessible touch targets.
- **Out of Scope for This Feature**: Student authenticator-app enrollment, advisor document review status, a student name field, and any staff UI in the public SPA. Staff access to other students' records stays in Django Admin under a later feature.
