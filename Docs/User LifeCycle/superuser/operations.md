# Superuser / System Admin — Operations Reference

## 1. Superuser Governance & System Health Dashboard
- **Route**: `GET /<ADMIN_URL_PATH>` (requires `is_superuser=True` + confirmed TOTP)
- **Panels**:
  - **Operational Health Indicators**: PostgreSQL reachability, Redis reachability (<500ms budget), Celery Worker ping, and Order Reconciliation (>24h pending check).
  - **Staff Roster (TOTP & Lockout Status)**: Per-staff Superuser flag, TOTP enrollment, and Redis lockout state.
  - **Recent Immutable Security Audit Events**: Live feed of `AuditLogEntry`.

## 2. Privilege & Account Governance (`UserDossierAdmin`)
- **Route**: `/<ADMIN_URL_PATH>authentication/user/`
- **Exclusive Actions**: Toggle `is_staff`, `is_superuser`, `is_totp_enabled`, assign `groups` and `user_permissions`, and manage other Superuser accounts.

## 3. Immutable Audit & Financial Ledger Inspection
- **Routes**:
  - `/<ADMIN_URL_PATH>authentication/auditlogentry/` (`AuditLogEntry` — View-only, no Add/Change/Delete)
  - `/<ADMIN_URL_PATH>orders/orderrefundrecord/` (`OrderRefundRecord` — View-only)
  - `/<ADMIN_URL_PATH>orders/paymenttransaction/` (`PaymentTransaction` — View-only)
  - `/<ADMIN_URL_PATH>common/applicationerrorlog/` (`ApplicationErrorLog` — View-only PostgreSQL error log)

## 4. Exclusive CLI Management Commands
- `python manage.py reset_totp_device` (`backend/authentication/management/commands/reset_totp_device.py`) — Emergency TOTP reset & lockout clear.
- `python manage.py seed_catalog` (`backend/catalog/management/commands/seed_catalog.py`) — Seeds `catalog_data.json`.
- `python manage.py seed_demo_courses` (`backend/catalog/management/commands/seed_demo_courses.py`) — Seeds `demo_products.json`.
- `python manage.py createsuperuser` — Bootstraps a Superuser account.
