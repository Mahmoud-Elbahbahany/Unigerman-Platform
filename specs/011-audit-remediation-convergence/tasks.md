# Tasks: Platform Audit Remediation & Convergence

**Input**: Design documents from `/specs/011-audit-remediation-convergence/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/api-contracts.md`, `quickstart.md`

**Organization**: Tasks are grouped by user story (mapping 1:1 to Phases 0–4 of the converged remediation roadmap) so each story is independently implementable and testable.

## Format: `[ID] [P?] [Story?] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Maps to User Stories in `spec.md` (`US1`–`US5`); omitted for Setup, Foundational, and Polish phases
- Exact file paths are included in every task description

---

## Phase 1: Setup (Governance & Test Harness Prerequisites)

**Purpose**: Establish constitutional governance alignment and repair automated test/lint harnesses so every remediation phase can be verified cleanly.

- [x] T001 Amend `.specify/memory/constitution.md` (`v2.1.0` → `v2.2.0`) Principle III (guest checkout exception) and Principle V (7-service topology with dedicated `celery_beat`) with Sync Impact Report (`FR-016`, `MED-08`, `HIGH-18`)
- [X] T002 [P] Add `inquiries/tests` to `testpaths` in `backend/pyproject.toml` and decouple pure unit test fixtures from live Docker Postgres/Redis in `backend/tests/conftest.py` (`HIGH-13`)
- [X] T003 [P] Add ESLint configuration in `frontend/eslint.config.js` and add `"lint"` and `"typecheck"` scripts in `frontend/package.json` (`HIGH-13`)

---

## Phase 2: Foundational (Blocking Shared Infrastructure)

**Purpose**: Shared security, database pooling, and UI primitives required by multiple user stories.

**⚠️ CRITICAL**: Complete before starting User Story phases.

- [X] T004 Create centralized trusted-proxy client IP extractor `get_client_ip()` in `backend/common/ip.py` and configure `TRUSTED_PROXY_IPS` and `REST_FRAMEWORK["NUM_PROXIES"] = 1` in `backend/config/settings.py` (`HIGH-02`)
- [X] T005 [P] Configure PgBouncer transaction-pooling options (`DISABLE_SERVER_SIDE_CURSORS: True`, `OPTIONS: {"prepare_threshold": None}`) and define `BACKEND_URL` with non-DEBUG HTTPS fail-fast validation in `backend/config/settings.py` (`CRIT-04`, `CRIT-11`)
- [X] T006 [P] Create shared accessible `<Modal>` primitive (focus trap, Escape close, focus restoration, `aria-labelledby`) in `frontend/src/components/ui/Modal.tsx` (`HIGH-17`)

**Checkpoint**: Foundation ready — User Story phases can now proceed in priority order (or in parallel across backend/frontend/infra tracks).

---

## Phase 3: User Story 1 — Emergency Security & Runtime Blocker Closure (Priority: P1) 🎯 MVP

**Goal**: Close all critical authentication/admin security holes, restore Celery auth task discovery, fix Paymob checkout atomicity/callbacks/reconciliation, and replace mock DR backup/restore scripts.

**Independent Test**: Verify unconfirmed staff 2FA blocking, non-superadmin privilege isolation, open-redirect and IP-spoof rejection, Celery auth task registration, Paymob out-of-atomic checkout and reconciliation, and encrypted `age` backup/restore drill per `quickstart.md` Phase 0 Gate.

