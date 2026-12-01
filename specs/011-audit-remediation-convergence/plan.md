# Implementation Plan: Platform Audit Remediation & Convergence

**Branch**: `011-audit-remediation-convergence` | **Date**: 2026-12-01 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/011-audit-remediation-convergence/spec.md` (derived from `Docs/Specify-prompts/Audit/audit_report_remediation_converge.md` and clarified in Session 2026-12-01).

## Summary

Remediate all 56 verified, deduplicated audit findings (16 Critical, 18 High, 14 Medium, 8 Low) across the UniGerman Platform in 5 independently verifiable phases (Phases 0–4). Phases 0–3 collectively form the minimum staging/production launch security gate per `spec.md` `SC-001`; Phase 4 delivers architectural convergence and hygiene:
- **Phase 0 (Emergency Security & Runtime Blockers)**: Close staff 2FA bypass and `is_staff -> is_superuser` privilege escalation, restore Celery authentication task discovery, define `BACKEND_URL`, fix Paymob reconciliation, move Paymob HTTP calls outside `transaction.atomic()`, fix PgBouncer transaction-pooling compatibility, replace mock Disaster Recovery (DR) backup/restore scripts with `age`-encrypted SSH/rsync procedures, and close open redirects and IP spoofing.
- **Phase 1 (Broken E2E Flows & Edge Parity)**: Implement dedicated `POST /api/v1/leads/` institutional partnership leads, add SPA routes `/:lang/orders/:orderNumber` and `/:lang/confirm-email-change`, fix Nginx HTTP→HTTPS 301 & `add_header` HSTS/CSP drops, template `ADMIN_URL_PATH`, harden document vault 5 MB upload/magic-byte/sandbox preview, serve Django Admin `/static/` with deferred `bytea` querysets, and pass checkout `locale`.
- **Phase 2 (Frontend Correctness, A11y & CI Parity)**: Fix React Rules of Hooks and `StrictMode` double-POST, populate all 29 missing i18n keys with static audit enforcement, fix `ContactPage`/`RegisterModal`/`ProfilePage`, replace invalid Tailwind v4 classes with v3.4.17 equivalents, build accessible `<Modal>` / `CartDrawer` / vault / checkout primitives, and repair CI (`eslint`, `lint`, `typecheck`, `inquiries/tests`).
- **Phase 3 (Resilience, Data Integrity & Hardening)**: Add comprehensive DRF/Nginx rate limits with tiered Redis-outage behavior (503 fail-closed on auth/2FA, bounded in-memory fallback on public inquiry/checkout), secrets fail-fast, PgBouncer SCRAM-SHA-256, Redis auth + Fernet-encrypted task tokens, row-level concurrency locks, terminal `FAILED` webhook hardening, two-server cookie/CSRF config + `GET /api/v1/auth/csrf/`, versioned post-commit catalog cache invalidation, and container hardening.
- **Phase 4 (Architecture Convergence & Hygiene)**: Enforce Clean Architecture domain ports & `PaymentGatewayFactory`, add root JSON logging + `X-Request-ID` + autocommit `ApplicationErrorLog`, split `celery_beat`, add React `ErrorBoundary` and route code-splitting (`< 300 kB` initial JS), remove `@sentry/react`, sync OpenAPI and System Design Document (SDD), and delete dead/duplicate files.

*Execution Mapping*: Remediation Phases 0–4 map 1:1 to User Stories 1–5 ([tasks.md](./tasks.md) Phases 3–7), preceded by Setup/Foundational (`tasks.md` Phases 1–2) and followed by Final Verification (`tasks.md` Phase 8). See [quickstart.md](./quickstart.md) for per-phase exit gates.

## Technical Context

**Language/Version**: Backend Python 3.15.2 (target runtime; 3.12+ local/CI compatible) (Django 6.1.3, DRF); Frontend TypeScript 5.7.2 strict mode (React 19.3.1, Node.js 26.13.1 LTS)

**Primary Dependencies**:
- Backend: Django 6.1.3, Django REST Framework, Gunicorn, Celery, `django-otp`, `argon2-cffi`, `psycopg` v3, `django-cors-headers`, `Pillow`, `cryptography` (Fernet), `requests`, `ruff`
- Frontend: React 19.3.1, Vite 6, React Router 6.28, TanStack Query 5.62, React Hook Form 7.92, Zod 4.6, `react-i18next` 15.2, Tailwind CSS 3.4.17, ESLint (to be added)
- Infrastructure: Nginx (TLS + static + API proxy), PgBouncer (`transaction` mode, `scram-sha-256`), PostgreSQL 16+, Redis (`--requirepass`, `maxmemory`), `age` + `rsync`/SSH for DR backups

**Storage**: PostgreSQL 16+ via Django ORM & Django Migrations (`NUMERIC(10, 2)` for Egyptian Pound (EGP), `bytea` capped at 5 MB for JPEG/PNG/PDF, DB-backed sessions, `ApplicationErrorLog` table); Redis strictly for cache-aside catalog JSON, rate limiting, and Celery broker.

**Testing**: Backend `pytest` (`tests/` + `inquiries/tests/`), `ruff check`, `manage.py makemigrations --check --dry-run`; Frontend `vitest` (including `tests/unit/i18n-audit.test.ts`), `eslint`, `tsc --noEmit`, `vite build`, manual Playwright E2E gate.

**Target Platform**: Linux Docker Compose two-server topology (Frontend static Nginx server + Backend 7-container stack: existing `nginx`, `django`, `celery_worker`, `pgbouncer`, `postgres`, `redis`, plus dedicated `celery_beat`), modern desktop & mobile browsers (375 px+).

**Project Type**: Two-server Web Application (Decoupled React SPA + Django Modular Monolith REST API).

**Performance Goals**: Initial SPA JS entry bundle `< 300 kB` (down from `797.28 kB`); checkout external Paymob calls outside DB transactions with `(3, 7)` s timeouts (marking the order `FAILED` on timeout and expiring any `payment_intention_id IS NULL` orders in `reconcile_pending_orders`); webhook HTTP response target `< 50 ms` without deferring `Paid` ACID commit; zero admin RAM spikes on `bytea` list views.

**Constraints**: Zero paid third-party error/SMTP/CI services (free-tier compliant); strict 5 MB file limit (6 MB Nginx multipart envelope); zero floats for EGP currency; `Africa/Cairo` backup/admin timestamps; 14-day student sessions & 60-minute staff idle timeout.

**Scale/Scope**: 56 deduplicated audit remediations across 5 phases touching `backend/` (`authentication`, `catalog`, `orders`, `inquiries`, `common`, `config`), `frontend/`, `docker/`, `scripts/`, `.github/workflows/ci.yml`, and `Docs/analysis/`.

## Constitution Check

*GATE: Evaluated before Phase 0 research and re-checked after Phase 1 design.*

| Principle | Pre-Design Status | Post-Design Status | Verification / Action |
| --- | --- | --- | --- |
| **I. Single-ORM PostgreSQL & Exact Monetary Integrity** | PASS | PASS | All new (`InstitutionalLead`) and updated entities use Django ORM + migrations; `NUMERIC(10, 2)` preserved; 5 MB `bytea` limit enforced before read in Django (with 6 MB Nginx `client_max_body_size` solely for HTTP multipart framing overhead); encrypted daily `age` + SSH/rsync off-volume backups with 30-day retention & restore drill (`CRIT-12`). |
| **II. Two-Server Architecture** | PASS | PASS | Strict HTTPS REST API boundary preserved; configurable cookie `SameSite` + `GET /api/v1/auth/csrf/` fallback enables both subdomain and separate-domain two-server topologies (`MED-01`, `FR-030`). |
| **III. Security-First Auth, Staff Isolation & Transport Hardening** | PASS (`v2.2.0`) | PASS (`v2.2.0`) | Closes `CRIT-01` (2FA bypass), `CRIT-02` (PrivEsc), `CRIT-09` (HTTP 301 + HSTS/CSP), `CRIT-10` (`ADMIN_URL_PATH`). Guest checkout formally ratified in Constitution `v2.2.0` (`FR-016`) with tab-scoped token, header-only transport, and uniform 404 masking. |
| **IV. Abstracted Payment Gateway & Idempotent Async Processing** | PASS | PASS | Wires `PaymentGatewayFactory` (`HIGH-18`), fixes `BACKEND_URL` & reconciliation (`CRIT-04`/`CRIT-05`), moves Paymob HTTP outside atomic tx (`CRIT-06`), enforces terminal `FAILED` state machine (retries create a fresh `PENDING` order; late `PAID` webhooks on `FAILED` orders log a high-severity `ApplicationErrorLog` alert for staff reconciliation) & 24h replay guard (`HIGH-11`), restores Celery auth tasks (`CRIT-03`). |
| **V. Reproducible Two-Server Topology & Observability** | PASS | PASS | Secrets fail-fast (`HIGH-07`), untracks PgBouncer credential file (`docker/pgbouncer/userlist.txt`), removes `@sentry/react` (`MED-11`), enables root JSON logging + `X-Request-ID` + autocommit `ApplicationErrorLog` (`HIGH-18`), splits `celery_beat` cleanly inside the backend Compose topology. |
| **VI. Bilingual RTL-Ready UX & Mandatory Screen States** | PASS | PASS | Fixes 29 missing i18n keys (`CRIT-14`), Hooks/StrictMode bugs (`CRIT-13`/`CRIT-16`), Tailwind v3 classes (`HIGH-15`), accessible `<Modal>`/focus/forms/tabs/touch-targets (`HIGH-17`, `MED-10`). |
| **VII. Modular Monolith & Clean Architecture per Module** | PASS | PASS | Extracts domain ports to eliminate cross-module ORM imports and `catalog`↔`inquiries` cycle (`HIGH-18`); deletes dead `backend/core/` and duplicate migration trees (`LOW-01`). |

## Project Structure

### Documentation (this feature)

- [plan.md](./plan.md) — Implementation plan (`/speckit-plan` output)
- [spec.md](./spec.md) — Feature specification & 56 audit findings
- [research.md](./research.md) — Phase 0 architectural & technical decisions
- [data-model.md](./data-model.md) — Phase 1 entity, schema, locking & state-machine updates
- [quickstart.md](./quickstart.md) — Phase 1 phase-by-phase verification runbook
- [contracts/api-contracts.md](./contracts/api-contracts.md) — Phase 1 REST, SPA route, Nginx & DR CLI contracts
- [checklists/requirements.md](./checklists/requirements.md) — Spec quality checklist (16/16 passing)
- [tasks.md](./tasks.md) — Phase 2 executable task breakdown (`/speckit-tasks`)
- [constitution.md](../../.specify/memory/constitution.md) — Project Constitution (`v2.2.0`)

### Source Code (repository root)

```text
backend/
├── authentication/
│   ├── tasks.py                 # NEW: Celery autodiscovery re-exports (CRIT-03)
│   ├── domain/
│   ├── application/             # LoginStudentUseCase, password/profile/token use cases
│   └── infrastructure/          # StaffOTPAdminSite, UserDossierAdmin, views, rate_limiters, audit
├── catalog/
│   ├── domain/                  # CatalogProductReader port (HIGH-18)
│   ├── application/
│   └── infrastructure/          # Versioned cache, post-commit signals, admin .defer()
├── inquiries/
│   ├── domain/                  # InstitutionalLead entity (CRIT-07)
│   ├── application/             # SubmitInstitutionalLeadUseCase, hardened Contact & Sitemap
│   ├── infrastructure/          # InstitutionalLead model, /api/v1/leads/, fixed Inquiry index
│   └── tests/                   # Included in pyproject.toml testpaths (HIGH-13)
├── orders/
│   ├── domain/                  # Terminal FAILED OrderStateMachine, gateway ports
│   ├── application/             # CheckoutService (HTTP outside atomic), PaymentService, RefundService
│   └── infrastructure/          # PaymobGateway, views (X-Guest-Order-Token, webhook), tasks, admin
├── common/
│   ├── ip.py                    # NEW: Centralized trusted-proxy client IP extractor (HIGH-02)
│   ├── middleware.py            # NEW/UPDATED: Unified ContextVar middleware (request_id, client_ip, actor_id) (HIGH-18)
│   ├── logging.py               # Autocommit JSON-safe PostgreSQLLogHandler (HIGH-18)
│   ├── validators.py            # Offset-0 magic-byte + Pillow validator (HIGH-06)
│   └── admin.py                 # Deferred bytea + sanitized FileResponse preview (HIGH-04/12)
├── config/
│   ├── settings.py              # BACKEND_URL, PgBouncer options, secrets fail-fast, root logger, CSRF/CORS, CELERY_BEAT_SCHEDULE
│   ├── celery.py                # Task time limits & autodiscovery
│   └── urls.py                  # /api/v1/leads/ (auth/csrf/ already mounted in authentication/infrastructure/urls.py)
├── tests/                       # Unit & integration regression suites (including conftest.py)
├── Dockerfile                   # Hardened non-root backend image (HIGH-13)
├── .dockerignore                # NEW (HIGH-13)
└── pyproject.toml               # testpaths = ["tests", "inquiries/tests"]

