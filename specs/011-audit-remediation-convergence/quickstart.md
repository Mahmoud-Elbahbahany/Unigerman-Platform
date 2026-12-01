# Phase 1 Quickstart & Verification Guide: Platform Audit Remediation & Convergence

**Feature**: `011-audit-remediation-convergence`  
**Date**: 2026-12-01  
**References**: [spec.md](./spec.md) · [data-model.md](./data-model.md) · [contracts/api-contracts.md](./contracts/api-contracts.md)

Use these validation scenarios after each implementation phase to verify that every remediation gate passes end-to-end.

---

## Prerequisites

- Docker & Docker Compose v2 running the two-server / 7-service backend stack (`nginx`, `django`, `celery_worker`, `celery_beat`, `pgbouncer`, `postgres`, `redis`) + `frontend` static server.
- Backend virtual environment (`backend/.venv`) with updated dependencies and local test environment configured.
- Node.js (aligned across `frontend/Dockerfile` and `.github/workflows/ci.yml`) with `frontend/node_modules` installed.
- `age` CLI installed for DR backup/restore drill verification.

---

## Phase 0 Gate — Emergency Security & Runtime Blockers

1. **Celery Task Discovery**:
   ```bash
   cd backend && ./.venv/bin/python3 -c "from config.celery import app; app.autodiscover_tasks(force=True); assert 'authentication.infrastructure.tasks.send_verification_email_task' in app.tasks"
   ```
   - **Expected**: Exits `0`; all 4 authentication tasks registered and `cleanup_expired_sessions_task` present in `CELERY_BEAT_SCHEDULE`.

2. **Staff 2FA, Privilege Isolation, Open Redirect & IP Spoofing Tests**:
   ```bash
   cd backend && ./.venv/bin/python3 -m pytest tests/unit/ tests/integration/ -k "totp or admin_privilege or redirect or client_ip"
   ```
   - **Expected**: Unconfirmed staff blocked from `/<ADMIN_URL_PATH>/`, non-superadmin cannot modify `is_superuser`, external `?next=` rejected, spoofed `X-Forwarded-For` ignored.

3. **Paymob Checkout Atomicity, Webhook & Reconciliation**:
   ```bash
   cd backend && ./.venv/bin/python3 -m pytest tests/ -k "paymob or checkout or reconcile"
   ```
   - **Expected**: `create_intention` executes outside `transaction.atomic()`, `BACKEND_URL` fail-fast verified, reconciliation confirms EGP/amount via intention/order inquiry.

4. **Encrypted DR Backup & Restore Drill**:
   ```bash
   ./scripts/backup-db.sh && ./scripts/restore-db.sh <latest-backup.sql.age>
   ```
   - **Expected**: Backup created with mode `0600`, encrypted with `age`, synced off-volume; restore verifies `TABLE_COUNT > 0`. Running with invalid DB credentials exits non-zero without pruning existing backups.

---

## Phase 1 Gate — Broken E2E Flows & Edge Parity

1. **Edge HTTP→HTTPS, Security Headers & Admin Path**:
   ```bash
   curl -I http://localhost/
   curl -kI https://localhost/
   curl -kI https://localhost/${ADMIN_URL_PATH}login/
   ```
   - **Expected**: Port 80 returns `301` to `https://`; HTTPS responses include `Strict-Transport-Security`, `Content-Security-Policy`, `X-Content-Type-Options: nosniff`; admin login renders with `/static/` assets (HTTP `200`).

2. **Partnership Leads, Document Vault (5 MB) & Localized Checkout**:
   ```bash
   cd backend && ./.venv/bin/python3 -m pytest inquiries/tests/ tests/ -k "leads or vault or magic_byte or checkout_locale"
   ```
   - **Expected**: `POST /api/v1/leads/` returns `201`; 5 MB JPEG/PNG/PDF upload succeeds behind Nginx `6M` limit; preview returns `X-Frame-Options: SAMEORIGIN` and `CSP: sandbox; default-src 'none'`; English checkout queues English receipt.

---

## Phase 2 Gate — Frontend Correctness, A11y & CI Parity

```bash
cd frontend
npm run lint
npm run typecheck
npm run test:i18n
npm run test:run
npm run build
```
- **Expected**: All 5 commands exit `0`; zero untranslated `t('...')` keys across `en` and `ar`; Playwright manual E2E check verifies 375 px & 1280 px viewports, keyboard modal focus trap, cart drawer focus stability, `/en/orders/:orderNumber`, and `/en/confirm-email-change`.

---

## Phase 3 Gate — Resilience, Data Integrity & Hardening

```bash
cd backend
./.venv/bin/python3 manage.py makemigrations --check --dry-run
./.venv/bin/ruff check .
./.venv/bin/python3 -m pytest
```
- **Expected**: Zero migration drift; Ruff clean; full `pytest` suite (including `inquiries/tests/`, concurrency lock tests, terminal `FAILED` webhook tests, tiered cache-outage rate-limit tests, and cross-domain CSRF tests) passes 100%.

---

## Phase 4 Gate — Architecture Convergence, Bundle Size & Hygiene

1. **Initial Bundle Weight**: Inspect `frontend/dist/assets/index-*.js` after `npm run build`.
   - **Expected**: Main entry chunk `< 300 kB` uncompressed (down from `797.28 kB`).
2. **Observability & Clean Architecture**:
   ```bash
   cd backend && ./.venv/bin/python3 -m pytest tests/ -k "architecture or logging or sitemap"
   ```
   - **Expected**: Zero cross-module ORM imports; `X-Request-ID` present in structured JSON logs and `ApplicationErrorLog`; `/sitemap.xml` includes `/en/courses`, `/ar/courses`, `/en/about`, `/ar/about`; dead files removed.
