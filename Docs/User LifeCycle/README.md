# UniGerman Platform — User Lifecycle & Operations Documentation

This directory documents the complete, end-to-end **lifecycle** and **operations** for every human user role in the **UniGerman Platform**, grounded in the repository's Floorplan map (`floorplan/architecture.json`, `floorplan/descriptions/*.json`) and verified against the actual frontend and backend code.

## User Roles Index

| Role | System Representation | Entry Point | Documentation |
|---|---|---|---|
| **Guest / Visitor** | Unauthenticated (`AnonymousUser`) | Public Bilingual Website (`/en/*`, `/ar/*`) | [guest/README.md](./guest/README.md) · [Lifecycle](./guest/lifecycle.md) · [Operations](./guest/operations.md) |
| **Student** | Authenticated (`is_staff=False`, `is_superuser=False`) | Public Website + Account/Profile Portal | [student/README.md](./student/README.md) · [Lifecycle](./student/lifecycle.md) · [Operations](./student/operations.md) |
| **Staff Advisor** | `is_staff=True`, `is_superuser=False` + Confirmed TOTP | Custom `ADMIN_URL_PATH` (`StaffOTPAdminSite`) | [staff/README.md](./staff/README.md) · [Lifecycle](./staff/lifecycle.md) · [Operations](./staff/operations.md) |
| **Superuser / Admin** | `is_staff=True`, `is_superuser=True` + Confirmed TOTP | Custom `ADMIN_URL_PATH` + Server CLI (`manage.py`) | [superuser/README.md](./superuser/README.md) · [Lifecycle](./superuser/lifecycle.md) · [Operations](./superuser/operations.md) |

---

## Role Capability Matrix

| Capability | Guest | Student (Unverified) | Student (Verified) | Staff Advisor | Superuser |
|---|:---:|:---:|:---:|:---:|:---:|
| Browse catalog, courses, services, legal pages (EN/AR) | Yes | Yes | Yes | Yes | Yes |
| Submit contact inquiries & partnership leads | Yes (3/10m) | Yes (3/10m) | Yes (3/10m) | Yes | Yes |
| Add to cart & place orders (Paymob) | Yes (5/min) | Yes | Yes | Yes | Yes |
| View/cancel own order | Via 24h signed token | Yes | Yes | Yes | Yes |
| Retry payment on unpaid order | Via token / link | Yes | Yes | Yes | Yes |
| Manage profile, password, email, delete account | No | Yes | Yes | Yes | Yes |
| Upload, preview, download, delete vault documents | No | Yes | Yes | View/Stream all | View/Stream all |
| Access Staff Admin Panel (requires TOTP 2FA) | No | No | No | Yes | Yes |
| Inspect student dossiers, orders, inquiries | No | No | No | Yes | Yes |
| Manage catalog categories & courses | No | No | No | Yes | Yes |
| Cancel unpaid orders & record full refunds (Law 181/2018) | No | No | No | Yes | Yes |
| View immutable `AuditLogEntry` trail | No | No | No | Read-only | Read-only |
| Edit `is_staff`, `is_superuser`, `is_totp_enabled`, groups | No | No | No | **No (Read-only)** | Yes |
| Edit or delete Superuser accounts | No | No | No | **No** | Yes |
| Run CLI ops (`reset_totp_device`, `seed_catalog`, backups) | No | No | No | No | Yes (Host/CLI) |

---

## Cross-Role System Overview

```mermaid
flowchart LR
    Guest["Guest / Visitor"] -->|"Registers account"| Student["Student"]
    Guest -->|"Submits contact / lead"| Staff["Staff Advisor"]
    Guest -->|"Places guest order"| Paymob["Paymob Gateway"]
    Student -->|"Uploads docs & places orders"| Paymob
    Paymob -->|"Webhook payment alert"| Server["Main Server (Django)"]
    Server -->|"Queues receipt & staff alert"| Workers["Celery Workers (Redis)"]
    Workers -->|"Notifies intake advisors"| Staff
    Staff -->|"Reviews dossier, fulfills or refunds"| Server
    Superuser["Superuser / Admin"] -->|"Provisions staff, resets TOTP, runs CLI"| Staff
```

---

## Key Security & Compliance Controls

1. **Hidden Admin URL + Probe Traps (`backend/config/urls.py`)**: The staff admin panel is mounted at an environment-configured `settings.ADMIN_URL_PATH`. Requests to `/admin`, `/administrator`, `/wp-admin`, and `/backend-admin` immediately return HTTP `404`.
2. **Mandatory Staff TOTP 2FA (`StaffOTPAdminSite`)**: All staff and superusers must enroll an RFC 6238 authenticator app at `/totp/setup/` before accessing any admin screen.
3. **Dual-Counter Rate Limiting (`StaffTOTPRateLimiter`, `rate_limiters.py`)**: 5 failed login or TOTP attempts trigger a 15-minute lockout (`429 Too Many Requests` with `Retry-After`) tracked per account and per client IP in Redis.
4. **Staff Session Timeout & IP Allowlist (`backend/authentication/infrastructure/middleware.py`)**: Staff sessions expire after 60 minutes of inactivity, and requests are checked against the configured IP allowlist.
5. **Immutable Audit Trail (`AuditLogEntryAdmin`)**: Every staff create, update, or delete action is automatically logged. Nobody—not even a Superuser—can add, edit, or delete `AuditLogEntry` records.
6. **Egyptian Consumer Protection Law 181/2018 (`OrderRefundService`)**: Paid orders cannot be cancelled; they must be refunded in full with a mandatory reason (minimum 5 characters).

---

## Discovered Operational Notes & Dead Ends

- **Ledger-Only Refunds (`backend/orders/application/refund_service.py`)**: `OrderRefundService.process_full_refund` records the full refund on the platform ledger and transitions the order to `Refunded`, **without making any external Paymob API call**. Finance/staff must issue the actual card/wallet refund separately in Paymob.
- **Unused Catalog Pagination (`backend/catalog/infrastructure/pagination.py`)**: Defines pagination (20 items/page, max 100), but nothing currently imports it.
- **Unused Alternate Sitemap Handler (`backend/inquiries/infrastructure/sitemap_view.py`)**: Serves a cached XML sitemap, but nothing routes to it (the active sitemap handler is `backend/catalog/infrastructure/sitemap_view.py`).
- **Alias Profile Routes (`backend/authentication/infrastructure/urls.py`)**: Three profile actions expose duplicate alias routes (`/change-email` & `/request-email-change`, `/confirm-email` & `/confirm-email-change`, `/delete` & `/delete-account`).
