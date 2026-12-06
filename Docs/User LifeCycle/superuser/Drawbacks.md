# Superuser / System Admin — Drawbacks

Observed in post-remediation live browser testing on `http://127.0.0.1:8000/unigerman-secure-admin-portal/` on 6 December 2026 (using `test.superuser@unigerman.test`).

**Verified Working**:
- TOTP login succeeds and renders both the **Staff Advisor Operations & University CRM Dashboard** and the **Superuser Governance & System Health Dashboard**.
- **Staff Roster** accurately displays `test.staff@unigerman.test` and `test.superuser@unigerman.test` with TOTP and lockout statuses.
- **Recent Immutable Security Audit Events** records login/update events automatically.
- All 5 registered admin subsystems render with expected permissions, `Inquiry` now pluralizes properly as `Inquiries`, `RequestCorrelationMiddleware` is registered, and `AuditLogEntry` (`/authentication/auditlogentry/`) is strictly view-only (immutable).
- Nginx `nginx.conf.template` + `entrypoint.sh` now dynamically substitute `${ADMIN_URL_PATH}` from `.env`.

## 1. No Seeded Superuser Account in Local Database
The local database ships with no `is_superuser=True` account; initial access requires running `createsuperuser` (or shell provisioning) before TOTP enrollment.