- [X] T007 [P] [US1] Restrict `StaffOTPAdminSite.has_permission()` to allow unconfirmed staff only on `totp_setup` and `logout` (redirecting all other views to `totp_setup`) in `backend/authentication/infrastructure/admin_site.py` and reject `is_staff`/`is_superuser` logins in `LoginStudentUseCase` in `backend/authentication/application/use_cases.py` (`CRIT-01`)
- [X] T008 [P] [US1] Override `UserDossierAdmin.get_readonly_fields()` in `backend/authentication/infrastructure/admin.py` to enforce read-only protection for non-superadmins on `User.is_staff`, `User.is_superuser`, `User.is_totp_enabled`, `User.groups`, and `User.user_permissions` (per `data-model.md`) and block editing/deleting superuser records (`CRIT-02`)
- [X] T009 [P] [US1] Validate admin `?next=` redirects with `url_has_allowed_host_and_scheme()` in `backend/authentication/infrastructure/admin_site.py` and validate SPA `?returnTo=` as same-origin relative paths in `frontend/src/pages/auth/LoginPage.tsx` and `frontend/src/pages/auth/RegisterPage.tsx` (`HIGH-01`)
- [X] T010 [P] [US1] Replace ad-hoc header IP parsing with `common.ip.get_client_ip()` across `backend/authentication/infrastructure/views.py`, `backend/authentication/infrastructure/middleware.py`, `backend/authentication/infrastructure/admin_site.py`, `backend/authentication/infrastructure/audit.py`, and `backend/inquiries/infrastructure/rate_limit.py` (`HIGH-02`)
- [X] T011 [P] [US1] Create `backend/authentication/tasks.py` re-exporting all 4 authentication tasks from `authentication.infrastructure.tasks` and schedule `cleanup_expired_sessions_task` daily in `CELERY_BEAT_SCHEDULE` in `backend/config/settings.py` (`CRIT-03`)
- [X] T012 [US1] Refactor `CheckoutService.process_checkout()` in `backend/orders/application/checkout_service.py` to commit `Order` and `OrderItem` in a short `transaction.atomic()` block before calling `PaymobGateway.create_intention()` outside the transaction with a pooled `requests.Session` and `(3, 7)` timeout, persisting `Order.payment_intention_id` (per `data-model.md`) in a follow-up `.update()` or marking the order `Failed` on timeout/failure before returning `502`/`503` (EGM `M-09`, `CRIT-06`)
- [X] T013 [US1] Update `PaymobGateway` in `backend/orders/infrastructure/gateways/paymob.py` and `reconcile_pending_orders` in `backend/orders/infrastructure/tasks.py` to use `BACKEND_URL`, `Order.locale` (per `data-model.md`) in `redirection_url`, `self.base_url` for `checkout_url`, expire `Pending_Payment` orders with `payment_intention_id IS NULL` past a short TTL without calling Paymob (EGM `M-09`), and query Paymob's intention/order inquiry API verifying `EGP` and `amount_cents` (`CRIT-04`, `CRIT-05`)
- [X] T014 [P] [US1] Rewrite `scripts/backup-db.sh` and `scripts/restore-db.sh` to remove mock/skip fallbacks (`set -euo pipefail`, `exit 1` on error), enforce `umask 077`, encrypt dumps with `age` (`AGE_PUBLIC_KEY`), sync off-volume via configurable `rsync`/SSH (`BACKUP_REMOTE_DEST`, failing loudly if unset in production), prune only after verified sync, and verify `psql -v ON_ERROR_STOP=1` + `TABLE_COUNT > 0` (`CRIT-12`, `FR-020`)
- [X] T015 [P] [US1] Add Phase 0 security & runtime regression tests (TOTP bypass, `is_superuser` escalation, open redirects, IP spoofing, Celery auth task registration, Paymob out-of-atomic checkout, reconciliation) in `backend/tests/integration/test_phase0_security_runtime.py`

**Checkpoint**: User Story 1 (MVP) complete and independently verified against Phase 0 Gate.

---

## Phase 4: User Story 2 — End-to-End Customer, Document & Admin Journey Restoration (Priority: P2)

**Goal**: Restore broken end-to-end flows behind production Nginx (partnership leads, Paymob return & email-change SPA routes, 5 MB document upload/magic-byte/sandbox preview, localized checkout receipts, and styled/deferred Django Admin).

**Independent Test**: Execute all journeys through Nginx: `POST /api/v1/leads/`, English checkout → Paymob redirect → `/:lang/orders/:orderNumber`, `/:lang/confirm-email-change`, 5 MB JPEG/PNG/PDF upload & sandboxed preview, and Django Admin `/<ADMIN_URL_PATH>/` with `/static/` per `quickstart.md` Phase 1 Gate.

