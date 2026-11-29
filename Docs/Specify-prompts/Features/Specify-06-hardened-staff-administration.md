# Feature Specification Prompt: Hardened Staff Administration & Security Subsystem with TOTP 2FA

> **Prompt File:** `Docs/Specify-prompts/Specify-06-hardened-staff-administration.md`  
> **Execution Order:** Step 06 of 10  
> **Suggested Branch Name:** `006-staff-admin-2fa`  
> **Target Feature Directory:** `specs/006-staff-admin-2fa`  
> **Prerequisites:** Step 05 (`specs/005-auth-document-vault`)  
> **Primary Components:** `CMP-005` (Authentication, Security & Staff Admin Subsystem), `CMP-008` (Nginx & Docker Runtime)  
> **Primary Requirements & References:** `BR-005`, `FR-014`, `TM-005`, ADR-002, Constitution Principles II, III, IV, VII

---

## Speckit execution contract

Pass this entire file as the only argument to one `/speckit-specify` invocation. Do not invoke `/speckit-specify` again from inside this file.

- `SPECIFY_FEATURE_DIRECTORY` is the **Target Feature Directory** in the header above. Create `spec.md` only there.
- `GIT_BRANCH_NAME` is the **Suggested Branch Name** in the header above.
- Fill `.specify/templates/spec-template.md` in order: user stories (priority, why, independent test, Given/When/Then), edge cases, functional requirements, key entities, success criteria, assumptions.
- Keep the constitution and the analysis bindings in this file. They are decided requirements, not optional implementation notes.
- Emit `[NEEDS CLARIFICATION: ...]` only for the items listed under **Open clarifications** below. If that list says none, emit zero markers and do not stop to ask.

### Open clarifications

- None. Do not add clarification markers.

---

## Feature Description & Context ($ARGUMENTS)

### 1. Business Context & Strategic Purpose
UniGerman staff advisors, intake coordinators, and admissions managers handle confidential student academic records, Egyptian consumer contracts, and payment transactions. Exposing staff administrative capabilities inside the public React SPA increases the vulnerability footprint to credential brute-forcing, XSS token harvesting, and URL enumeration attacks. To achieve maximum security, all staff and administrative workflows must be isolated strictly to the hardened Django admin. The admin portal must be unlinked from the public frontend, served on a non-default URL path, restricted at the Nginx reverse proxy by IP allowlist, and guarded by mandatory **TOTP two-factor authentication (2FA)**.

### 2. Detailed Scope
- **In Scope:**
  - Nginx Reverse Proxy Boundary:
    - Route isolation: Django admin mounted at a configurable, unlinked URL path (e.g. `/staff-admin/` or specified via environment variable `DJANGO_ADMIN_URL`).
    - IP/CIDR egress allowlist enforcing access only from authorized corporate offices or VPN endpoints; external unauthorized IPs receive immediate HTTP 403 or 404.
  - Mandatory TOTP Two-Factor Authentication (2FA):
    - Implementation of RFC 6238 TOTP using `django-otp` and `django-two-factor-auth`.
    - Enforced policy: Any user account with `is_staff=True` or `is_superuser=True` MUST have a verified TOTP device registered before accessing the administrative interface.
    - Setup flow: Staff scan a secure QR code using an authenticator app (Google Authenticator, Authy) and verify a 6-digit code.
  - Strict Public Frontend Isolation:
    - Zero staff management UI, editing controls, or administrative route bundles included in the React 19 SPA build (satisfying ADR-002 and Constitution Principle II).
  - Administrative Audit Trail & Controls:
    - Audit log recording the authenticated staff user ID, IP address, timestamp, and action description on every create, update, or delete operation on `User`, `Product`, `Order`, and `StudentDocument` models.
    - Staff view for reviewing student application dossiers and downloading binary documents (`bytea`) safely.
    - Order status management: Staff controls to transition orders (`Pending_Payment`, `Paid`, `Cancelled`, `Refunded`).
    - Administrative refund processing: Staff can execute service refunds in accordance with Law 181/2018; refunds are strictly prohibited from being triggered via the public client SPA.
- **Analysis binding:** `SRS.md` permissions matrix. Staff and SuperAdmin use Django admin plus TOTP only. SuperAdmin updates EGP prices (the `RSK-004` action). Staff reviews dossiers, order status, and inquiries. Neither role appears in the public SPA menu.
- **Out of Scope:**
  - End-user student checkout (handled in Step 07).
  - Automatic Paymob payment gateway integration (handled in Step 08).

---

## User Scenarios & Acceptance Criteria

### User Story 1 — IP-Allowlisted Admin Route Protection (Priority: P1)
As the lead security officer, I want the administrative portal accessible only from allowlisted corporate IP addresses and VPNs, so that arbitrary internet scanners cannot probe the admin login page.

**Independent Test:**
Attempt an HTTP request to the admin path from a non-allowlisted IP address. Verify Nginx returns HTTP 403 Forbidden. Connect via an allowlisted IP or VPN and verify the login page loads properly.

