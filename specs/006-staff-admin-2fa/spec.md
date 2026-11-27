# Feature Specification: Hardened Staff Administration & Security Subsystem with TOTP 2FA

**Feature Branch**: `006-staff-admin-2fa`

**Created**: 2026-11-27

**Status**: Draft

**Input**: User description: "Docs/Specify-prompts/Specify-06-hardened-staff-administration.md"

## Clarifications

### Session 2026-11-27

- Q: For staff admin, should an idle session end after 60 minutes even though the constitution says a session lasts 14 days and must not expire sooner? → A: Student sessions stay 14 days. Staff admin sessions end after 60 minutes of inactivity and then require email, password, and a new TOTP code. A constitution amendment is required before implementation.
- Q: When staff mark an order Refunded, does that move money at Paymob or only the platform ledger? → A: Ledger only. Status, full amount, reason, actor, and Cairo timestamp. No Paymob API call.
- Q: May a refund be for part of the order total, or only the full amount? → A: Full order total only. Status becomes Refunded and cannot be refunded again.
- Q: Which staff members may view dossiers, change order status, and issue refunds? → A: Any active `is_staff` user may view dossiers, download documents, change allowed order statuses, and refund. Only `is_superuser` may change EGP prices.
- Q: Which order status changes may staff save in admin? → A: Staff may move `Pending_Payment` to `Cancelled`, and `Paid` to `Refunded`. Only the payment webhook may set `Paid`. `Refunded` and `Cancelled` are terminal. `Paid` cannot become `Cancelled`.
- Q: What must be written to the immutable admin audit log? → A: Create, update, delete, and refund only. Failed TOTP attempts go to structured JSON logs with no secret or code. Opening a dossier or downloading a document is not an audit row.
- Q: After five failed TOTP codes in 15 minutes, what is locked? → A: Failures are counted separately per account and per client IP. If either counter reaches 5 inside 15 minutes, the next attempt returns HTTP 429 with `Retry-After` for the rest of that window.
- Q: How should Django Admin deliver a student document for preview versus download? → A: Preview uses `Content-Disposition: inline`. Download uses `attachment` with the original filename. Both stream from `bytea` with the real MIME type and `Cache-Control: private, no-store`.
- Q: If a staff member leaves enrollment before confirming a code, what happens to the TOTP secret? → A: Keep one unconfirmed secret until a valid code confirms it, or an administrator runs the reset command.
- Q: Where must the Playwright admin login and TOTP check run? → A: `pytest` covers allowlist, TOTP, lockout, audit, and document streaming on every change. Playwright admin login and TOTP is a manual pre-release check, not a required CI job.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - IP-Allowlisted Administrative Route Protection & Boundary Defense (Priority: P1)

As the lead security officer, I want the administrative portal accessible only from allowlisted corporate IP addresses and VPNs at an unlinked, non-default URL path, so that arbitrary internet scanners, botnets, and unauthorized external actors cannot probe, brute-force, or enumerate the staff login interface.

**Why this priority**: Serves as the first line of defense (`BR-005`, `FR-014`, `CMP-008`, `TM-005`, Constitution Principle III). Shielding administrative endpoints at the Nginx reverse proxy prevents exposure of staff login surfaces to the public internet, eliminating automated credential stuffing and URL enumeration before any backend request is processed.

**Independent Test**: Attempt an HTTP/HTTPS request to the administrative path (`/secure-admin-portal/` or configured `DJANGO_ADMIN_URL`) from an external, non-allowlisted IP address. Verify that the Nginx reverse proxy immediately terminates the request with HTTP 403 Forbidden without proxying the request to the Django application server. Switch to an authorized corporate office IP or connected VPN address (e.g. `127.0.0.1`, `10.0.0.0/8`, `172.16.0.0/12`, or `192.168.0.0/16`) and repeat the request; verify the hardened administrative portal login screen renders securely over HTTPS with strict transport security headers. Verify that generic administrative probes (e.g. `/admin/`, `/administrator/`, `/wp-admin/`, `/backend-admin/`) immediately return HTTP 404 Not Found.

