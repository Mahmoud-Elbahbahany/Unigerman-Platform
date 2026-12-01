# Phase 0 Research: Platform Audit Remediation & Convergence

**Feature**: `011-audit-remediation-convergence`  
**Date**: 2026-12-01  
**Source Audit**: `Docs/Specify-prompts/Audit/audit_report_remediation_converge.md`

This document consolidates architectural and technical decisions resolving every remediation area across Phases 0–4 (56 verified audit findings + 6 clarification decisions).

---

## R1. Staff Admin 2FA Enforcement & Privilege Isolation (`CRIT-01`, `CRIT-02`, `HIGH-01`, `LOW-04`)

- **Decision**:
  - Gate `StaffOTPAdminSite.has_permission()` so unconfirmed staff users are permitted **only** on `totp_setup` and `logout`; redirect all other admin views to `reverse(f"{self.name}:totp_setup")`.
  - Reject `is_staff` / `is_superuser` logins inside `LoginStudentUseCase` on public `POST /api/v1/auth/login/`.
  - Override `UserDossierAdmin.get_readonly_fields()` so `is_staff`, `is_superuser`, `is_totp_enabled`, `groups`, and `user_permissions` are strictly read-only unless `request.user.is_superuser`, and block non-superusers from editing/deleting superuser records.
  - Validate admin `?next=` redirects using `django.utils.http.url_has_allowed_host_and_scheme()` and SPA `?returnTo=` using strict relative-path validation (`startsWith('/') && !startsWith('//') && !includes('\\')`).
  - Scope `StaffSessionIdleTimeoutMiddleware` to all authenticated paths for staff users and remove `"test" in SERVER_NAME` bypass logic in `orders/infrastructure/admin.py`.
- **Rationale**: Closes complete 2FA bypass, vertical privilege escalation (`is_staff -> is_superuser`), open redirects, and session-timeout bypasses in accordance with Constitution Principle III.
- **Alternatives Considered**: Replacing Django Admin with a custom SPA admin (rejected — violates Constitution Principle III requiring Django Admin exclusively in v1).

---

## R2. Centralized Client IP Extraction & Tiered Rate-Limiter Resilience (`HIGH-02`, `HIGH-03`, `MED-04`)

- **Decision**:
  - Create `backend/common/ip.py` (`get_client_ip(request)`) that trusts `X-Real-IP` / rightmost untrusted `X-Forwarded-For` hop **only** when `REMOTE_ADDR` belongs to configured `TRUSTED_PROXY_IPS`; set `REST_FRAMEWORK["NUM_PROXIES"] = 1`.
  - Apply DRF `ScopedRateThrottle` (IP + user) across all sensitive auth, account-management, checkout, payment-retry, and inquiry endpoints; enforce `StaffTOTPRateLimiter` on `staff_totp_setup_view`; add Nginx `limit_req_zone` and `limit_conn_zone`.
  - Use a singleton Redis `ConnectionPool` (`socket_timeout=2`) with atomic Lua `INCR`/`EXPIRE` scripts.
  - **Cache-outage behavior (Clarified)**: Security-critical auth and staff 2FA endpoints fail closed with `503 Service Unavailable`; public inquiry and checkout endpoints fall back to bounded in-process memory throttling (`LocMemCache` / bounded LRU counter) with warning logs.
  - Avoid calling `super().login()` twice on failed staff TOTP so Argon2 is never re-executed on bad OTP codes.
- **Rationale**: Prevents IP spoofing via client-controlled `X-Forwarded-For`, protects brute-force targets even during Redis outages, and keeps public conversion flows resilient.
- **Alternatives Considered**: Failing open everywhere (rejected — enables brute-force during Redis outage); failing closed on all public endpoints (rejected — unnecessary availability impact on non-auth flows).

---

## R3. Paymob Intention, Webhook Hardening & Terminal `FAILED` State Machine (`CRIT-04`, `CRIT-05`, `CRIT-06`, `HIGH-10`, `HIGH-11`)

