# Superuser / System Admin — Full Lifecycle

## Stage 1: Bootstrap & Initial Creation
- Created on the server via Django's `createsuperuser` command (`backend/authentication/infrastructure/models.py` enforces that both `is_staff=True` and `is_superuser=True` must be set; otherwise raises `ValueError`).
- Configured alongside `settings.ADMIN_URL_PATH` and the staff IP allowlist.

## Stage 2: Mandatory TOTP 2FA Enrollment
- Just like Staff Advisors, a newly created Superuser cannot access the admin dashboard until they sign in at `<ADMIN_URL_PATH>/login/`, get redirected to `<ADMIN_URL_PATH>/totp/setup/`, scan the QR code, and confirm a valid 6-digit RFC 6238 TOTP code.

## Stage 3: Privilege Governance & Team Lifecycle Management
1. **Provisioning Staff**: Promotes users to `is_staff=True` (and optionally assigns `groups` / `user_permissions`) in `UserDossierAdmin`.
2. **Managing Superusers**: Only Superusers can edit or delete other Superuser accounts or change `is_superuser` / `is_totp_enabled` flags (CRIT-02).
3. **Oversight**: Reviews the immutable `AuditLogEntry` trail to audit all staff mutations across dossiers, catalog, orders, and refunds.

## Stage 4: Emergency Recovery & Server CLI Operations
1. **Staff TOTP Reset**: When a staff member or another superuser loses their authenticator device or is locked out, the Superuser/Operator runs `python manage.py reset_totp_device` (`backend/authentication/infrastructure/management/commands/reset_totp_device.py`) to reset their TOTP device and clear Redis lockout counters.
2. **Catalog Seeding**: Runs `seed_catalog` (100 sample products across 11 categories) or `seed_demo_courses` (28 UniGerman demo courses) when initializing or resetting environments.
3. **Infrastructure & Backups**: Executes database backup/restore scripts, TLS certificate setup, and Docker/Nginx/PgBouncer operations under `scripts/` and `docker/`.

## Stage 5: Rotation & Offboarding
- Another Superuser (or CLI) revokes `is_superuser=False`, `is_staff=False`, and `is_active=False`. All historical `AuditLogEntry` records remain permanently preserved.

---

## Edge Cases & Failure Paths

| Scenario | System Behavior |
|---|---|
| **Superuser loses their own 2FA phone** | Cannot bypass `StaffOTPAdminSite` via web UI; requires server CLI access to run `python manage.py reset_totp_device`. |
| **Superuser tries to delete or edit an `AuditLogEntry`** | Blocked by `AuditLogEntryAdmin` (FR-017: immutable audit trail). |
| **Superuser tries to manually mark an order `Paid` in Admin** | Blocked by `OrderAdmin.save_model` (`ValidationError`); `Paid` is strictly webhook-committed. |
| **Superuser tries to edit a `Refunded` or `Cancelled` order** | Blocked — all fields are read-only once in a terminal state. |
| **Creating a superuser with `is_staff=False`** | `UserManager.create_superuser` raises `ValueError("Superuser must have is_staff=True.")`. |