**Acceptance Scenarios**:

1. **Given** an incoming request to the administrative portal originating from an IP address not present in the allowlist, **When** the request arrives at the reverse proxy, **Then** Nginx immediately drops the request with HTTP 403 Forbidden without forwarding any payload or socket connection to the Django backend.
2. **Given** an incoming request originating from an allowlisted corporate office or VPN IP address, **When** the configured administrative path is requested, **Then** Nginx proxies the request to the backend Gunicorn/Django service, presenting the hardened staff login view over HTTPS with strict security headers (`HSTS`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`).
3. **Given** an incoming request probing common administrative URL patterns (`/admin/`, `/administrator/`, `/wp-admin/`), **When** received from any IP, **Then** the reverse proxy returns an immediate HTTP 404 Not Found, disclosing zero hints regarding the existence or location of the actual administrative portal.
4. **Given** the production React Single-Page Application (SPA) bundle, **When** inspected via static code analysis or bundle inspection, **Then** the build contains 0 bytes of staff administrative views, routing logic, navigation links, or references to the private administrative URL path (Constitution Principle II, ADR-002).

---

### User Story 2 - Mandatory TOTP Two-Factor Authentication (2FA) for Staff Accounts (Priority: P1)

As an administrative counselor or admissions manager, I want my staff account protected by mandatory time-based one-time password (TOTP) two-factor authentication using an authenticator application, so that a compromised password alone cannot grant unauthorized access to sensitive student dossiers, academic records, or financial transactions.

**Why this priority**: Primary authentication hardening for privileged accounts (`FR-014`, `CMP-005`, `TM-005`, Constitution Principle III). Enforcing mandatory RFC 6238 TOTP two-factor authentication across all staff and superuser accounts prevents account takeovers from phishing, credential reuse, or password compromise.

**Independent Test**: Create a staff account (`is_staff=True`). Log in to the administrative portal using valid email and primary password. Verify the system redirects the staff member to a mandatory TOTP device enrollment workflow displaying an RFC 6238 compliant QR code and manual key. Reload the enrollment view and verify the same unconfirmed secret and QR code are shown. Scan the QR code using a standard authenticator app (e.g. Google Authenticator, Microsoft Authenticator) and submit the current 6-digit code. Verify the device is registered and an authenticated staff session is established. Log out and log back in: submit primary credentials, verify a secondary 6-digit token prompt is presented, submit an expired or invalid code, verify access is denied with a generic error, and then submit a valid current 6-digit code to successfully access the dashboard. Submit 5 wrong codes for that account and, separately, 5 wrong codes from one client IP, and verify the next attempt on the tripped counter returns HTTP 429.

**Acceptance Scenarios**:

1. **Given** a newly provisioned staff account without a registered TOTP device, **When** logging in with valid primary credentials, **Then** access to all administrative modules is withheld and the user is redirected to a secure TOTP enrollment view displaying a base32 secret and QR code. Reloading that view before confirmation shows the same unconfirmed secret.
2. **Given** a staff member on the TOTP enrollment view, **When** they scan the QR code and submit a valid 6-digit token generated by their authenticator app within the 30-second window, **Then** the TOTP device is marked verified, the user's `is_totp_enabled` flag is set to true, and administrative access is unlocked.
3. **Given** an existing staff user with an active TOTP device, **When** submitting valid email and password credentials, **Then** the system prompts for a 6-digit secondary verification code.
4. **Given** an active TOTP verification challenge, **When** the staff member submits a valid 6-digit code within the current time step (RFC 6238), **Then** an administrative database session is created with `Secure`, `HttpOnly`, and `SameSite` cookie protections.
5. **Given** an incorrect, malformed, or expired 6-digit TOTP code, **When** submitted, **Then** access is denied with a generic error message, the failed attempt is written to structured JSON logs without the TOTP secret or code and without an `AuditLogEntry`, and the staff session remains unauthenticated.
6. **Given** 5 failed TOTP verification attempts within a 15-minute window on either the staff account counter or the client IP counter, **When** another attempt is made on that counter, **Then** the staff login interface responds with HTTP 429 Too Many Requests and a `Retry-After` header covering the rest of that 15-minute window. The other counter is unchanged.

---

### User Story 3 - Student Application Dossier Inspection & Binary Document Download (Priority: P2)

As an admissions advisor, I want to view a student's profile, review their booked consultation and educational services, and download their uploaded binary documents (passports, transcripts, language certificates) directly inside Django Admin, so that I can verify applicant eligibility and compile official German university submission dossiers.

**Why this priority**: Core staff operational workflow for educational service fulfillment (`BR-005`, `FR-014`, `FR-015`, `CMP-004`, `CMP-005`, Constitution Principle I). Staff require reliable, secure access to student records and PostgreSQL `bytea` documents without exposing student data to unvetted third-party storage or the public SPA.

**Independent Test**: Log in to Django Admin as any active staff user with TOTP verification. Navigate to the Students section and select a student profile. Verify that all submitted orders, line items, order status flags, and uploaded document vault records are visible with creation timestamps in `Africa/Cairo`, and that opening the profile does not insert an audit row. Preview an uploaded PDF and confirm `Content-Disposition: inline`. Download the same file and confirm `Content-Disposition: attachment` with the original filename. Both responses stream from PostgreSQL `bytea` with `Content-Type: application/pdf` and `Cache-Control: private, no-store`.

**Acceptance Scenarios**:

1. **Given** any active staff member in Django Admin, **When** opening a student's administrative view, **Then** the system displays the student's email, phone number, registration date, email verification status, linked orders, and document vault items, and no immutable audit row is written for that view.
2. **Given** a student with uploaded documents stored in PostgreSQL `bytea`, **When** the staff member chooses Preview, **Then** the binary payload is streamed with the matching MIME type and `Content-Disposition: inline`. **When** the staff member chooses Download, **Then** the same stream uses `Content-Disposition: attachment` with the original filename. Both responses use `Cache-Control: private, no-store` and neither writes an audit row.
3. **Given** the administrative document list, **When** rendered for staff, **Then** the admin form excludes loading raw binary `bytea` data into HTML form fields or page memory, loading only metadata (filename, file size, MIME type, upload timestamp) to prevent server memory exhaustion.
4. **Given** a document with missing or corrupted binary data, **When** a download is requested, **Then** the system handles the error gracefully, logging an application warning and returning a clear administrative error without crashing the server.

---

### User Story 4 - Administrative Order Lifecycle & Refund Governance (Priority: P2)

As an admissions manager or finance officer, I want to inspect customer orders, transition order statuses across their lifecycle (`Pending_Payment`, `Paid`, `Cancelled`, `Refunded`), and execute service refunds in compliance with Egyptian Consumer Protection Law 181/2018 directly in Django Admin, so that all transactional changes are authorized, validated, and kept strictly off the public client interface.

**Why this priority**: Enforces critical business and legal compliance rules (`BR-005`, `BR-007`, `FR-014`, Constitution Principle IV). Refunds must be performed exclusively by authorized staff inside Django Admin; the public React SPA is strictly forbidden from offering self-service refund actions.

**Independent Test**: Log in to Django Admin as any active staff user. Locate a customer order in `Paid` status. Refund it for the full order total with a reason. Confirm the status becomes `Refunded`, the refund amount equals the order total as `NUMERIC(10, 2)`, the Cairo timestamp and actor are stored, no Paymob API call is made, and an immutable audit row is appended. Confirm a second refund and a change back to `Paid` are rejected. Confirm a `Pending_Payment` order can be set to `Cancelled`, and that staff cannot set `Paid`. Confirm the public React SPA and public API expose no refund control.

**Acceptance Scenarios**:

1. **Given** an order in `Paid` status, **When** any active staff user processes a refund via Django Admin, **Then** the order status transitions to `Refunded` for the full order total only, recording the refund reason, refunded amount in Egyptian Pounds (`NUMERIC(10, 2)`), actor, and Cairo timestamp, with no Paymob API call. A partial amount is rejected.
2. **Given** an order in `Pending_Payment` status, **When** staff cancel it, **Then** the status becomes `Cancelled`. Staff cannot set `Paid`; only the payment webhook can.
3. **Given** an order in `Refunded` or `Cancelled`, **When** staff attempts any further transition, **Then** the form rejects the save. **Given** an order in `Paid`, **When** staff tries to set `Cancelled` or a partial refund, **Then** the form rejects the save.
4. **Given** the public React SPA and public DRF REST API, **When** inspected, **Then** zero client endpoints or UI buttons allow initiating a refund, enforcing Constitution Principle IV.

---

### User Story 5 - Immutable Administrative Audit Logging & SuperAdmin Price Management (Priority: P3)

As a compliance auditor or SuperAdmin, I want an immutable audit trail capturing every staff create, update, delete, and refund action on users, products, orders, and student documents, and I want SuperAdmin controls to update EGP service pricing with automatic catalog cache purging, so that administrative accountability is guaranteed and catalog currency adjustments remain synchronized.

**Why this priority**: Required for regulatory auditing and financial stability (`BR-005`, `RSK-004`, `TM-005`, Constitution Principle III, VII). Traceability of staff actions protects student records from insider abuse, while safe price updates prevent stale catalog data.

**Independent Test**: Have any active staff user update an order status or record a full refund. Verify a new immutable audit row records the staff member's ID/email, client IP address, action timestamp in `Africa/Cairo`, affected entity, and field changes. Open a student dossier and download a document and verify neither action adds an audit row. As a SuperAdmin, edit the price of a catalog service in Django Admin. Confirm the price saves as `NUMERIC(10, 2)` and that the Redis catalog cache key is purged. As a non-superuser staff member, confirm price fields cannot be saved.

**Acceptance Scenarios**:

1. **Given** any create, update, or delete operation executed by staff in Django Admin across `User`, `Product`, `Order`, or `DocumentVaultRecord` models, **When** the transaction commits, **Then** an immutable audit record is created capturing `user_id`, `client_ip`, `action_time`, `content_type`, `object_id`, and `change_message`.
2. **Given** the administrative audit log entries, **When** viewed by staff, **Then** the log entries are strictly read-only; no staff member (including superusers) can delete or alter audit history records through the administrative interface.
3. **Given** a SuperAdmin updating the EGP price of an educational service product in Django Admin, **When** saved, **Then** the change is validated as a positive decimal, committed to PostgreSQL, and the Redis catalog cache is purged immediately per `RSK-004`.
4. **Given** a standard staff advisor without superuser privileges, **When** accessing the catalog pricing section, **Then** catalog price fields are read-only or restricted to SuperAdmin role only.

---

### Edge Cases

- **Staff Account Lockout & TOTP Loss**: If a staff member loses their authenticator device or phone, an emergency administrative CLI command (`python manage.py reset_totp_device <email>`) executable only by root container administrators on the production host allows resetting the staff user's TOTP device, reverting them to enrollment state without compromising security boundaries.
- **2FA Brute-Force & Token Stuffing**: Failed TOTP attempts increment two separate counters: one per staff account and one per client IP. When either counter reaches 5 failures inside 15 minutes, the next attempt on that counter returns HTTP 429 Too Many Requests with `Retry-After` for the remainder of that window. The other counter is not incremented by that block. Failed attempts are written to structured JSON logs and MUST NOT include the TOTP secret or submitted code. They are not `AuditLogEntry` rows.
- **Unattended Workstation Session Inactivity**: Staff administrative sessions end after 60 minutes without a request. The staff member must sign in again with email, password, and a new TOTP code. Student SPA sessions remain valid for 14 days. This staff exception contradicts Constitution Principle III until that principle is amended; implementation MUST NOT start until the amendment is accepted.
- **Abandoned TOTP enrollment**: Reloading or leaving the enrollment view before a valid code is accepted keeps the same unconfirmed secret and QR code. A new secret is created only by `reset_totp_device` or when no unconfirmed device exists yet.
- **Refund scope**: Admin refunds record a ledger adjustment for the full order total. They do not call Paymob. Partial amounts are rejected. `Refunded` and `Cancelled` cannot change again.
- **IP Spoofing Behind Reverse Proxy**: The backend application must inspect client IP addresses strictly from trusted Nginx proxy headers (`X-Real-IP` and validated `X-Forwarded-For`), rejecting any spoofed client headers originating from untrusted upstream networks.
- **Reverse Proxy Header Tampering**: Nginx strips untrusted incoming `X-Forwarded-*` headers from external clients before setting internal proxy headers forwarded to Django.
- **Clock Drift Between Device and Server**: Authenticator TOTP tokens are generated based on 30-second time steps. The verification engine supports a tolerance window of ±1 step (30 seconds before and after) to accommodate minor client device clock drift while rejecting expired or future tokens.
- **Staff User Demotion / Deactivation**: If a staff user's `is_staff` or `is_active` flag is set to `False` by an administrator, all active database sessions belonging to that staff member are terminated immediately, preventing subsequent access without re-evaluating permissions.
- **Large Document Streaming Memory Protection**: When staff download multi-megabyte student documents (up to 5 MB), the Django admin response streams chunks (`FileResponse` / streaming iterator) from PostgreSQL `bytea` rather than reading entire binaries into memory, preventing memory spikes when multiple advisors review applications simultaneously.
- **Concurrent Order Status Modifications**: If two advisors attempt to update the same customer order concurrently (e.g. one canceling while the other refunds), optimistic locking or database row locking (`select_for_update`) ensures only the first valid status transition commits; the second attempt is rejected with a concurrency warning.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-014**: The system MUST restrict staff administrative management exclusively to Django Admin, reachable only on an unlinked, non-default URL path (`DJANGO_ADMIN_URL` / `ADMIN_URL_PATH`), guarded at the Nginx reverse proxy by an IP allowlist (`STAFF_IP_ALLOWLIST`), with mandatory TOTP two-factor authentication (2FA) enforced on all staff and superuser accounts.
- **FR-014.1**: Nginx MUST terminate requests to the administrative URL path originating from non-allowlisted IP addresses with HTTP 403 Forbidden before the request reaches the Django backend.
- **FR-014.2**: Nginx MUST reject common administrative probing paths (`/admin`, `/admin/`, `/administrator`, `/wp-admin`, `/backend-admin`) with HTTP 404 Not Found for all clients.
- **FR-014.3**: The system MUST enforce RFC 6238 Time-Based One-Time Password (TOTP) two-factor authentication on every user account where `is_staff=True` or `is_superuser=True`. Staff accounts lacking a confirmed TOTP device MUST be redirected to a guided setup view to scan a QR code and verify a 6-digit code before accessing any administrative model. Until confirmation, the same unconfirmed secret MUST be reused across reloads. A new secret is issued only when none exists or when `reset_totp_device` clears it.
- **FR-014.4**: The TOTP verification engine MUST support standard 30-second time steps with a drift tolerance of at most ±1 step (30 seconds) to accommodate minor client clock variance, rejecting any token outside this boundary.
- **FR-014.5**: The system MUST count failed TOTP attempts separately per staff account and per client IP. When either counter reaches 5 failures within 15 minutes, the next attempt on that counter MUST return HTTP 429 Too Many Requests with a `Retry-After` header for the rest of that window. Failed attempts MUST be written to structured JSON logs without the TOTP secret or submitted code, and MUST NOT create an `AuditLogEntry`.
- **FR-014.6**: The system MUST provide a management command (`python manage.py reset_totp_device <email>`) executable only from the host CLI to clear a staff member's TOTP configuration, including any unconfirmed secret, in the event of device loss or lockout.
- **FR-014.7**: Staff administrative sessions MUST end after 60 minutes without a request, requiring email, password, and a new TOTP code. Student sessions MUST remain valid for 14 days. Because Principle III currently forbids any session expiring sooner than 14 days, a constitution amendment MUST be accepted before this requirement is implemented.
- **FR-014.8**: The production React SPA build MUST NOT contain any staff UI components, administrative routing, navigation controls, or references to the private administrative URL path, satisfying ADR-002 and Constitution Principle II.
- **FR-014.9**: The system MUST maintain an immutable audit trail (`AuditLogEntry`) in PostgreSQL recording the user ID, client IP address, timestamp in `Africa/Cairo`, content type, object ID, and action description for create, update, delete, and refund actions performed in Django Admin. Opening a dossier and downloading or previewing a document MUST NOT write an audit row.
- **FR-014.10**: Django Admin MUST provide an admissions dossier view enabling any active staff user to inspect student profile data, order history, and uploaded document vault records (`DocumentVaultRecord`). Preview MUST stream the PostgreSQL `bytea` with `Content-Disposition: inline`. Download MUST stream it with `Content-Disposition: attachment` and the original filename. Both MUST set the matching `Content-Type` (`application/pdf`, `image/jpeg`, or `image/png`) and `Cache-Control: private, no-store`, and MUST NOT load binary fields into form memory.
- **FR-014.11**: Any active staff user (`is_staff=True` and `is_active=True`) MUST be able to move an order from `Pending_Payment` to `Cancelled` and from `Paid` to `Refunded`. Only the payment webhook may set `Paid`. `Refunded` and `Cancelled` are terminal. `Paid` MUST NOT become `Cancelled`. A refund MUST equal the full order total (`NUMERIC(10, 2)`), record reason, actor, and Cairo timestamp, and MUST NOT call Paymob. Partial amounts MUST be rejected. Client-facing refund actions in the public SPA are forbidden per Constitution Principle IV. The ledger record is the administrative compliance record for Egyptian Consumer Protection Law 181/2018.
- **FR-014.12**: Product EGP price updates in Django Admin MUST be restricted to `is_superuser=True`, validated as positive decimals with two decimal places (`NUMERIC(10, 2)`), and MUST automatically purge the Redis catalog cache upon save per `RSK-004`. Non-superuser staff MUST NOT be able to save price changes.
- **FR-014.13**: `pytest` MUST cover IP allowlisting, TOTP verification and rejection, per-account and per-IP lockout, audit-log persistence, the order transition rules, and document streaming on every change. Playwright verification of Django Admin login and TOTP flows is a manual pre-release gate and MUST NOT be a required CI job.

---

### Key Entities

- **StaffUser**: Represents an administrative user identity within the `authentication_user` table. Key attributes include UUID identifier, email address, password hash (Argon2id), `is_staff` (True), `is_superuser` (boolean), `is_active` (boolean), and `is_totp_enabled` (True once verified).
- **TOTPDevice**: Represents an RFC 6238 TOTP configuration linked to a staff user. At most one unconfirmed device and one confirmed device are in play for enrollment: the unconfirmed secret stays stable until confirmed or cleared. Key attributes include device identifier, user foreign reference, cryptographic secret key (base32), step duration (30 seconds), digits (6), confirmed/verified status flag, creation timestamp, and last verified counter/timestamp to prevent token reuse.
- **AuditLogEntry**: Represents an immutable administrative action log entry stored in PostgreSQL. Key attributes include log UUID, authenticated staff user foreign reference (`user_id`), client IP address (IPv4/IPv6), timestamp with timezone in `Africa/Cairo`, target model (`content_type`), target entity identifier (`object_id`), action type enum (`CREATE`, `UPDATE`, `DELETE`, `REFUND`), and serialized change details (`change_message`).
- **StudentApplicationDossier**: An aggregated administrative view combining a student's `User` account details, linked `DocumentVaultRecord` rows (stored in PostgreSQL `bytea`), and associated `Order` records and lifecycle states.
- **OrderRefundRecord**: Represents one ledger refund on an `Order`, not a Paymob refund. The amount MUST equal the full order total (`NUMERIC(10, 2)`). Key attributes include order reference, refund amount, refund reason text, staff actor reference, and authorization timestamp in `Africa/Cairo`. An order has at most one such record.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of staff and superuser accounts enforce verified TOTP 2FA before granting access to any administrative dashboard or data model.
- **SC-002**: 100% of external HTTP/HTTPS requests to the administrative URL path originating from non-allowlisted IP addresses are rejected at the Nginx reverse proxy with HTTP 403 Forbidden with 0% false allowance.
- **SC-003**: 100% of generic administrative scanning paths (`/admin`, `/admin/`, `/administrator`, `/wp-admin`) return HTTP 404 Not Found, disclosing zero infrastructure details.
- **SC-004**: The compiled React SPA production bundle contains exactly 0 bytes of staff administrative views, routing logic, or references to the private administrative URL.
- **SC-005**: 100% of create, update, delete, and refund actions performed in Django Admin generate an immutable audit log entry capturing user ID, IP address, timestamp, and field changes.
- **SC-006**: Inactive staff administrative sessions end after 60 minutes without a request and require email, password, and TOTP. Student sessions still last 14 days. This outcome is blocked until Principle III is amended.
- **SC-007**: When either the per-account or per-IP TOTP failure counter reaches 5 within 15 minutes, the next attempt on that counter returns HTTP 429 with `Retry-After`. The other counter does not trip.
- **SC-008**: 100% of student document previews use `Content-Disposition: inline`, and 100% of downloads use `attachment` with the original filename. Both stream the correct MIME type from PostgreSQL `bytea` with `Cache-Control: private, no-store` and do not load raw binaries into form memory.
- **SC-009**: 100% of product price updates performed by a superuser in Django Admin purge the Redis catalog cache key in under 50 ms. Non-superuser price saves are rejected.
- **SC-010**: `pytest` verifies IP allowlist filtering, TOTP verification, separate account and IP lockout, audit log persistence for create/update/delete/refund only, order transition rules, and document content-disposition with a 100% pass rate on every change. Playwright admin login and TOTP is a manual pre-release check.

---

## Assumptions

- **Reverse Proxy Egress Configuration**: Allowlisted staff IP addresses and corporate VPN CIDR blocks are provided via environment variables (`STAFF_IP_ALLOWLIST`) and configured in Nginx configuration files without requiring manual container rebuilds.
- **Time Synchronization Protocol**: Both the host server and client authenticator devices maintain system clock synchronization via Network Time Protocol (NTP) within standard 30-second tolerances.
- **RFC 6238 Compliance**: Staff members utilize standard TOTP-compliant authenticator applications (such as Google Authenticator, Microsoft Authenticator, Apple Passwords, 1Password, or Bitwarden) supporting 6-digit codes and 30-second intervals.
- **Database-Backed Sessions**: Administrative sessions are managed using Django's database session engine with session keys stored in PostgreSQL and cookies secured with `HttpOnly`, `Secure`, and `SameSite` flags.
- **Bilingual SPA Unaffected**: Staff workflows are conducted through Django Admin; the public React SPA remains dedicated to student users and visitors, supporting bilingual English and Arabic RTL layouts as mandated by Constitution Principle VI.
- **Refund Policy Scope**: Refunds recorded through Django Admin are ledger adjustments for the full order total under Egyptian Consumer Protection Law 181/2018. Paymob monetary reversals are outside this feature.
- **Constitution gate**: The 60-minute staff idle timeout requires an accepted amendment to Principle III before implementation. Student session lifetime stays 14 days.
- **Dependencies Available**: Standard, battle-tested Django two-factor libraries (`django-otp`, `django-two-factor-auth`) compatible with Python 3.15.2 and Django 6.1.3 are utilized for TOTP generation and verification.
