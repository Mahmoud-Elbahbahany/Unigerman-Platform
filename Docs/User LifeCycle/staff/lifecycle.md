# Staff Advisor — Full Lifecycle

## Stage 1: Provisioning
- A **Superuser** creates a user account (or promotes an existing one) and sets `is_staff=True` and `is_active=True` in `UserDossierAdmin`.
- The Staff Advisor is given the environment-configured `ADMIN_URL_PATH` (standard paths like `/admin` return `404` via `generic_probe_trap`).

## Stage 2: First Sign-In & Mandatory TOTP Enrollment
1. Staff navigates to `<ADMIN_URL_PATH>/login/` from an allowlisted IP address.
2. Staff enters email and password. `StaffOTPAdminSite.login` authenticates the user and checks for a confirmed `TOTPDevice`.
3. Because no confirmed device exists yet, the server logs `redirect_unconfirmed_totp_setup` and redirects to `<ADMIN_URL_PATH>/totp/setup/` (`admin_views.py`).
4. Any attempt to visit another admin URL while unconfirmed is intercepted by `StaffOTPAdminSite.admin_view` and redirected back to `totp_setup`.
5. Staff scans the QR code (or enters the backup key) in an RFC 6238 authenticator app and submits a valid 6-digit code to confirm enrollment.

## Stage 3: Daily Administrative Operations
Once OTP-verified, every create, update, and delete action performed by Staff is automatically recorded in the immutable `AuditLogEntry` table (`backend/authentication/infrastructure/audit.py`).
1. **Admissions Dossiers**: Inspect student profiles, view their order history (`OrderInline`), and stream/download uploaded verification documents (`DocumentVaultRecordInline`).
2. **Catalog Management**: Add/edit categories and courses, upload cover images into Postgres; `backend/catalog/infrastructure/signals.py` automatically clears Redis catalog caches on save.
3. **Order & Refund Governance**:
   - Receive `staff_notification.html` email alerts when orders are paid.
   - Cancel `Pending_Payment` orders via bulk action or status update.
   - Process **full ledger refunds** on `Paid` orders (mandatory reason ≥ 5 chars, Law 181/2018).
4. **Inquiry Management**: Review and follow up on contact inquiries and institutional partnership leads.

## Stage 4: Session Expiry, Lockout, & Device Recovery
- **Inactivity**: After **60 minutes** of inactivity, `backend/authentication/infrastructure/middleware.py` signs the staff member out.
- **Lockout**: After **5 failed password or OTP attempts**, `StaffTOTPRateLimiter` locks the account and/or IP in Redis for **15 minutes** (`429 Too Many Requests` with `Retry-After` header).
- **Lost Authenticator Device**: Staff cannot reset their own TOTP device; a **Superuser / Operator** must run `python manage.py reset_totp_device` on the server.

## Stage 5: Offboarding / Deactivation
- A Superuser sets `is_active=False` or `is_staff=False` in `UserDossierAdmin`. All historical `AuditLogEntry` records remain permanently intact.

---

## Edge Cases & Failure Paths

| Scenario | System Behavior |
|---|---|
| **Staff tries to visit `/admin` instead of `ADMIN_URL_PATH`** | Returns HTTP `404` (`generic_probe_trap`). |
| **Staff connects from non-allowlisted IP** | Blocked by `backend/authentication/infrastructure/middleware.py`. |
| **Staff tries to edit `is_staff` or `is_superuser` on any user** | Blocked — fields are read-only for non-superusers (`UserDossierAdmin.get_readonly_fields`, CRIT-02). |
| **Staff tries to edit or delete a Superuser account** | `has_change_permission` and `has_delete_permission` return `False`. |
| **Staff tries to change a `Paid` order to `Cancelled`** | Raises `ValidationError`: paid orders must be refunded under Law 181/2018. |
| **Staff tries to manually set an order to `Paid`** | Raises `ValidationError`: `Paid` status can only be committed via Paymob webhook. |
| **Staff submits a refund with reason < 5 characters** | Raises `ValidationError` (`400 Bad Request`). |
| **Staff expects refund to return money via Paymob automatically** | **Operational Note**: `OrderRefundService.process_full_refund` is **platform ledger only** — it does **not** call Paymob's refund API. Finance must refund the card/wallet manually in Paymob. |