- [X] T016 [P] [US2] Fix explicit `name=` on `Inquiry.Meta.indexes` (per `data-model.md`, `MED-07`) in `backend/inquiries/infrastructure/models.py` first so migrations stay clean, then create `InstitutionalLead` domain entity, Django model, migration, repository, and `SubmitInstitutionalLeadUseCase` enforcing `InstitutionalLead.id`, `InstitutionalLead.kind`, `InstitutionalLead.institution`, `InstitutionalLead.role`, `InstitutionalLead.audience`, `InstitutionalLead.intent`, `InstitutionalLead.locale`, `InstitutionalLead.client_ip`, and `InstitutionalLead.created_at` (per `data-model.md`) in `backend/inquiries/domain/entities.py`, `backend/inquiries/infrastructure/models.py`, `backend/inquiries/migrations/`, and `backend/inquiries/application/submit_lead.py` (`CRIT-07`, `FR-023`)
- [X] T017 [US2] Implement rate-limited `POST /api/v1/leads/` view, serializer, URL registration, and post-commit Celery staff-notification task (per `contracts/api-contracts.md`) in `backend/inquiries/infrastructure/api.py`, `backend/inquiries/urls.py`, `backend/config/urls.py`, and `backend/inquiries/infrastructure/tasks.py` (`CRIT-07`)
- [X] T018 [P] [US2] Create `OrderStatusPage` (`/:lang/orders/:orderNumber` polling order detail with tab-scoped `sessionStorage` `X-Guest-Order-Token`, POST retry for `Pending_Payment` without `window.location.href` to `/pay/`, and fresh-checkout CTA for terminal `Failed`) and `ConfirmEmailChangePage` (`/:lang/confirm-email-change` and `/confirm-email-change`) in `frontend/src/pages/OrderStatusPage.tsx`, `frontend/src/pages/ConfirmEmailChangePage.tsx`, `frontend/src/components/checkout/OrderConfirmationView.tsx`, and `frontend/src/routes/index.tsx` (`CRIT-08`, `FR-016`, `FR-024`)
- [X] T019 [P] [US2] Pass active `locale` (`Order.locale` per `data-model.md`) in `frontend/src/components/checkout/CheckoutWizard.tsx` and remove duplicate disabled submit button/placeholder text and disable decrement at `quantity <= 1` in `frontend/src/components/cart/CheckoutSummary.tsx` (`HIGH-14`)
- [X] T020 [P] [US2] Create shared `docker/nginx/snippets/security-headers.conf`, enforce port-80 `301` HTTPS redirect (exempting `/.well-known/acme-challenge/` and `/api/health/`), raise `client_max_body_size` to `6M`, template `${ADMIN_URL_PATH}` via `envsubst` in `docker/nginx/entrypoint.sh` and `docker/nginx/nginx.conf.template`, and fix `add_header` override drops in `frontend/nginx.conf` (`CRIT-09`, `CRIT-10`, `HIGH-05`)
- [X] T021 [P] [US2] Fix offset-0 magic-byte validation + Pillow `MAX_IMAGE_PIXELS` check in `backend/common/validators.py`, validate 5 MB `file_obj.size` before `.read()` for `DocumentVaultRecord.file_data` (per `data-model.md`), sanitize filenames via `FileResponse`, and set `@xframe_options_sameorigin` + `CSP: sandbox; default-src 'none'` on preview in `backend/authentication/infrastructure/views.py`, `backend/common/admin.py`, `docker/nginx/nginx.conf.template`, and add `sandbox` attribute to the preview `<iframe>` in `frontend/src/components/profile/DocumentVaultView.tsx` (`HIGH-04`, `HIGH-06`)
- [X] T022 [P] [US2] Configure `collectstatic` and Nginx `/static/` serving in `backend/Dockerfile` and `docker-compose.yml`, defer `DocumentVaultRecord.file_data` and `Product.image_data` (per `data-model.md`) with `list_select_related` in `backend/common/admin.py` and `backend/catalog/infrastructure/admin.py`, and move order-status validation into `ModelForm.clean()` in `backend/orders/infrastructure/admin.py` (`HIGH-12`)
- [X] T023 [P] [US2] Add Phase 1 integration tests for `POST /api/v1/leads/`, 5 MB magic-byte/preview headers, checkout `locale`, and admin deferred querysets in `backend/inquiries/tests/test_leads.py` and `backend/tests/integration/test_phase1_e2e_journeys.py`

