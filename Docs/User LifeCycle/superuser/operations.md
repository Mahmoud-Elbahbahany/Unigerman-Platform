# Superuser / System Admin — Operations Reference

Superusers inherit all [Staff Advisor Operations](../staff/operations.md) and exclusively perform the governance and CLI operations below.

---

## 1. Provision & Govern Staff / Superuser Privileges

### Plain-Language Summary
A superuser opens a user's record in the admin panel to grant or revoke staff access, superuser status, or permission groups. Every change is automatically recorded in the permanent audit log.

### Floorplan Answer Board
| Card `ref` | Why it is on the board |
|---|---|
| `backend/authentication/infrastructure/admin.py` | Unlocks `is_staff`, `is_superuser`, `is_totp_enabled`, `groups`, and `user_permissions` exclusively for superusers. |
| `backend/authentication/infrastructure/audit.py` | Automatically records the privilege change in `AuditLogEntry`. |
| `postgres` | Persists updated user privileges and the immutable audit log entry. |

**Walkthrough**: `authentication/infrastructure/admin.py` → `audit.py` → `postgres`.

---

## 2. Emergency Staff TOTP Device Reset & Lockout Clear (CLI)

### Plain-Language Summary
When a staff member loses their authenticator app or is locked out, a superuser with server access runs a command-line tool that resets the staff member's two-factor device and clears their lockout counters so they can enroll a new device on next sign-in.

```mermaid
sequenceDiagram
    actor Superuser
    participant CLI as manage.py reset_totp_device
    participant DB as Postgres (User + TOTPDevice)
    participant Redis as StaffTOTPRateLimiter

    Superuser->>CLI: python manage.py reset_totp_device <email>
    CLI->>DB: Remove/reset TOTPDevice & set is_totp_enabled=False
    CLI->>Redis: Clear account/IP lockout counters
    CLI-->>Superuser: Reset complete (user must re-enroll at /totp/setup/)
```

### Floorplan Answer Board
| Card `ref` | Why it is on the board |
|---|---|
| `backend/manage.py` | Entry point for running server management commands. |
| `backend/authentication/infrastructure/management/commands/reset_totp_device.py` | Resets a staff member's TOTP device and clears lockouts. |
| `postgres` | Updates `User` and removes old `TOTPDevice` records. |
| `redis` | Clears any active 15-minute lockout counters. |

**Walkthrough**: `backend/manage.py` → `reset_totp_device.py` → `postgres` + `redis`.

---

## 3. Seed Catalog & Run Operational Maintenance Scripts (CLI)

### Plain-Language Summary
A superuser or system operator populates sample or demo courses using server commands, or runs infrastructure scripts to back up/restore Postgres, renew security certificates, and manage server containers.

### Floorplan Answer Board
| Card `ref` | Why it is on the board |
|---|---|
| `backend/manage.py` | Runs Django management commands (`seed_catalog`, `seed_demo_courses`). |
| `backend/catalog/infrastructure/management/commands/seed_catalog.py` | Loads 100 standardized sample educational products across 11 categories. |
| `backend/catalog/infrastructure/management/commands/seed_demo_courses.py` | Creates or updates the 28 UniGerman demo courses by slug. |
| `ops` | Contains database backup/restore scripts (`scripts/**`), Nginx, and PgBouncer configs. |
| `postgres` | Target database for seeding, backups, and restores. |

**Walkthrough**: `backend/manage.py` / `ops` → `seed_catalog.py` or `seed_demo_courses.py` or `scripts/**` → `postgres`.