frontend/
├── src/
│   ├── api/client.ts            # Cross-domain CSRF fallback (clear/refetch on login/logout + single 403 retry) & field error parser
│   ├── components/
│   │   ├── ui/Modal.tsx         # NEW: Shared accessible modal primitive (HIGH-17)
│   │   ├── auth/                # LoginModal, RegisterModal (phone), VerificationBanner
│   │   ├── cart/                # CartDrawer (stable focus), CheckoutSummary
│   │   ├── checkout/            # CheckoutWizard (locale), ContactStep (<form>), OrderConfirmationView
│   │   ├── layout/              # Header, Footer, ErrorBoundary
│   │   └── profile/             # DocumentVaultView (button dropzone, error states)
│   ├── features/partnerships/   # submitInquiry.ts, InquiryForm.tsx
│   ├── hooks/useLanguage.ts     # Move i18n.changeLanguage into useEffect (CRIT-13)
│   ├── locales/{en,ar}/         # +29 missing i18n keys (CRIT-14)
│   ├── pages/
│   │   ├── OrderStatusPage.tsx          # NEW: /:lang/orders/:orderNumber (CRIT-08)
│   │   ├── ConfirmEmailChangePage.tsx   # NEW: /:lang/confirm-email-change (CRIT-08)
│   │   ├── ProfilePage.tsx              # isLoading guard + WAI-ARIA tabs
│   │   ├── VerifyEmailPage.tsx          # StrictMode useRef guard (CRIT-16)
│   │   ├── contact/ContactPage.tsx      # All 6 field errors + category states
│   │   └── auth/{Login,Register}Page.tsx # Safe returnTo validation + error display
│   ├── routes/index.tsx         # Fixed LanguageLayout hooks + React.lazy route splitting
│   └── App.tsx                  # ErrorBoundary wrapper, remove @sentry/react
├── tests/unit/i18n-audit.test.ts # Static t('...') key verifier across src/
├── nginx.conf                   # Frontend server Nginx config (add_header HSTS/CSP fix, CRIT-09)
├── Dockerfile                   # Hardened frontend static image (HIGH-13)
├── eslint.config.js             # NEW: ESLint flat config for CI (HIGH-13)
├── .dockerignore                # NEW (HIGH-13)
└── package.json                 # Add eslint, "lint", "typecheck" scripts (HIGH-13)