**Checkpoint**: User Story 2 complete — all core user journeys work E2E behind Nginx.

---

## Phase 5: User Story 3 — Bilingual UX Correctness, Accessibility & Quality Gates (Priority: P3)

**Goal**: Eliminate React runtime/hook bugs, complete all 29 missing EN/AR i18n keys, fix broken forms/navigation/Tailwind v3 utilities, resolve critical accessibility barriers, and restore green CI gates.

**Independent Test**: Run `npm run lint`, `npm run typecheck`, `npm run test:i18n`, `npm run test:run`, `npm run build`, and verify keyboard/375 px/1280 px flows per `quickstart.md` Phase 2 Gate.

- [X] T024 [P] [US3] Fix React Rules of Hooks in `LanguageLayout` in `frontend/src/routes/index.tsx`, move `i18n.changeLanguage()` into `useEffect` in `frontend/src/hooks/useLanguage.ts`, and guard `VerifyEmailPage` against `StrictMode` double-POST with `useRef` + cleanup flag in `frontend/src/pages/VerifyEmailPage.tsx` (`CRIT-13`, `CRIT-16`)
- [X] T025 [P] [US3] Add all 29 missing translation keys to `frontend/src/locales/en/translation.json` and `frontend/src/locales/ar/translation.json`, and extend `frontend/tests/unit/i18n-audit.test.ts` to statically verify every `t('...')` call across `frontend/src/` (`CRIT-14`)
- [X] T026 [P] [US3] Render `role="alert"` errors for all 6 fields plus category loading/error states in `frontend/src/pages/contact/ContactPage.tsx`, persist optional `phone` in `frontend/src/types/auth.ts` (`registerSchema`) and `frontend/src/components/auth/RegisterModal.tsx`, and render a loading skeleton while `isLoading` in `frontend/src/pages/ProfilePage.tsx` (`CRIT-15`)
- [X] T027 [P] [US3] Replace invalid Tailwind v4 classes (`aspect-16/9`, `aspect-4/3`, `shadow-xs`, `shadow-2xs`, `backdrop-blur-xs`, `scale-102`, `animate-in`, `text-brand-danger`) with valid Tailwind v3.4.17 classes across `frontend/src/components/` and `frontend/src/pages/` (verified via repo-wide grep) (`HIGH-15`)
- [X] T028 [P] [US3] Move `VerificationBanner` inside the fixed header container with error alert on failure in `frontend/src/components/layout/Header.tsx` and `frontend/src/components/auth/VerificationBanner.tsx`, fix broken catalog/footer/fragment links in `frontend/src/pages/ProductDetailPage.tsx`, `frontend/src/components/checkout/OrderConfirmationView.tsx`, `frontend/src/components/layout/Footer.tsx`, and `frontend/src/features/services/sections.ts` (`#study`, `#business`, `#events`), and clear both category and `?search=` on empty-state reset in `frontend/src/pages/CatalogPage.tsx` (`HIGH-16`)
- [X] T029 [US3] Adopt shared `<Modal>` primitive (`T006`) across auth/vault/checkout modals, stabilize `CartDrawer` focus in `frontend/src/components/cart/CartDrawer.tsx`, remove nested `<main>` landmarks, convert vault dropzone to keyboard-operable `<button>` with error states in `frontend/src/components/profile/DocumentVaultView.tsx`, and wrap checkout steps in `<form onSubmit>` with localized Zod errors in `frontend/src/components/checkout/ContactStep.tsx`, `frontend/src/components/checkout/BillingStep.tsx`, and `frontend/src/schemas/checkoutSchema.ts` (`HIGH-17`)
- [X] T030 [P] [US3] Fix `.github/workflows/ci.yml` (`npm run lint`, `npm run typecheck`, `npm run build`, `pip-audit`, `npm audit`, full `pytest`, aligned Node version matching `frontend/Dockerfile`), add `backend/.dockerignore` and `frontend/.dockerignore`, and wire `certbot` + shared ACME/cert volumes in `scripts/init-letsencrypt.sh` (`HIGH-13`)

**Checkpoint**: User Story 3 complete — bilingual UX, accessibility, and CI gates are green.

