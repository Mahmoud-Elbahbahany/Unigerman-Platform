# Research & Technical Decisions: Hardened Staff Administration & Security Subsystem with TOTP 2FA

**Feature Branch**: `006-staff-admin-2fa`  
**Feature Directory**: `specs/006-staff-admin-2fa`  
**Date**: 2026-11-27  
**Status**: Completed  

---

## 1. Nginx Reverse Proxy Route Isolation & IP Allowlisting (`CMP-008`)

### Problem Statement
Exposing the staff administrative portal to the public internet creates severe vulnerability to automated URL discovery, brute-force credential stuffing, and zero-day admin exploits (`TM-005`). Constitution Principle III and requirement `FR-014` mandate that staff administrative capabilities reside on an unlinked, non-default URL path accessible only from authorized corporate offices or VPN endpoints.

### Decision
1. **Configurable Administrative Route**:
   - Django mounts the admin interface at a path driven by the `ADMIN_URL_PATH` environment variable (default: `secure-admin-portal/`).
2. **Reverse Proxy IP/CIDR Boundary**:
   - In `docker/nginx/nginx.conf`, enforce network-level egress restrictions inside the admin location block:
     ```nginx
     location /unigerman-secure-admin-portal/ {
         allow 127.0.0.1;
         allow 10.0.0.0/8;
         allow 172.16.0.0/12;
         allow 192.168.0.0/16;
         deny all;

         proxy_pass http://django_backend;
         proxy_set_header Host $host;
         proxy_set_header X-Real-IP $remote_addr;
         proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
         proxy_set_header X-Forwarded-Proto $scheme;
     }
     ```
   - Requests from unauthorized IPs immediately receive HTTP 403 Forbidden without reaching Gunicorn or Django.
3. **Probing Path Traps**:
   - Generic admin discovery paths (`/admin`, `/admin/`, `/administrator`, `/wp-admin`, `/backend-admin`) are rejected unconditionally with HTTP 404 Not Found in Nginx to disclose zero details about platform technology.
4. **Header Sanitization**:
   - Nginx strips incoming untrusted `X-Forwarded-*` headers from external clients, ensuring `request.META['REMOTE_ADDR']` / `X-Real-IP` cannot be spoofed.

### Rationale
- Reverse proxy layer rejection protects the backend Python runtime from connection saturation and brute-force processing.
- Non-default path obscuration eliminates automated vulnerability scanners targeting default `/admin/`.

### Alternatives Considered
- *Application-layer IP filtering in Django middleware*: Rejected as primary defense because it still incurs WSGI process execution, Python memory overhead, and DB connection pooling for rejected requests. Middleware is maintained as a defense-in-depth secondary check.
- *mTLS (Mutual TLS) client certificates*: Evaluated as highly secure, but rejected for v1 due to operational complexity of issuing and rotating X.509 client certificates for staff counselors on mobile devices.

---

## 2. Mandatory TOTP Two-Factor Authentication Engine (`CMP-005`)

### Problem Statement
A compromised staff password must not allow unauthorized entry into administrative dossiers or student data (`TM-005`, Constitution Principle III). Staff accounts (`is_staff=True` and `is_superuser=True`) must mandate two-factor authentication via standard authenticator apps without requiring SMS or proprietary authenticators.

### Decision
1. **Engine Selection**:
   - Utilize RFC 6238 Time-Based One-Time Password (TOTP) supported by `django-otp` (`django_otp.plugins.otp_totp`).
   - Pin dependencies: `django-otp>=1.5.0` and `qrcode>=7.4.2`.
2. **Custom Hardened Staff Admin Site (`StaffOTPAdminSite`)**:
   - Subclass `OTPAdminSite` from `django_otp.admin.OTPAdminSite`.
   - Override login handling:
     - Step 1: Primary authentication (Email + Argon2 password).
     - Step 2: Verification of confirmed TOTP device token.
     - Enrollment Interception: If a staff user has `is_staff=True` or `is_superuser=True` but no confirmed `TOTPDevice`, redirect immediately to `/admin/totp/setup/` to complete QR code setup. Access to model views is denied until verified.
3. **Unconfirmed Secret Stability & QR Code Workflow**:
   - When entering setup, generate a base32 TOTP secret and render an SVG/PNG QR code using the `otpauth://totp/UniGerman:<email>?secret=<base32>&issuer=UniGerman` URI scheme.
   - Reuse the existing unconfirmed device record on page refresh rather than generating new secrets, ensuring the displayed QR code remains valid until the user confirms a 6-digit code.
   - Upon successful verification of the 6-digit code within the current time step (30 seconds, ±1 step drift tolerance):
     - Mark the `TOTPDevice` as `confirmed=True`.
     - Update `User.is_totp_enabled = True`.