- **Decision**:
  - Define `BACKEND_URL = env("BACKEND_URL", default="http://localhost:8000")` in `settings.py` and fail fast when `not DEBUG` if missing or non-HTTPS. Use `order.locale` in `redirection_url` and `self.base_url` for `checkout_url`.
  - Refactor `CheckoutService.process_checkout()` to commit `Order` + `OrderItem` in a short `with transaction.atomic():` block **before** calling `PaymobGateway.create_intention(order)` via a pooled `requests.Session` with tuple timeout `(3, 7)`, then persist `payment_intention_id` in a lightweight `.update()`.
  - Fix `reconcile_pending_orders` to query Paymob's Intention/Order inquiry API using `special_reference` (`order.order_number`) or intention ID with proper Paymob authentication, verifying `currency == "EGP"` and exact `amount_cents` before calling `PaymentService.process_webhook()`.
  - Harden webhook parsing: reject missing/unparseable or >24h `created_at` (normalizing naive UTC); treat `pending=True` (Fawry/wallet) as non-terminal pending without marking `FAILED`; validate `integration_id`; guard `isinstance(..., dict)` and `IntegrityError` on `AMOUNT_MISMATCH`; standardize `gateway_provider = "PAYMOB"`.
  - **Order State Machine (Clarified)**: Keep `FAILED` strictly terminal. Payment retries must create a new pending attempt/order or transition explicitly via `PENDING` before `PAID`.
  - Enforce `max_length=20` on checkout `items` and re-validate aggregated per-product quantity `<= 10`.
- **Rationale**: Eliminates PgBouncer/Gunicorn starvation during slow Paymob calls, restores production webhooks and reconciliation, and enforces consistent state-machine invariants.
- **Alternatives Considered**: Allowing `FAILED -> PAID` directly (rejected by stakeholder clarification to preserve clean auditability and retry semantics).

---

## R4. Guest Checkout Governance Reconciliation (`CRIT-08`, `MED-03`, `MED-08`, `LOW-05`, `FR-016`)

- **Decision**:
  - Retain guest checkout and submit a formal **Constitution Principle III amendment** (`v2.1.0 -> v2.2.0`) permitting unauthenticated checkout and payment while keeping accounts, document vault uploads, and post-purchase account management strictly sign-in only.
  - Persist `guestOrderToken` in browser `sessionStorage` keyed by `orderNumber` (tab-scoped, survives Paymob redirect, cleared on tab close).
  - Accept guest tokens exclusively via `X-Guest-Order-Token` request header (remove `?token=` query-string support so tokens never leak into Nginx access logs).
  - Return uniform `404 Not Found` for unauthorized order lookups (missing order or non-owner caller) to prevent order-number enumeration.
- **Rationale**: Preserves guest conversion UX while closing token-leakage and order-enumeration vulnerabilities and eliminating constitution/codebase drift.
- **Alternatives Considered**: Removing guest checkout entirely (rejected by stakeholder clarification).

---

## R5. Dedicated Institutional Partnership Leads (`CRIT-07`, `FR-023`)

- **Decision**:
  - Implement a dedicated `InstitutionalLead` model, domain entity, repository, serializer, rate-limited `POST /api/v1/leads/` view, and Celery staff-notification task inside `backend/inquiries/` matching the frontend `PartnershipInquiry` schema (`kind`, `institution`, `role`, `audience`, `intent`, `locale`).
  - Also harden `ContactView` against non-string JSON payloads and weak email validation (`MED-06`) and fix unmigrated `Inquiry` index-name drift (`MED-07`).
- **Rationale**: Keeps B2B/institutional lead data cleanly structured for advisor follow-up without overloading general student contact inquiries.
- **Alternatives Considered**: Merging into `ContactView` (rejected by stakeholder clarification).

---

## R6. Async Celery Discovery, Redis Hardening & Dedicated Beat (`CRIT-03`, `HIGH-08`, `HIGH-18`, `MED-07`)

- **Decision**:
  - Create `backend/authentication/tasks.py` re-exporting all 4 tasks from `authentication.infrastructure.tasks` and register `cleanup_expired_sessions_task` daily in `CELERY_BEAT_SCHEDULE`.
  - Enable Redis `--requirepass`, `maxmemory`, and `maxmemory-policy` in `docker-compose.yml`.
  - Set `ignore_result=True` on sensitive auth email tasks and Fernet-encrypt short-lived tokens (derived from `DJANGO_SECRET_KEY` / dedicated key) in Celery task payloads so plaintext tokens are never persisted in Redis.
  - Split `celery_beat` into a separate Docker Compose service (removing `--beat` from `celery_worker`), configure `task_soft_time_limit` / `task_time_limit`, fix explicit retry backoff (`autoretry_for` / `countdown`), handle `Inquiry.DoesNotExist`, and log `MaxRetriesExceededError` via `logger.error()`.
