# Staff Advisor — Full Lifecycle

## Stage 1: Provisioning & Mandatory TOTP 2FA Enrollment
1. A Superuser sets `is_staff=True` on an account in `UserDossierAdmin` and assigns the appropriate Django model permissions/groups (e.g., `inquiries.change_institutionallead`, `orders`, `catalog`, `authentication`).
2. Staff Advisor navigates to `/<ADMIN_URL_PATH>login/` from an IP inside `STAFF_IP_ALLOWLIST`.
3. On first login without a confirmed `TOTPDevice`, `StaffOTPAdminSite` redirects to `/<ADMIN_URL_PATH>totp/setup/`.
4. Staff scans the QR code in an RFC 6238 authenticator app, confirms a 6-digit OTP, and receives single-use Argon2-hashed backup recovery codes (`StaffTOTPRecoveryCode`).

## Stage 2: Daily Operations Dashboard & University CRM
1. After OTP-verified login, Staff lands on `/<ADMIN_URL_PATH>` displaying the **Staff Advisor Operations & University CRM Dashboard**:
   - **Pending Admissions (7d)**: Recent sign-ups & document uploads (`Open Dossiers`).
   - **Orders Queue**: `Pending`, `Paid`, and `Refunded` counts + Recent Orders list (`Open Orders`).
   - **Unanswered Contact Inquiries**: Count + Newest 20 inquiries (`Open Inquiries`).
   - **Institutional University CRM Pipeline**: Counts across `New`, `Contacted`, `Feasibility`, `MoU Signed`, and `Closed`, with inline status/advisor-notes updates (`POST /<ADMIN_URL_PATH>crm/lead/<uuid:lead_id>/update/`).
2. The **Superuser Governance & System Health Dashboard** is hidden from non-superusers.

## Stage 3: Dossier Review, Catalog, Orders & Paymob Refunds
1. **Student Dossiers (`UserDossierAdmin`)**: Staff inspects student profile, read-only `OrderInline`, and `DocumentVaultRecordInline` (with inline Preview/Download streaming), and marks `dossier_reviewed_at` / `dossier_reviewed_by`.
2. **Orders & Refunds (`OrderAdmin` / `OrderRefundService`)**:
   - Cancel `Pending_Payment` orders.
   - Process full refunds on `Paid` orders (Law 181/2018, mandatory reason >= 5 chars) via **Paymob Gateway** (`settlement_type="paymob"`) or **Ledger-Only** (`settlement_type="ledger"`). Stale pending refund attempts are expired automatically by Celery Beat (`orders.expire_stale_refund_attempts`, every 1 minute).
3. **Audit Logging**: Every create, update, delete, or refund action is automatically recorded in immutable `AuditLogEntry`.

## Stage 4: Session Timeout, Lockout & Recovery
1. **60-Minute Idle Timeout**: `StaffSessionIdleTimeoutMiddleware` expires inactive staff sessions (300s write-throttling).
2. **Dual-Counter Lockout**: 5 failed login/OTP attempts trigger a 15-minute Redis lockout (`HTTP 429` + `Retry-After`).
3. **Device Loss**: Staff can authenticate with a single-use `StaffTOTPRecoveryCode` or request a Superuser to run `python manage.py reset_totp_device`.

## Stage 5: Deactivation
- Superuser revokes access by setting `is_active=False` or `is_staff=False`. All historical `AuditLogEntry` records remain intact.
