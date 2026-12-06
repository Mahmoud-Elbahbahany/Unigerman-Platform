# UniGerman Platform — User Lifecycle & Operations Documentation

This directory documents the complete, end-to-end **lifecycle**, **operations**, and **verified drawbacks** for every human user role in the **UniGerman Platform**, verified against the implemented frontend (`frontend/`), backend (`backend/`), and live browser tests on 6 December 2026.

## User Roles Index

| Role | System Representation | Entry Point | Documentation |
|---|---|---|---|
| **Guest / Visitor** | Unauthenticated (`AnonymousUser`) | Public Bilingual Catalog & Auth (`/en/courses`, `/ar/courses`, `/en/login`) | [README](./guest/README.md) · [Lifecycle](./guest/lifecycle.md) · [Operations](./guest/operations.md) · [Drawbacks](./guest/Drawbacks.md) · [Verification Checklist](./guest/verification-checklist.md) |
| **Student** | Authenticated (`is_staff=False`, `is_superuser=False`) | Student Tracking Dashboard (`/:lang/dashboard`) & Profile (`/:lang/profile`) | [README](./student/README.md) · [Lifecycle](./student/lifecycle.md) · [Operations](./student/operations.md) · [Drawbacks](./student/Drawbacks.md) · [Verification Checklist](./student/verification-checklist.md) |
| **Staff Advisor** | `is_staff=True`, `is_superuser=False` + Confirmed TOTP | Custom `ADMIN_URL_PATH` (`StaffOTPAdminSite`) | [README](./staff/README.md) · [Lifecycle](./staff/lifecycle.md) · [Operations](./staff/operations.md) · [Drawbacks](./staff/Drawbacks.md) · [Verification Checklist](./staff/verification-checklist.md) |
| **Superuser / Admin** | `is_staff=True`, `is_superuser=True` + Confirmed TOTP | Custom `ADMIN_URL_PATH` (Governance Dashboard) + Server CLI (`manage.py`) | [README](./superuser/README.md) · [Lifecycle](./superuser/lifecycle.md) · [Operations](./superuser/operations.md) · [Drawbacks](./superuser/Drawbacks.md) · [Verification Checklist](./superuser/verification-checklist.md) |

---

## Role Capability Matrix

| Capability | Guest | Student (Unverified) | Student (Verified) | Staff Advisor | Superuser |
|---|:---:|:---:|:---:|:---:|:---:|
| Browse catalog, courses, legal pages (EN/AR) | Yes | Yes | Yes | Yes | Yes |
| Add items to local cart (`localStorage`) | Yes | Yes | Yes | Yes | Yes |
| Access Services, About, Contact, Partnerships pages | **No** (redirects to `/login`) | Yes | Yes | Yes | Yes |
| Submit contact inquiries & partnership leads | **No** (`401`) | Yes (3/10m IP) | Yes (3/10m IP) | Yes | Yes |
| Place orders (Paymob) & view/cancel/retry own orders | **No** (`401`) | Yes | Yes | Yes | Yes |
| View Student Tracking Dashboard (`/:lang/dashboard`) | **No** (redirects to `/login`) | Yes | Yes | Yes | Yes |
| Manage profile, password, email, delete account | No | Yes | Yes | Yes | Yes |
| List, preview, download, delete own vault documents | No | Yes | Yes | View/Stream all | View/Stream all |
| Upload new documents to Document Vault (`POST /documents/`) | No | **No** (`403 email_not_verified`) | Yes (<= 5 MB) | Manage (per perms) | Yes |
| Access Staff Admin Panel & Operations Dashboard (TOTP 2FA) | No | No | No | Yes | Yes |
| Update Institutional University CRM leads inline | No | No | No | Yes (`change_institutionallead`) | Yes |
| Inspect student dossiers, orders, inquiries | No | No | No | Yes (per perms) | Yes |
| Manage catalog categories & courses | No | No | No | Yes (non-price/per perms) | Yes (full pricing) |
| Cancel unpaid orders & process refunds (`paymob` / `ledger`, Law 181/2018) | No | No | No | Yes | Yes |
| View immutable `AuditLogEntry`, `OrderRefundRecord`, `PaymentTransaction` | No | No | No | Read-only | Read-only |
| Access Superuser Governance & System Health Dashboard | No | No | No | **No** | Yes |
| Edit `is_staff`, `is_superuser`, `is_totp_enabled`, groups | No | No | No | **No (Read-only)** | Yes |
| Edit or delete Superuser accounts | No | No | No | **No** | Yes |
| Run CLI ops (`reset_totp_device`, `seed_catalog`, `seed_demo_courses`, backups) | No | No | No | No | Yes (Host/CLI) |