4. **Emergency CLI Lockout Recovery**:
   - Provide a Django management command `python manage.py reset_totp_device <email>` executable only from the production host container shell.
   - Deletes all `TOTPDevice` records for the user and resets `is_totp_enabled = False`, prompting re-enrollment on next login.

### Rationale
- RFC 6238 is an open, vendor-neutral standard compatible with Google Authenticator, Microsoft Authenticator, 1Password, and Bitwarden.
- Does not rely on telecom infrastructure or SMS delivery costs, adhering to Constitution Principle III (no SMS recovery).

### Alternatives Considered
- *WebAuthn / FIDO2 Hardware Keys*: Excellent security, but requires physical security key hardware distribution not yet available across all remote intake staff.
- *`django-two-factor-auth` package*: Evaluated, but found to introduce excessive dependencies (phone backup, Twilio, template overrides) that conflict with the clean, isolated Django Admin architecture. Using clean `django-otp` with a custom `StaffOTPAdminSite` delivers a minimal, robust solution.

---

## 3. Brute-Force Rate Limiting & Account/IP Lockout Architecture

### Problem Statement
Automated attackers targeting staff accounts could attempt to guess 6-digit TOTP tokens (1,000,000 possible values) during the 30-second window. A strict rate-limiting and lockout mechanism is required.

### Decision
1. **Dual Independent Counters**:
   - Implement rate-limiting using Redis/Django cache with two distinct keys:
     - Account counter: `staff_totp_fail:account:<user_id>` (TTL 15 minutes / 900 seconds).
     - Client IP counter: `staff_totp_fail:ip:<client_ip>` (TTL 15 minutes / 900 seconds).
2. **Lockout Threshold**:
   - Maximum 5 failed attempts per counter within 15 minutes.
   - On the 6th failed attempt on either counter:
     - Return HTTP 429 Too Many Requests immediately.
     - Include `Retry-After: <remaining_seconds>` header.
     - The tripped counter does not increment or lock the other counter.
3. **Audit & Log Safety**:
   - Failed attempts are logged to structured JSON logs (`ApplicationErrorLog` / Nginx structured logs).
   - Log rows strictly omit the TOTP secret, entered codes, and password strings.
   - Failed login attempts do not create `AuditLogEntry` rows (which are reserved for data mutation events).

### Rationale
- Separate account and IP counters prevent a distributed botnet from bypassing account lockouts while ensuring an IP-level attack does not lock out legitimate staff from other networks.

---

## 4. Staff Session Inactivity Timeout & Constitution Amendment Gate

### Problem Statement
Staff workstations left unattended in office or remote environments pose an information disclosure risk for sensitive student academic records (`TM-005`). Requirement `FR-014.7` specifies that staff admin sessions must expire after 60 minutes of inactivity. However, Constitution Principle III states:
> *"A session MUST remain valid for 14 days, matching Django's default session age, and MUST NOT expire sooner."*

### Decision
1. **Governance & Amendment Gate**:
   - A formal Constitution Amendment (Patch/Minor update) must be documented in `constitution.md` to establish an explicit exception:
     > *"Staff administrative sessions on Django Admin MUST terminate after 60 minutes of inactivity, requiring re-authentication with email, password, and TOTP. Student application sessions in the React SPA MUST remain valid for 14 days and MUST NOT expire sooner."*
2. **Technical Implementation**:
   - Implement `StaffSessionIdleTimeoutMiddleware`:
     - Inspects requests destined for `ADMIN_URL_PATH`.
     - Tracks `request.session['last_staff_activity']` timestamp.
     - If `(now - last_staff_activity) > 3600 seconds`:
       - Flush the session (`request.session.flush()`).
       - Redirect to staff login with an inactivity timeout notification.
     - If valid, update `request.session['last_staff_activity'] = now`.

---

## 5. Student Application Dossier & PostgreSQL `bytea` Binary Streaming (`CMP-004`)

### Problem Statement
Admissions advisors need to inspect applicant profiles, review service orders, and download uploaded verification documents (passports, transcripts, language certificates). Constitution Principle I mandates storing documents in PostgreSQL `bytea` capped at 5 MB, with zero external S3/cloud storage. Loading multi-megabyte binary data into Django Admin change forms causes worker memory bloat and performance degradation.

### Decision
1. **Memory Protection in Django Admin**:
   - In `DocumentVaultRecordAdmin`, continue to exclude `file_data` from form rendering (`exclude = ("file_data",)`).
2. **Custom Dossier Admin View**:
   - Register a custom inline or linked view in `UserAdmin`:
     - Displays student account status, verification flag, linked order history, and uploaded document vault records.
