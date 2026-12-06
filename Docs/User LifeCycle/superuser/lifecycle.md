# Superuser / System Admin — Full Lifecycle

## Stage 1: Bootstrap & Mandatory TOTP Enrollment
1. Initial Superuser is created on the host via `python manage.py createsuperuser` (`is_staff=True`, `is_superuser=True`, Argon2id 12+ char password).
2. On first login at `/<ADMIN_URL_PATH>login/` from an allowlisted IP, `StaffOTPAdminSite` enforces mandatory TOTP enrollment at `/<ADMIN_URL_PATH>totp/setup/` and issues single-use Argon2 backup recovery codes (`StaffTOTPRecoveryCode`).

## Stage 2: Superuser Governance & System Health Monitoring
1. Upon OTP-verified login, the Superuser sees both the **Staff Advisor Operations & University CRM Dashboard** and the exclusive **Superuser Governance & System Health Dashboard**:
   - **Operational Health Indicators**: Live status checks for PostgreSQL, Redis, Celery Worker, and Order Reconciliation (`Pending_Payment` orders older than 24h).
   - **Staff Roster**: Lists all staff/superusers with Superuser flag, TOTP 2FA status (`Enrolled`/`Pending`), and Lockout status (`Active`/`Locked`).
   - **Recent Immutable Security Audit Events**: Latest `AuditLogEntry` records.

## Stage 3: Privilege Governance & Full Model Administration
1. Superuser provisions Staff Advisors (`is_staff=True`), assigns Django model permissions/groups, manages other Superuser accounts, and has full catalog pricing privileges.
2. Every admin create, update, delete, or refund action—including Superuser actions—is written to immutable `AuditLogEntry`.
3. `AuditLogEntry`, `OrderRefundRecord`, and `PaymentTransaction` are strictly view-only (no Add, Change, or Delete controls).

## Stage 4: Server CLI & Emergency Operations
1. **Lost Staff TOTP Device**: `python manage.py reset_totp_device` removes the confirmed device and clears Redis lockouts so the operator can re-enroll.
2. **Catalog Seeding**: `python manage.py seed_catalog` (from `catalog_data.json`) and `python manage.py seed_demo_courses` (from `demo_products.json`).
3. **Production Startup Guards (`config/secret_guard.py`)**: Enforces non-default `SECRET_KEY` and `https://` `BACKEND_URL` when `DEBUG=False`.
