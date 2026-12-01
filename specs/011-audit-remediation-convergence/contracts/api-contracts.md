# Phase 1 Interface Contracts: Platform Audit Remediation & Convergence

**Feature**: `011-audit-remediation-convergence`  
**Date**: 2026-12-01  
**Boundary**: REST JSON APIs over HTTPS + SPA Routes + Nginx Edge Proxy

---

## 1. New & Updated REST API Endpoints

### 1.1 `POST /api/v1/leads/` — Institutional Partnership Inquiry (`CRIT-07`, `FR-023`)
- **Auth**: Public (`AllowAny`), protected by IP-based `ScopedRateThrottle` (`leads`).
- **Request JSON**:
  ```json
  {
    "kind": "institutional-partnership",
    "institution": "Cairo German School",
    "role": "Academic Director",
    "audience": "High School Graduates",
    "intent": "Group German B1 preparation program",
    "locale": "en"
  }
  ```
- **Responses**:
  - `201 Created`: `{ "id": "<uuid>", "status": "received" }`
  - `400 Bad Request`: `{ "code": "validation_error", "message": "...", "fields": { "institution": ["..."] } }`
  - `429 Too Many Requests`: Rate limit exceeded (with in-memory fallback if Redis is down).

### 1.2 `GET /api/v1/auth/csrf/` — Cross-Domain CSRF Token Retrieval (`MED-01`, `FR-030`)
- **Auth**: Public (`AllowAny`), `credentials: 'include'` (already mounted at `backend/authentication/infrastructure/urls.py`).
- **Response (`200 OK`)**: `{ "csrfToken": "<token>" }` + `Set-Cookie: csrftoken=...`.
- **Client Behavior**: `frontend/src/api/client.ts` reads `csrftoken` from `document.cookie` when available (same parent domain) and falls back to fetching `/api/v1/auth/csrf/` (cached in memory) for cross-domain deployments before mutating requests; clears/refetches the cached token on login/logout and performs a single guarded refetch-and-retry on `403` CSRF mismatch.

### 1.3 `POST /api/v1/auth/login/` & Registration/Profile (`CRIT-01`, `CRIT-15`, `MED-02`, `FR-001`, `FR-005`)
- **Staff Isolation**: Rejects `is_staff` / `is_superuser` credentials with the same generic invalid-credentials message (no role enumeration).
- **Rate-Limit Outage**: Returns `503 Service Unavailable` (`{ "code": "service_unavailable", "message": "..." }`) on Redis outage for auth/2FA endpoints.
- **`POST /api/v1/auth/register/`**: Accepts optional `phone` string; enforces `AUTH_PASSWORD_VALIDATORS`.
- **`PATCH /api/v1/profile/`**: Partial update only; omitted fields (e.g., `phone`) remain unchanged.

### 1.4 `POST /api/v1/checkout/`, `GET /api/v1/orders/<orderNumber>/`, `POST /api/v1/orders/<orderNumber>/pay/` & `/cancel/` (`HIGH-10`, `HIGH-14`, `MED-03`, `FR-014`, `FR-016`)
- **`POST /api/v1/checkout/`**:
  - Accepts `locale` (`"en"` | `"ar"`), `items` (`max_length=20`, aggregated per-product `quantity <= 10`).
  - Returns `201 Created` with `{ "orderNumber", "checkoutUrl", "guestOrderToken" (for guest checkout) }`.