---

## Phase 6: User Story 4 — Concurrency Safety, Rate Limiting & Operational Hardening (Priority: P4)

**Goal**: Harden rate limits (with tiered Redis-outage behavior), secrets/PgBouncer/Redis security, concurrent order/account/quota mutations, webhook validation with terminal `FAILED` state, two-server cookie/CSRF parity, cache invalidation, and container security.

**Independent Test**: Run `makemigrations --check --dry-run`, `ruff check`, and full `pytest` including concurrency, tiered outage, webhook, and cross-domain CSRF tests per `quickstart.md` Phase 3 Gate.

- [X] T031 [P] [US4] Apply DRF `ScopedRateThrottle` across auth, account, checkout, and payment-retry endpoints in `backend/authentication/infrastructure/views.py` and `backend/orders/infrastructure/views.py`, enforce `StaffTOTPRateLimiter` in `backend/authentication/infrastructure/admin_views.py`, add Nginx `limit_req_zone`/`limit_conn_zone` in `docker/nginx/nginx.conf.template`, implement tiered cache-outage behavior (503 fail-closed on auth/2FA, bounded in-memory fallback on public inquiry/checkout) in `backend/authentication/infrastructure/rate_limiters.py`, and eliminate double Argon2 on failed staff TOTP in `backend/authentication/infrastructure/admin_site.py` (`HIGH-03`, `MED-04`, `FR-005`)
- [X] T032 [P] [US4] Enforce non-DEBUG `ImproperlyConfigured` checks for missing `DJANGO_SECRET_KEY`/`POSTGRES_PASSWORD` in `backend/config/settings.py`, remove `:-test_password` fallback in `docker/pgbouncer/entrypoint.sh`, untrack `docker/pgbouncer/userlist.txt` and harden `docker/pgbouncer/pgbouncer.ini` (`scram-sha-256`, remove `*` DB and `unigerman_app` from `admin_users`), and enable Redis `--requirepass`, `maxmemory`, singleton `ConnectionPool` (`socket_timeout=2`), and Fernet-encrypted auth email task payloads with `ignore_result=True` in `docker-compose.yml`, `backend/authentication/infrastructure/rate_limiters.py`, and `backend/authentication/infrastructure/tasks.py` (`HIGH-07`, `HIGH-08`)
- [X] T033 [P] [US4] Wrap staff cancel/refund, auth token/email-change/registration, and document quota checks in `transaction.atomic()` + `select_for_update()`, dispatch Celery tasks via `transaction.on_commit()`, catch `IntegrityError`, and pass `(current_count, self.MAX_QUOTA)` to `DocumentQuotaExceededError` in `backend/orders/application/refund_service.py`, `backend/authentication/application/use_cases.py`, and `backend/authentication/infrastructure/repositories.py` (`HIGH-09`)
- [X] T034 [P] [US4] Enforce `items` `max_length=20`, aggregate duplicate product IDs enforcing `OrderItem.quantity` `<= 10` (per `data-model.md`), and assign `Order.order_number` (per `data-model.md`) via `OrderNumberGenerator.assign_and_save()` in `backend/orders/infrastructure/serializers.py` and `backend/orders/application/checkout_service.py` (`HIGH-10`, `LOW-05`)
- [X] T035 [P] [US4] Harden Paymob webhook handling (reject missing/unparseable/>24h `created_at` normalizing naive UTC, handle `pending=True` without failing order, verify `integration_id`, guard `isinstance(..., dict)`, standardize `PaymentTransaction.gateway_provider` per `data-model.md`, catch `IntegrityError` on `AMOUNT_MISMATCH`, enforce terminal `Failed` in `Order.status` per `data-model.md`, and log a high-severity `ApplicationErrorLog` alert if a late `Paid` webhook hits a terminal `Failed` order per EGM `M-08`) in `backend/orders/infrastructure/views.py`, `backend/orders/infrastructure/gateways/paymob.py`, `backend/orders/domain/state_machine.py`, and `backend/orders/application/payment_service.py` (`HIGH-11`, `FR-013`)
- [X] T036 [P] [US4] Configure `SECURE_PROXY_SSL_HEADER`, env-configurable `SameSite`/cookie domain, remove `localhost`/`127.0.0.1` from non-DEBUG `CORS_ALLOWED_ORIGINS`/`CSRF_TRUSTED_ORIGINS` defaults, and set `DEFAULT_PERMISSION_CLASSES = [IsAuthenticated]` in `backend/config/settings.py`; wire cross-domain CSRF token cache/fallback in `frontend/src/api/client.ts` using existing `GET /api/v1/auth/csrf/` (clearing/refetching on login/logout + single guarded `403` retry per EGM `M-10`); restrict guest order access to `X-Guest-Order-Token` header with uniform `404` masking across `OrderDetailView`, `OrderPaymentRetryView`, and `OrderCancelView` in `backend/orders/infrastructure/views.py` (`MED-01`, `MED-03`, `FR-016`, `FR-030`)
- [X] T037 [P] [US4] Enforce `validate_password()` on register/reset/change-password in `backend/authentication/application/`, preserve omitted `User.phone` (per `data-model.md`) on partial `PATCH /api/v1/profile/` and stop leaking exceptions in `ResendVerificationEmailView` in `backend/authentication/infrastructure/views.py`, harden `ContactView` non-string inputs and `Inquiry.email` (per `data-model.md`) in `backend/inquiries/infrastructure/api.py` and `backend/inquiries/application/submit_inquiry.py`, and switch catalog cache invalidation to versioned keys inside `transaction.on_commit()` in `backend/catalog/infrastructure/cache.py` and `backend/catalog/infrastructure/signals.py` (`MED-02`, `MED-05`, `MED-06`)
- [X] T038 [P] [US4] Harden containers and runtime configs (non-root Nginx/frontend, pinned base images, multi-stage Python build without `gcc`, pinned `backend/requirements.txt`, `cap_drop: [ALL]`, `no-new-privileges`, resource limits, `privkey.pem` `chmod 600`, Nginx `proxy_http_version 1.1` & `gzip on`, Postgres `pg_stat_statements` preload, PgBouncer stdout logging) across `docker-compose.yml`, `backend/Dockerfile`, `frontend/Dockerfile`, `docker/nginx/nginx.conf.template`, and `docker/pgbouncer/pgbouncer.ini` (`MED-12`)