**Acceptance Scenarios:**
1. **Given** an external request from an IP not in the allowlist, **When** `/staff-admin/` is requested, **Then** Nginx rejects the request with HTTP 403 Forbidden without proxying to Django.
2. **Given** an authorized IP address, **When** `/staff-admin/` is requested, **Then** the hardened administrative login view is presented over HTTPS.

---

### User Story 2 — Mandatory TOTP 2FA Enforcement for Staff (Priority: P1)
As an administrative counselor, I want my staff account protected by a two-factor authentication app so that compromised passwords cannot grant unauthorized access to student records.

**Independent Test:**
Log in to the admin interface using valid staff username and password without entering a TOTP code. Verify access is denied. Enter the valid 6-digit TOTP code generated by an authenticator app and verify successful entry.

**Acceptance Scenarios:**
1. **Given** a staff user with an active TOTP device, **When** they submit valid primary credentials, **Then** they are prompted for a 6-digit TOTP token.
2. **Given** a valid 6-digit TOTP token, **When** submitted within the current 30-second window, **Then** an administrative session is granted.
3. **Given** an incorrect or expired TOTP token, **When** submitted, **Then** access is denied and the failed authentication attempt is logged.

---

### User Story 3 — Student Application Dossier & Document Inspection (Priority: P2)
As an admissions advisor, I want to inspect a student's booked services and download their uploaded passport and certificates directly in Django Admin, so that I can prepare their university application package.

**Independent Test:**
Log in to Django Admin as an advisor. Navigate to a student's profile. Verify all booked orders, status flags, and uploaded `StudentDocument` records are displayed. Click to download a PDF document and verify the raw bytes are streamed correctly from PostgreSQL `bytea`.

**Acceptance Scenarios:**
1. **Given** an authenticated staff member in Django Admin, **When** viewing a student, **Then** all linked orders, line items, and uploaded documents are displayed with audit timestamps.
2. **Given** an uploaded document stored as `bytea`, **When** the advisor clicks "Download", **Then** the file is streamed with the appropriate `Content-Type` header (e.g. `application/pdf`) and original filename.

---

### User Story 4 — Administrative Audit Logging (Priority: P3)
As a compliance officer, I want all staff modifications to orders and student records logged with author and timestamp, so that all administrative actions are fully traceable.

**Independent Test:**
Have an advisor change an order status from `Pending_Payment` to `Cancelled`. Check the administrative log history. Verify that a log entry exists recording the advisor's username, the exact field changed, and the timestamp in `Africa/Cairo`.

**Acceptance Scenarios:**
1. **Given** any create, update, or delete action executed by staff in Django Admin, **When** saved, **Then** an immutable audit record is created capturing `user`, `action_time`, `content_type`, `object_id`, and `change_message`.
2. **Given** an order refund executed by staff, **When** committed, **Then** the refund action, reason, and refunded amount are recorded in the audit trail.

---

## Requirements & Business Rules

### Functional & Technical Requirements
- **FR-014:** Staff administrative editing provided exclusively via Django admin, accessible only on an unlinked, allowlisted URL path or IP, with mandatory TOTP 2FA on all staff accounts.
- **BR-005:** Staff Administration isolation and security governance.
- **CMP-005:** Authentication, Security & Staff Admin Subsystem.
- **TM-005:** Staff Django Admin brute-force and disclosure mitigation.
- **RSK-004 (price edits only):** Staff can change a product's EGP price. The quarterly depreciation review itself is specified on Specify-02; saving a price still purges the catalog cache.
- **NFR-005:** pytest covers the allowlisted admin path, TOTP enrollment, and audit-log writes. Browser checks use Playwright against the Django admin, not the public SPA. Both run in the Specify-01 CI gate.

### Constitutional Constraints (Constitution v1.6.0)
- **Principle II:** No staff UI may be exposed inside the public React SPA in v1.
- **Principle III:** Staff administration exclusively through Django Admin on an unlinked, non-default path reachable only from allowlisted staff egress, protected by TOTP 2FA. Audit logging of who acted and when on students and orders.
- **Principle IV:** Refunds must be performed by staff in Django Admin; the public SPA must not offer a refund action.

---

## Edge Cases & Error Handling
1. **Staff Lockout:** Provide a secure CLI command (`python manage.py reset_totp_device <username>`) executable only by root container administrators on the production host to recover locked-out staff accounts.
2. **Brute-Force Protection:** Staff admin login views enforce strict IP and account throttling, locking accounts after 5 failed 2FA verification attempts.
3. **Session Timeout:** Staff admin sessions enforce inactivity timeout (e.g., 60 minutes) to prevent unauthorized access from unattended workstations.

---

## Success Criteria & Measurable Outcomes
- **SC-001:** 100% of staff accounts enforce TOTP 2FA before granting access to Django Admin.
- **SC-002:** External requests to `/staff-admin/` from non-allowlisted IPs are blocked with 0% false allowance.
- **SC-003:** The compiled React SPA production bundle contains 0 bytes of staff administrative code or secret paths.
- **SC-004:** Every staff update to orders or student profiles creates a verified audit log record.