- **`GET /api/v1/orders/<orderNumber>/`**, **`POST /api/v1/orders/<orderNumber>/pay/`**, and **`POST /api/v1/orders/<orderNumber>/cancel/`**:
  - Guest access token accepted **exclusively** via `X-Guest-Order-Token` request header (`?token=` query string removed/ignored).
  - Missing order or unauthorized caller (wrong/missing guest token or another user's order) returns uniform `404 Not Found`.
  - `POST /api/v1/orders/<orderNumber>/pay/` retries payment only while `Order.status == "Pending_Payment"` (returning `400` on terminal `Failed` orders; students retry a failed order by starting a fresh checkout).

### 1.5 `POST /api/v1/webhooks/paymob/` (`CRIT-04`, `HIGH-11`, `FR-013`)
- **Verification**: Constant-time SHA-512 HMAC check + `integration_id` match + required parseable `created_at` within 24 hours (naive timestamps normalized to UTC).
- **Payload Handling**:
  - Non-dict `obj`/`data` → `400 Bad Request`.
  - `pending=True` → `200 OK` recorded as pending without marking order `Failed`.
  - Terminal `Failed` order receiving late `Paid` webhook → rejected by `OrderStateMachine` (logged as high-severity `ApplicationErrorLog` alert for staff reconciliation; `Failed` stays terminal).

### 1.6 `GET /api/v1/documents/<id>/preview/` & Upload (`HIGH-04`..`HIGH-06`, `FR-021`)
- **Upload**: Edge allows up to `6M` multipart body; Django rejects `file_obj.size > 5,242,880` before reading. Magic bytes validated at offset 0 for JPEG/PNG/PDF.
- **Preview Response Headers**:
  - `Content-Disposition: inline; filename="<sanitized_ascii_name>"` (via `FileResponse`)
  - `X-Frame-Options: SAMEORIGIN`
  - `Content-Security-Policy: sandbox; default-src 'none'`
  - `X-Content-Type-Options: nosniff`

### 1.7 Standard Structured Error Envelope (`MED-06`, `MED-09`)
- All validation errors return structured field maps parsed uniformly by `frontend/src/api/client.ts` (supporting both DRF `{ "<field>": ["..."] }` and `{ "code", "message", "fields": { ... } }`).
- `ResendVerificationEmailView` never leaks raw exception text.

---

## 2. Frontend SPA Routes & Browser Storage Contracts (`CRIT-08`, `HIGH-01`, `FR-024`)

| Route | Component | Behavior |
| --- | --- | --- |
| `/:lang/orders/:orderNumber` | `OrderStatusPage` | Polls `GET /api/v1/orders/:orderNumber/` sending `X-Guest-Order-Token` from `sessionStorage.getItem('guest_order_token:' + orderNumber)` if present; shows live status (`Pending_Payment`/`Paid`/`Failed`/`Cancelled`/`Expired`/`Refunded`). For `Pending_Payment`, offers a POST retry button (`POST /api/v1/orders/:orderNumber/pay/`, never navigating `window.location.href` directly to `/pay/`); for terminal `Failed`, directs the student to start a new checkout order. |
| `/:lang/confirm-email-change` & `/confirm-email-change` | `ConfirmEmailChangePage` | Submits `?token=` once (guarded by `useRef`) to email-change confirmation API; displays localized loading, success, or error state. |
| `/:lang/login` & `/:lang/register` | `LoginPage` / `RegisterPage` | Validates `?returnTo=` strictly as same-origin relative path (`startsWith('/') && !startsWith('//') && !includes('\\')`), else falls back to `/${lang}/profile`. |

---

## 3. Edge Proxy (Nginx) & Operational Contracts (`CRIT-09`, `CRIT-10`, `CRIT-12`, `FR-017`..`FR-020`)

- **Port 80**: Only `/.well-known/acme-challenge/` and `/api/health/` served; all other paths `return 301 https://$host$request_uri;`.
- **Port 443**: Every `location` block (including `/` SPA, `/api/`, `/static/`, product images, and `/${ADMIN_URL_PATH}`) includes `snippets/security-headers.conf` (except document preview location which overrides framing/CSP to `SAMEORIGIN` + `sandbox; default-src 'none'`).
- **Admin Path**: Templated at container startup via `envsubst '${ADMIN_URL_PATH}'` matching `.env`.
- **DR Backup/Restore CLI Contract**:
  - `scripts/backup-db.sh`: Requires `AGE_PUBLIC_KEY` (and `BACKUP_REMOTE_DEST` in production); `umask 077`; `set -euo pipefail`; exits non-zero on `pg_dump`, `age`, or `rsync` failure; prunes >30-day backups only after verified remote sync.
  - `scripts/restore-db.sh`: Decrypts `.age` archive, executes `psql -v ON_ERROR_STOP=1`, asserts `TABLE_COUNT > 0`, exits non-zero on any failure.
