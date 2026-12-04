# Superuser / System Admin Role

A **Superuser** (`is_staff=True`, `is_superuser=True`) holds the highest privilege level in the UniGerman Platform. In addition to all Staff Advisor capabilities, Superusers exclusively control privilege assignment (`is_staff`, `is_superuser`, `is_totp_enabled`, `groups`, `user_permissions`), manage other Superuser accounts, and execute server-level CLI management commands and operational scripts (emergency TOTP resets, catalog seeding, database backups/restores).

## Role Boundaries

- **Identity & Access Controls**:
  - Must have both `is_staff=True` and `is_superuser=True` (enforced by `UserManager.create_superuser` in `backend/authentication/infrastructure/models.py`).
  - **Same Hardened Security as Staff**: Superusers are **not** exempt from mandatory RFC 6238 TOTP 2FA (`StaffOTPAdminSite`), 60-minute inactivity timeout, IP allowlist checks, or dual-counter 5-attempt Redis lockouts.
- **Exclusive Web Admin Permissions (vs. Staff)**:
  - Can edit `is_staff`, `is_superuser`, `is_totp_enabled`, `groups`, and `user_permissions` in `UserDossierAdmin`.
  - Can edit and delete Superuser accounts.
- **Exclusive CLI / Infrastructure Permissions**:
  - Emergency TOTP device reset & lockout clearing (`python manage.py reset_totp_device`).
  - Catalog seeding (`seed_catalog`, `seed_demo_courses`).
  - Database backups, restores, TLS certificate setup, and container orchestration (`scripts/`, `docker/`).
- **Hard Governance Limits (Even for Superusers)**:
  - **Cannot** add, edit, or delete `AuditLogEntry` records in the admin UI (FR-017).
  - **Cannot** manually transition an order to `Paid` or mutate terminal orders (`Cancelled`, `Refunded`, `Failed`) via `OrderAdmin`.

## Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> Bootstrapped: CLI createsuperuser (is_staff=True, is_superuser=True)
    Bootstrapped --> TOTP_Pending: First login at ADMIN_URL_PATH
    TOTP_Pending --> TOTP_Enrolled: Confirms RFC 6238 TOTP at /totp/setup/
    TOTP_Enrolled --> ActiveAdmin: Full web admin + privilege governance (all audited)
    ActiveAdmin --> EmergencyOps: Runs CLI (reset_totp_device, seed_*, backups)
    EmergencyOps --> ActiveAdmin: Returns to normal governance
    ActiveAdmin --> LockedOut: 5 failed login/OTP tries (15-min Redis lockout)
    LockedOut --> ActiveAdmin: Lockout expires or CLI reset_totp_device
    ActiveAdmin --> Deactivated: Another Superuser or CLI revokes access
    Deactivated --> [*]
```

## Documents in This Folder

- [lifecycle.md](./lifecycle.md) — End-to-end Superuser lifecycle stages, governance boundaries, edge cases, and failure paths.
- [operations.md](./operations.md) — Exclusive Superuser web & CLI operations with plain-language overview, Mermaid diagrams, technical traces, and Floorplan Answer Boards.
