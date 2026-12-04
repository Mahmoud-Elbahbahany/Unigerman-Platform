# Staff Advisor Role

A **Staff Advisor** (`is_staff=True`, `is_superuser=False`) is an internal UniGerman operator who accesses the hardened **Staff Admin Panel** (`StaffOTPAdminSite` at `settings.ADMIN_URL_PATH`). Staff review student admissions dossiers (profile, orders, uploaded vault documents), manage courses and categories, handle contact inquiries, cancel unpaid orders, and record full refunds under Egyptian Consumer Protection Law 181/2018.

## Role Boundaries

- **Identity & Access Controls**:
  - Must be `is_active=True` and `is_staff=True`.
  - **Mandatory RFC 6238 TOTP 2FA**: Cannot access any admin view (except `/totp/setup/` and `/logout/`) until a confirmed `TOTPDevice` exists and the session is OTP-verified.
  - **IP Allowlist & 60-Minute Inactivity Timeout**: Enforced by `backend/authentication/infrastructure/middleware.py`.
  - **Dual-Counter Rate Limit**: 5 failed login/OTP attempts lock the account and/or client IP for **15 minutes** (`429 Too Many Requests`).
- **Permissions**:
  - View student dossiers (`UserDossierAdmin`), including read-only `OrderInline` and `DocumentVaultRecordInline` with inline **Preview** and **Download** streaming actions.
  - Update student account details (non-privilege fields).
  - Manage Catalog categories and courses (automatically invalidating Redis catalog cache).
  - Manage Orders: cancel `Pending_Payment` orders and process **full ledger refunds** for `Paid` orders.
  - Review and manage Contact Inquiries and Partnership Leads.
  - Read-only access to the immutable `AuditLogEntry` trail.
- **Restrictions (CRIT-02 & Governance)**:
  - **Cannot** edit `is_staff`, `is_superuser`, `is_totp_enabled`, `groups`, or `user_permissions` (all read-only for non-superusers).
  - **Cannot** edit or delete Superuser accounts.
  - **Cannot** add, edit, or delete `AuditLogEntry` records.
  - **Cannot** manually set an order's status to `Paid` (webhook-only) or alter terminal orders (`Cancelled`, `Refunded`, `Failed`).

## Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> Provisioned: Superuser sets is_staff=True
    Provisioned --> TOTP_Pending: First login at ADMIN_URL_PATH
    TOTP_Pending --> TOTP_Enrolled: Scans QR & confirms TOTP at /totp/setup/
    TOTP_Enrolled --> ActiveSession: Logs in with email + password + 6-digit OTP
    ActiveSession --> ActiveSession: Dossiers, Catalog, Orders, Refunds, Inquiries (all audited)
    ActiveSession --> SessionExpired: 60 min inactivity (middleware)
    SessionExpired --> ActiveSession: Re-authenticates with OTP
    ActiveSession --> LockedOut: 5 failed login/OTP tries (15-min Redis lockout)
    LockedOut --> ActiveSession: Lockout expires or Superuser runs reset_totp_device
    TOTP_Enrolled --> TOTP_Pending: Superuser runs reset_totp_device (lost device)
    ActiveSession --> Deactivated: Superuser sets is_active=False or is_staff=False
    Deactivated --> [*]
```

## Documents in This Folder

- [lifecycle.md](./lifecycle.md) — End-to-end Staff Advisor lifecycle stages, transitions, edge cases, and failure paths.
- [operations.md](./operations.md) — Every Staff operation with plain-language overview, Mermaid diagrams, technical traces, and Floorplan Answer Boards.