- **Rationale**: Restores all authentication emails, prevents plaintext token exposure in Redis, and prevents duplicate beat schedules when scaling workers.
- **Alternatives Considered**: Keeping embedded `--beat` in `celery_worker` (rejected — unsafe if worker concurrency/replicas change).

---

## R7. Edge Proxy Parity, Two-Server Cookie/CSRF & Document Vault Security (`CRIT-09`, `CRIT-10`, `HIGH-04`, `HIGH-05`, `HIGH-06`, `HIGH-12`, `MED-01`)

- **Decision**:
  - Redirect all non-ACME/non-health port-80 traffic in Nginx with `return 301 https://$host$request_uri;`, add `server_tokens off;`, `proxy_http_version 1.1;`, and `gzip on;`.
  - Extract shared security headers (HSTS, hardened CSP without `script-src 'unsafe-inline'`, `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`) into `docker/nginx/snippets/security-headers.conf` included in **every** `location` block that sets custom headers (fixing Nginx's `add_header` inheritance wipe).
  - Template `docker/nginx/nginx.conf` via `envsubst` using `${ADMIN_URL_PATH}` in `docker/nginx/entrypoint.sh` and serve Django Admin `/static/` via `collectstatic` + shared static volume (or WhiteNoise).
  - Raise Nginx `client_max_body_size` to `6M;` to accommodate multipart framing while enforcing Django's strict 5 MB check before `file_obj.read()`.
  - Fix `common/validators.py` magic-byte checks to match allowed magic prefixes at offset 0 first, disallow text/executable signatures only at offset 0, and verify images with Pillow (`Image.MAX_IMAGE_PIXELS`).
  - Serve inline document previews with sanitized filenames (`FileResponse(as_attachment=..., filename=safe_name)`), `@xframe_options_sameorigin`, and `Content-Security-Policy: sandbox; default-src 'none'` on a dedicated Nginx location.
  - **Two-server Cookie & CSRF (Clarified)**: Set `SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")`, make `SESSION_COOKIE_SAMESITE` / `CSRF_COOKIE_SAMESITE` / cookie domain configurable via env (`Lax` + shared domain OR `None; Secure`), default DRF permissions to `IsAuthenticated`, and add `GET /api/v1/auth/csrf/` returning `{ "csrfToken": "..." }` as a cross-domain fallback in `frontend/src/api/client.ts`.
- **Rationale**: Eliminates plaintext HTTP, HSTS/CSP drops, 413 upload rejections, false magic-byte rejections, PDF XSS/framing conflicts, and cross-origin CSRF breakage.
- **Alternatives Considered**: Supporting only same-parent-domain cookies (rejected by stakeholder clarification).

---

## R8. PgBouncer Compatibility, Secrets Fail-Fast & Encrypted DR Backups (`CRIT-11`, `CRIT-12`, `HIGH-07`, `MED-12`, `FR-020`)

- **Decision**:
  - Add `"DISABLE_SERVER_SIDE_CURSORS": True` and `"OPTIONS": {"prepare_threshold": None}` to `DATABASES["default"]` for PgBouncer transaction pooling with `psycopg` v3.
  - Raise `ImproperlyConfigured` when `not DEBUG` if `DJANGO_SECRET_KEY`, `POSTGRES_PASSWORD`, or `BACKEND_URL` are missing/default.
  - Untrack `docker/pgbouncer/userlist.txt` (`git rm --cached`), switch PgBouncer to `scram-sha-256`, remove wildcard `*` DB and remove `unigerman_app` from `admin_users`.
  - **DR Backups (Clarified)**: Rewrite `scripts/backup-db.sh` and `scripts/restore-db.sh` to remove all mock/skip fallbacks (`set -euo pipefail`, `exit 1` on error), enforce `umask 077`, encrypt dumps with public-key `age` (`AGE_PUBLIC_KEY`), sync off-volume via configurable `rsync`/SSH (`BACKUP_REMOTE_DEST`, failing loudly in production if unset), prune old backups **only after** successful upload, and verify `psql -v ON_ERROR_STOP=1` + `TABLE_COUNT > 0` on restore.
  - Harden Dockerfiles & Compose: non-root Nginx/frontend, pinned images, multi-stage Python build (no `gcc` in runtime), pinned `requirements.txt`, `cap_drop: [ALL]`, `no-new-privileges`, resource limits, `.dockerignore` files, `pg_stat_statements` preload, and certbot/Let's Encrypt wiring.
- **Rationale**: Prevents runtime cursor crashes, credential leaks, silent backup failures, and container privilege risks.
- **Alternatives Considered**: GPG encryption or local-only backup volume (rejected by stakeholder clarification in favor of `age` + SSH/rsync).

---

## R9. Frontend Correctness, Accessibility, Performance & CI Parity (`CRIT-13`..`CRIT-16`, `HIGH-13`..`HIGH-17`, `MED-09`..`MED-11`, `LOW-06`)

- **Decision**:
  - Fix Rules of Hooks in `LanguageLayout` and move `i18n.changeLanguage()` into `useEffect` in `useLanguage.ts`; add `useRef` + cleanup guard in `VerifyEmailPage.tsx`.
  - Add all 29 missing i18n keys to `en/translation.json` and `ar/translation.json` and extend `tests/unit/i18n-audit.test.ts` to statically scan all `t('...')` usages in `src/`.
  - Add `/:lang/orders/:orderNumber` (`OrderStatusPage`) and `/:lang/confirm-email-change` + `/confirm-email-change` (`ConfirmEmailChangePage`); pass `locale` in `CheckoutWizard` and remove duplicate disabled submit button in `CheckoutSummary`.
  - Fix `ProfilePage` (`isLoading` guard), `RegisterModal` (optional `phone`), `ContactPage` (all 6 field errors + categories loading/error), and `client.ts` structured DRF/field error parsing.
  - Replace all Tailwind v4 classes with valid Tailwind v3.4.17 classes across 20+ files.
  - Build a shared accessible `<Modal>` primitive (focus trap, Escape, focus restore), stabilize `CartDrawer` focus, remove nested `<main>`, convert vault dropzone to `<button>` with error states, wrap checkout steps in `<form onSubmit>` with localized Zod keys, and add WAI-ARIA tabs & >=44px touch targets.
  - Wrap `App.tsx` in localized `ErrorBoundary`, lazy-load routes via `React.lazy` + `Suspense` (target <300 kB initial JS), remove unconditional `@sentry/react` (Constitution Principle V), add ESLint + `lint` + `typecheck` scripts in `frontend/package.json`, add `inquiries/tests` to `backend/pyproject.toml` `testpaths`, and fix local/CI `pytest` isolation.
- **Rationale**: Eliminates runtime crashes, untranslated UI, a11y barriers, bloated initial bundle, and broken CI gates.
- **Alternatives Considered**: Upgrading Tailwind to v4 (rejected — higher regression surface than correcting 20+ invalid utility names in pinned v3.4.17).

---

## R10. Clean Architecture Boundaries, Observability & Debt Cleanup (`HIGH-18`, `MED-05`, `MED-08`, `LOW-01`..`LOW-05`)

- **Decision**:
  - Introduce domain ports (`CatalogProductReader` / `OrderCatalogPort`) so `orders` and `inquiries` never import `catalog` ORM models directly; wire `PaymentGatewayFactory` into `CheckoutService` and `PaymentService`.
  - Switch catalog cache invalidation from blocking `KEYS *` to versioned cache keys bumped inside `transaction.on_commit()`.
  - Configure root JSON logger + `X-Request-ID` correlation middleware (`common/middleware.py`) and fix `PostgreSQLLogHandler` to write via autocommit/separate cursor with JSON-safe coercion and truncated Paymob error bodies.
  - Replace `threading.local()` in `authentication/infrastructure/audit.py` with `contextvars.ContextVar` and deduplicate signal vs explicit audit entries.
  - Synchronize `Docs/analysis/openapi.yaml`, `.env.example`, `Docs/analysis/SDD.md`, and `build_sitemap.py` (add `/en/courses`, `/ar/courses`, `/en/about`, `/ar/about`); delete dead/duplicate files (`backend/core/`, `*/infrastructure/migrations/`, `sitemap_view.py`, `sitemap_cache.py`, `authentication/infrastructure/logging.py`, duplicate frontend test files, `backend/celerybeat-schedule`).
- **Rationale**: Restores strict compliance with Constitution Principles V and VII and eliminates maintenance drag.
- **Alternatives Considered**: Deferring Clean Architecture port extraction (rejected — `HIGH-18` is explicitly part of Phase 4 convergence).