docker/
├── nginx/
│   ├── entrypoint.sh            # envsubst ${ADMIN_URL_PATH} (CRIT-10)
│   ├── nginx.conf.template      # Port 80 301, 6M body, /static/, preview location, rate limits, hardening/gzip/HTTP 1.1
│   └── snippets/security-headers.conf # NEW: Shared HSTS/CSP/XFO/XCTO snippet (CRIT-09)
└── pgbouncer/
    ├── pgbouncer.ini            # scram-sha-256, least privilege, no wildcard * DB (HIGH-07)
    └── userlist.txt             # Untracked from git; provisioned host-side with SCRAM hashes (HIGH-07)

scripts/
├── backup-db.sh                 # Real pg_dump + age encryption + rsync/SSH off-volume (CRIT-12)
├── restore-db.sh                # age decrypt + psql ON_ERROR_STOP=1 + TABLE_COUNT > 0 (CRIT-12)
└── init-letsencrypt.sh          # Working certbot + shared ACME/cert volumes (HIGH-13)

docker-compose.yml               # 7-container backend stack (celery_beat, Redis auth, /static/ vol, security_opt)
.env.example                     # Updated with BACKEND_URL, ADMIN_URL_PATH, Redis/CSRF/DR vars
.github/workflows/ci.yml         # Fixed lint, typecheck, build, pytest, security scans (HIGH-13)
.specify/memory/constitution.md  # Principle III v2.2.0 amendment for guest checkout (FR-016, ratified)
Docs/analysis/                   # Synced openapi.yaml & SDD.md (MED-08)
```

**Structure Decision**: Retain the existing two-server monorepo layout (`backend/` modular monolith + `frontend/` React SPA + `docker/` + `scripts/`), removing dead directories (`backend/core/`, `backend/*/infrastructure/migrations/`, duplicate frontend tests) as part of Phase 4 hygiene.

### Deployment & Cutover Notes

- **Phase 3 Celery Queue Drain**: Drain in-flight plaintext authentication tasks from Redis before deploying Fernet-encrypted Celery task payloads (no transitional dual-read code).
- **Phase 3 PgBouncer SCRAM Provisioning**: Provision host-side `docker/pgbouncer/userlist.txt` with `scram-sha-256` hashes prior to restarting PgBouncer.
- **Coordinated Restarts**: Restart `django`, `celery_worker`, `celery_beat`, and `redis` together when enabling Redis `--requirepass`, and coordinate operator/VPN allowlist updates when changing `ADMIN_URL_PATH`.

## Complexity Tracking

| Violation / Exception | Why Needed | Simpler Alternative Rejected Because |
| --- | --- | --- |
| **Constitution Principle III Amendment (`v2.1.0 -> v2.2.0`, Resolved)** — Permitting Guest Checkout (`FR-016`) | Stakeholder explicitly decided to retain guest checkout conversion flow while enforcing tab-scoped `sessionStorage` token persistence, `X-Guest-Order-Token` header-only transport, and uniform `404` masking. | Removing guest checkout would hurt prospective student conversion and discard working `specs/007` checkout UX; leaving it unamended violates Governance. |
| **Dedicated `celery_beat` Container (Resolved in Constitution `v2.2.0`)** (7th backend container in Compose alongside existing 6) | Embedding `--beat` inside `celery_worker` causes duplicate periodic job execution (`reconcile_pending_orders`, `cleanup_expired_sessions_task`) if worker replicas scale above 1 (`HIGH-18`). | Keeping `--beat` in `celery_worker` risks duplicate payment reconciliations and race conditions in production; a lightweight separate beat service stays within the same single-backend-server Compose topology. |