**Checkpoint**: User Story 4 complete — concurrency, rate limiting, secrets, webhooks, and container hardening verified.

---

## Phase 7: User Story 5 — Architectural Convergence, Performance & Platform Hygiene (Priority: P5)

**Goal**: Enforce Clean Architecture module boundaries, unify correlated JSON logging & dedicated `celery_beat`, reduce initial frontend bundle `< 300 kB` with crash recovery, sync documentation/contracts, and delete dead/duplicate artifacts.

**Independent Test**: Verify `< 300 kB` entry JS bundle, zero cross-module ORM imports, `X-Request-ID` in logs and `ApplicationErrorLog`, complete `/sitemap.xml`, and clean dead-code/doc parity per `quickstart.md` Phase 4 Gate.

- [X] T039 [P] [US5] Introduce `CatalogProductReader` domain port to eliminate cross-module ORM imports and `catalog`↔`inquiries` cycles, remove inverted `common`→`authentication` and `orders`→`authentication` infrastructure imports (`common/middleware.py`, `common/admin.py`, `orders/application/refund_service.py`), and wire `PaymentGatewayFactory` across `CheckoutService`, `PaymentService`, `OrderPaymentRetryView`, `PaymobWebhookView`, and `reconcile_pending_orders` (`HIGH-18`)
- [X] T040 [P] [US5] Configure root structured JSON logger, unified `ContextVar` middleware (`request_id`, `client_ip`, `actor_id` reset in `finally` per EGM `N-02`) persisting `ApplicationErrorLog.request_id` (per `data-model.md`), autocommit JSON-safe `PostgreSQLLogHandler` with truncated external error bodies, and split `celery_beat` into a dedicated Compose service with task time limits and explicit retry backoff across `backend/common/middleware.py`, `backend/common/logging.py`, `backend/config/settings.py`, `backend/orders/infrastructure/tasks.py`, and `docker-compose.yml` (`HIGH-18`, `MED-07`, `LOW-04`)
- [X] T041 [P] [US5] Wrap `frontend/src/App.tsx` in a localized `ErrorBoundary`, lazy-load routes via `React.lazy` + `Suspense` in `frontend/src/routes/index.tsx`, remove unconditional `@sentry/react` from `frontend/package.json` and `frontend/src/`, and unify structured DRF/field error parsing across `frontend/src/api/client.ts`, `frontend/src/pages/auth/LoginPage.tsx`, `frontend/src/pages/auth/RegisterPage.tsx`, and `frontend/src/features/partnerships/InquiryForm.tsx` (`MED-09`, `MED-11`)
- [X] T042 [P] [US5] Fix remaining frontend UI/RTL/a11y/perf polish (`ProductDetailPage` category/state reset, double top padding, Header logout contrast & `:focus-visible`, >=44px touch targets, toast contrast, `.rtl-flip` conflict, `Card3D` rAF cleanup, `useCatalog` parallel fetch, WAI-ARIA tabs, honeypot `aria-hidden`, explicit transitions, design tokens, `any` removal, `<img>` dimensions, `?v=` cache-busting) across `frontend/src/` per the file inventory in `Docs/Specify-prompts/Audit/audit_report_remediation_converge.md` (`MED-10`, `LOW-06`)
- [X] T043 [P] [US5] Synchronize `Docs/analysis/openapi.yaml`, `.env.example`, `Docs/analysis/SDD.md`, and add `/en/courses`, `/ar/courses`, `/en/about`, `/ar/about` to `backend/inquiries/application/build_sitemap.py` (`MED-08`, `LOW-03`)
- [X] T044 [P] [US5] Delete dead/duplicate files (`backend/core/`, `backend/catalog/infrastructure/migrations/`, `backend/inquiries/infrastructure/migrations/`, `backend/inquiries/infrastructure/sitemap_view.py`, `backend/inquiries/infrastructure/sitemap_cache.py`, `backend/authentication/infrastructure/logging.py`, `backend/celerybeat-schedule` + `.gitignore`, duplicate frontend test files), remove redundant DB indexes, migrate `AuditLog` (per `data-model.md`) from `threading.local()` to `contextvars.ContextVar` with deduplication in `backend/authentication/infrastructure/audit.py`, add `rel="noopener noreferrer"` on admin preview links in `backend/authentication/infrastructure/admin.py` and `backend/common/admin.py`, clamp out-of-range catalog `?page=` in `backend/catalog/infrastructure/views.py`, and scope `StaffSessionIdleTimeoutMiddleware` + remove `"test" in SERVER_NAME` branch in `backend/orders/infrastructure/admin.py` (`LOW-01`, `LOW-02`, `LOW-04`, `LOW-05`)

