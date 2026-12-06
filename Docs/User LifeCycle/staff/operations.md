# Staff Advisor — Operations Reference

## 1. TOTP Login, Setup & Recovery Codes
- **Routes**: `/<ADMIN_URL_PATH>login/`, `/<ADMIN_URL_PATH>totp/setup/`, `/<ADMIN_URL_PATH>logout/`
- **Backend**: `StaffOTPAdminSite` (`backend/authentication/infrastructure/admin.py`), `StaffTOTPRateLimiter`, `StaffTOTPRecoveryCode` (Argon2-hashed single-use backup codes)
- **Guards**: `StaffIPDefenseMiddleware` (IP allowlist + probe traps), `StaffSessionIdleTimeoutMiddleware` (60m idle timeout)

## 2. Staff Operations & University CRM Dashboard
- **Route**: `GET /<ADMIN_URL_PATH>`
- **Panels**: Pending Admissions (7d), Orders Queue, Unanswered Contact Inquiries (Newest 20), Recent Orders, Institutional University CRM Pipeline
- **Inline CRM Update**: `POST /<ADMIN_URL_PATH>crm/lead/<uuid:lead_id>/update/` (requires `inquiries.change_institutionallead` + CSRF)

## 3. Student Dossier Review & Document Vault Inspection
- **Model Admin**: `UserDossierAdmin` (with read-only `OrderInline` and `DocumentVaultRecordInline`)
- **Fields**: Updates `dossier_reviewed_at` and `dossier_reviewed_by`; privilege fields (`is_staff`, `is_superuser`, `is_totp_enabled`, `groups`, `user_permissions`) are read-only for non-superusers.

## 4. Order Cancellation & Full Refunds (Law 181/2018)
- **Model Admin**: `OrderAdmin` → `OrderRefundService` (`backend/orders/application/refund_service.py`)
- **Refund Modes**:
  - `settlement_type="paymob"`: Initiates live Paymob gateway refund, tracks `status` (`Pending` → `Confirmed` / `Failed`), `gateway_refund_id`, `pending_since`, `failure_reason`.
  - `settlement_type="ledger"`: Records a full ledger-only refund.
- **Celery Beat**: `orders.expire_stale_refund_attempts` runs every 1 minute to expire stale `Pending` refund attempts.

## 5. Catalog, Inquiries & Immutable Audit Review
- **Catalog**: `CategoryAdmin`, `ProductAdmin` (invalidates Redis catalog cache on save; non-superusers have restricted pricing/privileged fields).
- **Inquiries**: `InquiryAdmin`, `InstitutionalLeadAdmin`.
- **Immutable Records (Read-Only)**: `AuditLogEntry`, `OrderRefundRecord`, `PaymentTransaction`.
