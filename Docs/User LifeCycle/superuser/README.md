# Superuser / System Admin Role

A **Superuser** (`is_staff=True`, `is_superuser=True`) holds the highest privilege level in the UniGerman Platform. In addition to all Staff Advisor capabilities, Superusers access the **Superuser Governance & System Health Dashboard**, exclusively control privilege assignment (`is_staff`, `is_superuser`, `is_totp_enabled`, `groups`, `user_permissions`), manage catalog pricing and other Superuser accounts, and execute server-level CLI management commands (`reset_totp_device`, `seed_catalog`, `seed_demo_courses`, backups).

## Role Boundaries

- **Identity & Access Controls**:
  - Must have both `is_staff=True` and `is_superuser=True` (enforced by `UserManager.create_superuser`).
  - **Same Hardened Security as Staff**: Superusers are **not** exempt from mandatory RFC 6238 TOTP 2FA (`StaffOTPAdminSite`), Argon2 backup recovery codes, 60-minute inactivity timeout, IP allowlist checks, or dual-counter 5-attempt Redis lockouts.
- **Exclusive Web Admin Capabilities (vs. Staff)**:
  - **Superuser Governance & System Health Dashboard** on `/<ADMIN_URL_PATH>`:
    - Operational Health Indicators (PostgreSQL, Redis, Celery Worker, Order Reconciliation).
    - Staff Roster showing Superuser flag, TOTP 2FA enrollment status, and Lockout status.
    - Recent Immutable Security Audit Events feed + direct links to `UserDossierAdmin` and `AuditLogEntry`.
  - Full access to all 5 registered admin subsystems:
    - *Authentication & Security*: `Audit Log Entries` (View), `Users` (Add, Change)
    - *Catalog*: `Categories` (Add, Change), `Products` (Add, Change — including full pricing privileges)
    - *Common*: `Application error logs` (View), `Document vault records` (Add, Change)
    - *Inquiries*: `Inquirys` (Change), `Institutional leads` (Add, Change)
    - *Orders & Payments*: `Order Refund Records` (View), `Orders` (Add, Change), `Payment Transactions` (View)
  - Can edit `is_staff`, `is_superuser`, `is_totp_enabled`, `groups`, and `user_permissions`, and edit/delete Superuser accounts.
- **Exclusive CLI / Infrastructure Permissions**:
  - `python manage.py reset_totp_device` (emergency TOTP reset & lockout clearing)
  - `python manage.py seed_catalog` & `python manage.py seed_demo_courses`
  - Database backups, restores, TLS certificate setup, and container orchestration (`scripts/`, `docker/`).
- **Hard Governance Limits (Even for Superusers)**:
  - **Cannot** add, edit, or delete `AuditLogEntry`, `OrderRefundRecord`, or `PaymentTransaction` records in the admin UI.
  - **Cannot** manually transition an order to `Paid` or mutate terminal orders (`Cancelled`, `Refunded`, `Failed`).

## Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> Bootstrapped: CLI createsuperuser (is_staff=True, is_superuser=True)
    Bootstrapped --> TOTP_Pending: First login at ADMIN_URL_PATH
    TOTP_Pending --> TOTP_Enrolled: Confirms RFC 6238 TOTP & saves Argon2 backup codes at /totp/setup/
    TOTP_Enrolled --> ActiveAdmin: Operations + Superuser Governance Dashboard & full privilege control (all audited)
    ActiveAdmin --> EmergencyOps: Runs CLI (reset_totp_device, seed_catalog, seed_demo_courses, backups)
    EmergencyOps --> ActiveAdmin: Returns to normal governance
    ActiveAdmin --> LockedOut: 5 failed login/OTP tries (15-min Redis lockout)
    LockedOut --> ActiveAdmin: Lockout expires or CLI reset_totp_device
    ActiveAdmin --> Deactivated: Another Superuser or CLI revokes access
    Deactivated --> [*]
```

## Documents in This Folder

- [lifecycle.md](./lifecycle.md) — End-to-end Superuser lifecycle stages, governance boundaries, edge cases, and failure paths.
- [operations.md](./operations.md) — Exclusive Superuser web & CLI operations.
- [Drawbacks.md](./Drawbacks.md) — Verified browser and code-level drawbacks for the Superuser role.