**Checkpoint**: User Story 5 complete — Clean Architecture boundaries, `< 300 kB` initial bundle, correlated observability, and hygiene converged.

---

## Phase 8: Polish & Final Cross-Cutting Verification

**Purpose**: End-to-end release-readiness verification across all 5 phases.

- [X] T045 Execute full `specs/011-audit-remediation-convergence/quickstart.md` validation gates (`ruff check .`, `manage.py makemigrations --check --dry-run`, full `pytest`, `npm run lint`, `npm run typecheck`, `npm run test:i18n`, `npm run test:run`, `npm run build` verifying `< 300 kB` main chunk, and `age` DR backup/restore drill) and record results

---

## Dependencies & Execution Order

### Phase Dependencies
- **Phase 1 (Setup)** → **Phase 2 (Foundational)** → **Phases 3–7 (User Stories 1–5)** → **Phase 8 (Final Verification)**.
- **US1 (P1)** is the mandatory MVP release-blocker phase.
- **US2–US5** all depend on Phase 2 (`T004`–`T006`) and can run sequentially in priority order (`US1 → US2 → US3 → US4 → US5`) or in parallel across separate backend/frontend/infra tracks once Phase 2 completes.

### Parallel Opportunities
- **Phase 3 (US1)**: `T007`, `T008`, `T009`, `T010`, `T011`, `T014` touch independent files and can run concurrently; `T012` → `T013` are sequential on Paymob/Checkout; `T015` validates all of US1.
- **Phase 4 (US2)**: `T016` → `T017` (leads model then endpoint); `T018`, `T019`, `T020`, `T021`, `T022` can all execute in parallel.
- **Phase 5 (US3)**: `T024`, `T025`, `T026`, `T027`, `T028`, `T030` can run in parallel; `T029` uses `<Modal>` from `T006`.
- **Phase 6 (US4)**: `T031`–`T038` target distinct subsystems (throttling, PgBouncer/Redis, locking, checkout cap, webhook, CSRF/guest token, validators/cache, Docker) and parallelize cleanly.
- **Phase 7 (US5)**: `T039`–`T044` parallelize across backend ports, logging/beat, frontend perf, UI polish, docs/sitemap, and dead-code cleanup.

