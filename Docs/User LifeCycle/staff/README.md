# Staff Advisor Role

A **Staff Advisor** (`is_staff=True`, `is_superuser=False`) is an internal UniGerman operator who accesses the hardened **Staff Admin Panel** (`StaffOTPAdminSite` at `settings.ADMIN_URL_PATH`). Staff operate the **Staff Advisor Operations & University CRM Dashboard**, review student admissions dossiers, manage catalog items (per Django model permissions), handle contact inquiries and institutional leads, cancel unpaid orders, and process full refunds (Paymob gateway or ledger) under Egyptian Consumer Protection Law 181/2018.

## Role Boundaries

- **Identity & Access Controls**:
  - Must be `is_active=True` and `is_staff=True`.
  - **Mandatory RFC 6238 TOTP 2FA + Argon2 Backup Recovery Codes**: Cannot access any admin screen (except `/totp/setup/` and `/logout/`) until a confirmed `TOTPDevice` exists and the session is OTP-verified. Single-use Argon2-hashed backup codes (`StaffTOTPRecoveryCode`) provide self-service recovery if the authenticator device is lost.
  - **IP Allowlist & 60-Minute Inactivity Timeout**: Enforced by `StaffIPDefenseMiddleware` and `StaffSessionIdleTimeoutMiddleware` (`backend/authentication/infrastructure/middleware.py`).
  - **Dual-Counter Rate Limit**: `StaffTOTPRateLimiter` locks the account and/or client IP for **15 minutes** (`429 Too Many Requests` + `Retry-After`) after 5 failed login/OTP attempts.
- **Permissions**:
  - View the **Staff Advisor Operations & University CRM Dashboard** on the admin index: Pending Admissions (7d), Orders Queue, Unanswered Contact Inquiries (Newest 20), Recent Orders, and Institutional University CRM Pipeline (`New` → `Contacted` → `Feasibility` → `MoU Signed` → `Closed`).
  - Inline CRM lead updates via `POST /<ADMIN_URL_PATH>crm/lead/<uuid:lead_id>/update/` (requires `inquiries.change_institutionallead`).
  - Model-level CRUD (gated by explicit Django permissions/groups): Student dossiers (`UserDossierAdmin`), `Category`/`Product` (with price/privileged field restrictions for non-superusers), `Order` (cancel unpaid & process `paymob` or `ledger` full refunds), `Inquiry`, `InstitutionalLead`, `DocumentVaultRecord`, `ApplicationErrorLog`.
  - Read-only access to immutable `AuditLogEntry`, `OrderRefundRecord`, and `PaymentTransaction`.
- **Restrictions (CRIT-02 & Governance)**:
  - **Cannot** view the **Superuser Governance & System Health Dashboard** (staff roster, TOTP/lockout status, infrastructure health, recent audit events).
  - **Cannot** edit `is_staff`, `is_superuser`, `is_totp_enabled`, `groups`, or `user_permissions` (all read-only for non-superusers).
  - **Cannot** edit or delete Superuser accounts.
  - **Cannot** add, edit, or delete `AuditLogEntry`, `OrderRefundRecord`, or `PaymentTransaction` records.
  - **Cannot** manually set an order's status to `Paid` (webhook-only) or alter terminal orders (`Cancelled`, `Refunded`, `Failed`).

## Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> Provisioned: Superuser sets is_staff=True & assigns model permissions/groups
    Provisioned --> TOTP_Pending: First login at ADMIN_URL_PATH
    TOTP_Pending --> TOTP_Enrolled: Scans QR, confirms TOTP & saves Argon2 backup codes at /totp/setup/
    TOTP_Enrolled --> ActiveSession: Logs in with email + password + 6-digit OTP (or backup code)
    ActiveSession --> ActiveSession: Operations Dashboard, CRM, Dossiers, Orders, Refunds (all audited)
    ActiveSession --> SessionExpired: 60 min inactivity (StaffSessionIdleTimeoutMiddleware)
    SessionExpired --> ActiveSession: Re-authenticates with OTP
    ActiveSession --> LockedOut: 5 failed login/OTP tries (15-min Redis lockout)
    LockedOut --> ActiveSession: Lockout expires or Superuser runs reset_totp_device
    TOTP_Enrolled --> TOTP_Pending: Superuser runs reset_totp_device (lost device & no backup codes)
    ActiveSession --> Deactivated: Superuser sets is_active=False or is_staff=False
    Deactivated --> [*]
```

## Documents in This Folder

- [lifecycle.md](./lifecycle.md) — End-to-end Staff Advisor lifecycle stages, transitions, edge cases, and failure paths.
- [operations.md](./operations.md) — Every Staff operation with plain-language overview, technical traces, and endpoints.
- [Drawbacks.md](./Drawbacks.md) — Verified browser and code-level drawbacks for the Staff Advisor role.