---

## Cross-Role System Overview

```mermaid
flowchart LR
    Guest["Guest / Visitor"] -->|"Browses catalog & registers"| Student["Student"]
    Student -->|"Submits contact / partnership lead"| Staff["Staff Advisor"]
    Student -->|"Tracks milestones, uploads docs & places orders"| Paymob["Paymob Gateway"]
    Paymob -->|"HMAC-SHA512 webhook"| Server["Main Server (Django)"]
    Server -->|"Queues receipt & staff alert"| Workers["Celery Workers (Redis)"]
    Workers -->|"Notifies intake advisors"| Staff
    Staff -->|"Reviews dossier, updates CRM, fulfills or refunds"| Server
    Server -->|"Gateway refund API (or ledger)"| Paymob
    Superuser["Superuser / Admin"] -->|"Governance dashboard, provisions staff, resets TOTP, runs CLI"| Staff
```

---

## Key Security & Compliance Controls

1. **Strict Guest Browse-Only Boundary (`GuestBoundaryGuard` + `IsAuthenticated`)**: Unauthenticated visitors can only browse catalog/courses, legal pages, and auth routes. All transactional, dashboard, inquiry, and editorial pages redirect to `/:lang/login?returnTo=...` on the frontend and enforce `IsAuthenticated` on the backend.
2. **Strict Admin Isolation (`frontend/tests/unit/admin_isolation.test.ts`)**: The React SPA contains zero Staff or Superuser routes or UI; all staff operations live exclusively in the hardened Django `StaffOTPAdminSite`.
3. **Hidden Admin URL + Probe Traps (`backend/config/urls.py` & `StaffIPDefenseMiddleware`)**: The staff admin panel is mounted at `settings.ADMIN_URL_PATH` (default `secure-admin-portal/`, `.env` sets `unigerman-secure-admin-portal/`). Requests to `/admin`, `/administrator`, `/wp-admin`, and `/backend-admin` immediately return HTTP `404`.
4. **Mandatory Staff TOTP 2FA + Argon2 Backup Recovery Codes (`StaffOTPAdminSite`, `StaffTOTPRecoveryCode`)**: All staff and superusers must enroll an RFC 6238 authenticator app at `/totp/setup/` before accessing any admin screen, with single-use Argon2-hashed recovery codes for lockout recovery.
5. **Dual-Counter Rate Limiting (`StaffTOTPRateLimiter`, `LoginRateLimiter`, `rate_limit.py`)**: 5 failed login or TOTP attempts trigger a 15-minute lockout (`429 Too Many Requests` with `Retry-After`) tracked in Redis; contact and partnership submissions are capped at 3 per 10 minutes per IP.
6. **Staff Session Timeout & IP Allowlist (`backend/authentication/infrastructure/middleware.py`)**: Staff sessions expire after 60 minutes of inactivity, and requests to `ADMIN_URL_PATH` are restricted to `STAFF_IP_ALLOWLIST`.
7. **Immutable Audit Trail (`AuditLogEntryAdmin`)**: Every staff create, update, delete, or refund action is automatically logged. Nobody—not even a Superuser—can add, edit, or delete `AuditLogEntry`, `OrderRefundRecord`, or `PaymentTransaction` records.
8. **Egyptian Consumer Protection Law 181/2018 (`OrderRefundService`)**: Paid orders cannot be cancelled; they must be refunded in full with a mandatory reason (minimum 5 characters), supporting both live Paymob gateway refunds (`settlement_type="paymob"`) and ledger-only refunds (`settlement_type="ledger"`).

---

## Discovered Operational Notes & Architectural Gaps

- **Unrouted `HomePage.tsx` (`frontend/src/pages/HomePage.tsx`)**: `/:lang` index redirects directly to `/:lang/courses`, making `HomePage.tsx` unreachable.
- **Inactive DRF Global Throttle Classes**: `REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]` defines `anon` and `checkout_anon`, but `DEFAULT_THROTTLE_CLASSES` is unset and `CheckoutView` now requires `IsAuthenticated`.
- **Resolved on 6 December 2026**: `RequestCorrelationMiddleware` registered in `settings.py`; `studentDashboard.ts` and `LoginPage.tsx` routed through `apiClient` (no double `/api/v1`); Nginx `nginx.conf.template` + `snippets/security-headers.conf` wired to `${ADMIN_URL_PATH}` and `/static/`.