3. **Secure Streaming Endpoints**:
   - Implement dedicated streaming actions in Django Admin:
     - **Preview**: `GET .../document/<uuid>/preview/` sets `Content-Disposition: inline` and `Content-Type: <mime_type>`.
     - **Download**: `GET .../document/<uuid>/download/` sets `Content-Disposition: attachment; filename="<original_filename>"`.
     - Both endpoints set `Cache-Control: private, no-store`.
   - Streaming is delivered using `FileResponse` wrapping a generator/iterator that reads the `bytea` field in 64 KB chunks, avoiding loading the entire file into WSGI process memory.

### Rationale
- Complies strictly with Constitution Principle I (`bytea` persistence).
- Protects Gunicorn worker threads from memory spikes during concurrent document downloads.

---

## 6. Order Lifecycle Management & Administrative Refund Governance (`CMP-003`)

### Problem Statement
Egyptian Consumer Protection Law 181/2018 grants consumers a 14-day refund right for eligible services. Constitution Principle IV strictly forbids client-initiated refunds in the React SPA. All refunds and order cancellations must be managed by staff in Django Admin.

### Decision
1. **Order Domain Model (`CMP-003`)**:
   - Establish the `orders` module with Clean Architecture:
     - `Order`: UUID primary key, student FK (`User`), `status` choices (`Draft`, `Pending_Payment`, `Paid`, `Cancelled`, `Refunded`), `total_egp` (`NUMERIC(10, 2)`), `created_at`, `paid_at`.
     - `OrderItem`: UUID primary key, order FK, product FK (`Product`), `quantity`, `unit_price_egp` (`NUMERIC(10, 2)`).
     - `OrderRefundRecord`: UUID primary key, order OneToOne, `amount` (`NUMERIC(10, 2)` equal to order total), `reason`, `refunded_by` (`User`), `created_at` (TIMESTAMPTZ `Africa/Cairo`).
2. **Status Transition Validation**:
   - Staff may move `Pending_Payment` -> `Cancelled`.
   - Staff may move `Paid` -> `Refunded` (full order total only, requiring refund reason text).
   - `Paid` cannot become `Cancelled`.
   - `Refunded` and `Cancelled` are terminal.
   - Staff cannot manually set `Paid`; only the Paymob webhook (Step 08) can transition an order to `Paid`.
3. **Ledger-Only Refund**:
   - Administrative refunds record a platform financial ledger adjustment only.
   - No direct HTTP call to Paymob is made in this feature (payment gateway refund APIs are outside Step 06 scope).

---

## 7. Immutable Administrative Audit Logging (`CMP-005`)

### Problem Statement
Compliance standards require full traceability of staff modifications to student dossiers, order statuses, product prices, and refunds (`BR-005`, `TM-005`, Constitution Principle III).

### Decision
1. **`AuditLogEntry` Model**:
   - Persisted in PostgreSQL table `authentication_audit_log`:
     - `id`: UUIDv4 primary key.
     - `user_id`: UUID of the authenticated staff member.
     - `user_email`: Normalized email string (preserved even if user is deleted).
     - `ip_address`: Client IP address from `X-Real-IP`.
     - `action_time`: TIMESTAMPTZ in `Africa/Cairo`.
     - `content_type`: String identifier (e.g. `authentication.user`, `catalog.product`, `orders.order`, `common.documentvaultrecord`).
     - `object_id`: String representation of target primary key.
     - `object_repr`: Human-readable summary of target entity.
     - `action_flag`: String enum (`CREATE`, `UPDATE`, `DELETE`, `REFUND`).
     - `change_message`: JSON or structured text detailing changed fields and values.
2. **Audit Interception**:
   - Intercept mutations in `ModelAdmin.log_addition`, `log_change`, `log_deletion`, and custom refund actions.
3. **Immutability Enforcement**:
   - Register `AuditLogEntryAdmin` with:
     - `has_add_permission = False`
     - `has_change_permission = False`
     - `has_delete_permission = False`
   - Even SuperAdmins cannot modify or delete audit rows via Django Admin.
4. **Scope Filtering**:
   - Read/view actions (opening a dossier, previewing/downloading a document) do NOT create audit rows to prevent log bloat.
   - Failed TOTP attempts do NOT create audit rows (they are logged in application error/structured logs).

---

## 8. SuperAdmin EGP Price Management & Catalog Cache Purging (`RSK-004`)

### Problem Statement
Product pricing updates must be restricted to SuperAdmins (`RSK-004`). When prices are adjusted, public visitors must not see stale cached prices.

### Decision
1. **Permission Check**:
   - In `ProductAdmin.get_readonly_fields`:
     - If `not request.user.is_superuser`, append `price_egp` to readonly fields.
2. **Cache Purge**:
   - In `ProductAdmin.save_model`:
     - Validate `price_egp > 0` with exact 2 decimal places (`NUMERIC(10, 2)`).
     - Upon successful commit, invalidate Redis catalog cache keys (`catalog:products:*`) in under 50 ms.