### Parallel Example: User Story 1
```bash
# Run independent Phase 0 security & infra fixes simultaneously:
T007 (StaffOTPAdminSite 2FA + public login staff block)
T008 (UserDossierAdmin privilege field lockdown)
T009 (Admin & SPA open redirect validation)
T011 (authentication/tasks.py + daily session cleanup beat)
T014 (age-encrypted backup-db.sh & restore-db.sh)
```

---

## Implementation Strategy

1. **MVP First (Phases 1–3 / US1)**: Close all emergency security & runtime blockers and pass Phase 0 Gate.
2. **Release Blocker Closure (Phases 4–5 / US2 + US3)**: Restore all broken E2E journeys behind Nginx, complete bilingual UX/a11y fixes, and achieve green CI gates.
3. **Production Hardening & Convergence (Phases 6–8 / US4 + US5 + Final Gate)**: Complete concurrency/rate-limit/container hardening, Clean Architecture ports, `< 300 kB` bundle optimization, and full `quickstart.md` sign-off.

---

## Phase 9: Convergence

- [X] T046 CRITICAL Create `docker/nginx/nginx.conf.template` (port-80 `301` HTTPS redirect, `client_max_body_size 6M`, `${ADMIN_URL_PATH}` templating, `include snippets/security-headers.conf;` in every HTTPS location, and sandboxed document-preview location) and fix `add_header` inheritance in `frontend/nginx.conf` per Constitution V, FR-017, FR-018, FR-021 (partial)
- [X] T047 CRITICAL Update `docker-compose.yml` to add Redis `--requirepass` and `maxmemory`, split `celery_beat` into a dedicated 7th backend service, wire `/static/` volume, and enforce `cap_drop: [ALL]`, `no-new-privileges`, and resource limits per Constitution V, FR-008, FR-033, FR-035 (missing)
- [X] T048 Enforce strictly terminal `Failed` order status in `backend/orders/application/payment_service.py:134` (remove `Order.Status.FAILED` from `PAID` transition, log high-severity `ApplicationErrorLog` alert on late `Paid` webhook for `Failed` order) and complete Paymob webhook timestamp/`pending`/`integration_id` checks per FR-013 (contradicts)
- [X] T049 Set `DEFAULT_PERMISSION_CLASSES = ["rest_framework.permissions.IsAuthenticated"]` in `backend/config/settings.py`, wire tiered Redis-outage rate-limiter behavior (`503` fail-closed on auth/2FA, bounded in-memory fallback on public inquiry/checkout) in `backend/authentication/infrastructure/rate_limiters.py`, and add cross-domain CSRF fallback in `frontend/src/api/client.ts` per FR-005, FR-030 (partial)
- [X] T050 Adopt `frontend/src/components/ui/Modal.tsx` in auth/vault/checkout modals and reduce initial frontend entry chunk (`frontend/dist/assets/index-*.js`, currently ~399 kB) below 300 kB via chunk splitting/lazy loading per FR-029, SC-007 (partial)
- [X] T051 Complete Clean Architecture `CatalogProductReader` port & `PaymentGatewayFactory` wiring (`backend/catalog/domain/`, `backend/orders/`), configure root JSON logger in `backend/config/settings.py`, and synchronize `Docs/analysis/openapi.yaml`, `.env.example`, and `Docs/analysis/SDD.md` per Constitution VII, FR-032, FR-033, FR-036 (partial)
