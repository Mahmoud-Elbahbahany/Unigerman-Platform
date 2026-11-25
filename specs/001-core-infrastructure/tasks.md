# Tasks: Core Infrastructure, Docker Compose Topology & PostgreSQL Persistence Layer

**Input**: Design documents from `specs/001-core-infrastructure/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/health-check.json`, `quickstart.md`)  
**Prerequisites**: `plan.md` (complete), `spec.md` (complete), `research.md` (complete), `data-model.md` (complete), `contracts/` (complete)  

## Format: `- [ ] [ID] [P?] [Story?] Description with file path`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Maps task to user story from `spec.md` (`[US1]`, `[US2]`, `[US3]`, `[US4]`)
- Every task includes an explicit, actionable description and target file path

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Repository layout initialization, runtime dependency definitions, and development toolchain setup.

- [X] T001 Create project directory skeleton and configuration templates in `docker-compose.yml`, `.env.example`, and `docker-compose.override.yml.example`
- [X] T002 [P] Define backend runtime dependencies pinned to Python 3.15.2 and Django 6.1.3 in `backend/requirements.txt`
- [X] T003 [P] Configure Python linting, formatting, and import rules via Ruff in `backend/pyproject.toml`
- [X] T004 [P] Configure GitHub Actions CI workflow for Ruff linting and pytest test execution in `.github/workflows/ci.yml`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core application foundation, logging, error storage, and settings management that MUST be complete before ANY user story can proceed.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T005 Initialize Django project configuration with environment variable loading, `DEBUG=False` default, Argon2 password hasher, database session backend, and CORS allowlisting in `backend/config/settings.py`
- [X] T006 [P] Configure Django WSGI, ASGI, and root URL routing in `backend/config/wsgi.py`, `backend/config/asgi.py`, and `backend/config/urls.py`
- [X] T007 [P] Configure Celery application initialization with Redis message broker in `backend/config/celery.py`
- [X] T008 [P] Implement structured JSON logging handler with PII and secret scrubbing in `backend/common/logging.py` and test verification in `backend/tests/test_logging.py`
- [X] T009 Implement `ApplicationErrorLog` model citing `data-model.md` (`ApplicationErrorLog.timestamp`, `ApplicationErrorLog.level`, `ApplicationErrorLog.logger_name`, `ApplicationErrorLog.message`, `ApplicationErrorLog.context_data`) in `backend/common/models.py`
- [X] T010 Create and apply initial Django migrations for common foundational models in `backend/common/migrations/0001_initial.py`
- [X] T011 Register `ApplicationErrorLog` in Django Admin with read-only views for staff auditing in `backend/common/admin.py`

**Checkpoint**: Foundation ready — user story implementation can now begin.

---

## Phase 3: User Story 1 - Local & Production Environment Parity (Priority: P1) 🎯 MVP

**Goal**: Provision a reproducible 6-container Docker Compose configuration (`nginx`, `django`, `celery_worker`, `pgbouncer`, `postgres`, `redis`) ensuring identical runtime behavior across development, staging VPS, and production VPS without configuration drift.

**Independent Test**: Deploy via `docker compose up -d --build`. Verify that all 6 containers achieve `healthy` status within 45 seconds, Nginx redirects port 80 to HTTPS with security headers, and `/api/health/` returns HTTP 200 with database connectivity and Redis ping confirmation in < 20ms.

### Tests for User Story 1

- [X] T012 [P] [US1] Create automated contract and health endpoint test in `backend/tests/test_health.py`

### Implementation for User Story 1

- [X] T013 [P] [US1] Create PostgreSQL Alpine initialization script and database setup in `docker/postgres/init.sql`
- [X] T014 [P] [US1] Create PgBouncer Dockerfile and transaction-mode pooling configuration on port 6432 in `docker/pgbouncer/Dockerfile`, `docker/pgbouncer/pgbouncer.ini`, and `docker/pgbouncer/userlist.txt`
- [X] T015 [P] [US1] Create Django Gunicorn container configuration with non-root user in `backend/Dockerfile`
- [X] T016 [P] [US1] Create Nginx reverse proxy Dockerfile and configuration with TLS termination, security headers (`HSTS`, `CSP`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`), and `/api/` routing in `docker/nginx/Dockerfile` and `docker/nginx/nginx.conf`
- [X] T017 [US1] Configure coordinated 6-service Docker Compose topology (`nginx`, `django`, `celery_worker`, `pgbouncer`, `postgres`, `redis`) with healthchecks in `docker-compose.yml`
- [X] T018 [US1] Implement `/api/health/` view and serializer conforming to `contracts/health-check.json` validating PgBouncer and Redis connectivity in `backend/common/views.py` and `backend/common/serializers.py`

**Checkpoint**: User Story 1 is fully functional and testable independently as the standalone MVP.

---

## Phase 4: User Story 2 - Exact Fixed-Scale Monetary Persistence (Priority: P1)

**Goal**: Ensure all currency values are strictly stored as `NUMERIC(10, 2)` and serialized as decimal strings so that Egyptian Pounds (EGP) and piasters are never lost or corrupted by binary floating-point math.

**Independent Test**: Run database migration tests creating products and orders with varying decimal amounts (e.g. `450.50`, `32800.75`). Query PostgreSQL system catalogs to verify column data types are `numeric(10, 2)`. Validate that the ORM and serializers never coerce values into floating-point numbers.

### Tests for User Story 2

- [X] T019 [P] [US2] Create unit and schema migration tests for monetary scale and precision in `backend/tests/test_money.py`

### Implementation for User Story 2

- [X] T020 [US2] Implement `MonetaryFieldMixin` citing `data-model.md` (`MonetaryFieldMixin.amount` as `DecimalField(max_digits=10, decimal_places=2)`) in `backend/common/models.py`
- [X] T021 [US2] Implement DRF decimal serializer field ensuring string serialization for currency values in `backend/common/serializers.py`

**Checkpoint**: User Stories 1 and 2 are fully functional and testable independently.

---

## Phase 5: User Story 3 - Secure Binary Document Persistence (`bytea`) (Priority: P2)

**Goal**: Store student verification documents (passports, certificates, transcripts) securely inside PostgreSQL `bytea` columns with 5 MB size caps and magic byte validation, eliminating external cloud object storage.

**Independent Test**: Attempt an upload of a 6 MB PDF and verify rejection by Nginx with HTTP 413. Attempt an upload of a 2 MB valid JPEG/PDF and verify insertion into `common_document_vault` `file_data` `bytea`. Attempt upload of SVG, HTML, or executable and verify rejection with HTTP 400.

### Tests for User Story 3

- [X] T022 [P] [US3] Create unit and integration tests for document validation, 5 MB caps, and magic byte checks in `backend/tests/test_vault.py`

### Implementation for User Story 3

- [X] T023 [US3] Implement `DocumentVaultRecord` model citing `data-model.md` (`DocumentVaultRecord.file_data`, `DocumentVaultRecord.file_size_bytes`, `DocumentVaultRecord.mime_type`, `DocumentVaultRecord.document_type`, `DocumentVaultRecord.student_id`) with check constraints in `backend/common/models.py`
- [X] T024 [US3] Create and apply migration for `DocumentVaultRecord` with `chk_doc_vault_size` and `chk_doc_vault_mime` constraints in `backend/common/migrations/0002_document_vault.py`
- [X] T025 [US3] Implement document validation utility verifying magic bytes for JPEG, PNG, and PDF (rejecting SVG, HTML, executables) in `backend/common/validators.py`
- [X] T026 [US3] Register `DocumentVaultRecord` in Django Admin with metadata display and secure download action in `backend/common/admin.py`

**Checkpoint**: User Stories 1, 2, and 3 are fully functional and testable independently.

---

## Phase 6: User Story 4 - Disaster Recovery & Backup Assurance (Priority: P3)

**Goal**: Automated daily PostgreSQL database backups and a documented restore drill, bounding catastrophic data loss to RPO < 24 hours and RTO < 2 hours.

**Independent Test**: Execute the automated backup script. Verify that a compressed SQL dump is generated with timestamp in `Africa/Cairo`, copied to an isolated backup directory, and successfully restored into a test database container in < 15 minutes.

### Tests for User Story 4

- [X] T027 [P] [US4] Create automated test for backup generation and retention pruning in `backend/tests/test_backup.py`

### Implementation for User Story 4

- [X] T028 [US4] Implement automated off-volume PostgreSQL backup script with gzip compression and 30-day retention in `Africa/Cairo` timezone in `scripts/backup-db.sh`
- [X] T029 [US4] Implement database restore drill script with table verification and integrity checks in `scripts/restore-db.sh`

**Checkpoint**: All user stories are fully implemented and verifiable.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Environmental hardening, helper scripts, and end-to-end quickstart validation.

- [X] T030 [P] Create Let's Encrypt TLS certificate provisioning helper in `scripts/init-letsencrypt.sh`
- [X] T031 [P] Configure development override volume mounts and port mappings in `docker-compose.override.yml.example`
- [X] T032 Execute end-to-end quickstart validation scenarios matching `specs/001-core-infrastructure/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately.
- **Foundational (Phase 2)**: Depends on Phase 1 completion — **BLOCKS** all user stories.
- **User Stories (Phase 3+)**: All depend on Phase 2 completion:
  - User Story 1 (P1 - MVP): Depends on Phase 2.
  - User Story 2 (P1): Depends on Phase 2; can execute in parallel with or after US1.
  - User Story 3 (P2): Depends on Phase 2; can execute in parallel with or after US1/US2.
  - User Story 4 (P3): Depends on Phase 2; can execute in parallel with or after US1.
- **Polish (Phase 7)**: Depends on completion of all user story phases.

### Parallel Opportunities

- Within **Phase 1**: T002, T003, T004 can run in parallel once T001 creates directories.
- Within **Phase 2**: T006, T007, T008 can run in parallel after T005 initializes settings.
- Within **User Story 1**: T012, T013, T014, T015, T016 can all run in parallel before T017 assembles `docker-compose.yml`.
- Across Stories: Once Phase 2 completes, US1 (Docker topology), US2 (Monetary field mixin), US3 (Document vault), and US4 (Backup scripts) can be implemented independently by separate developers.

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete **Phase 1: Setup** (T001–T004).
2. Complete **Phase 2: Foundational** (T005–T011).
3. Complete **Phase 3: User Story 1** (T012–T018).
4. **STOP and VALIDATE**: Boot `docker compose up -d --build` and verify `/api/health/` responds with HTTP 200 in < 20ms.

### Incremental Delivery

1. Setup + Foundation → Core Django app running with PostgreSQL error logging.
2. User Story 1 → 6-service Docker Compose topology healthy (MVP).
3. User Story 2 → Monetary precision (`numeric(10, 2)`) verified for financial safety.
4. User Story 3 → Binary document vault (`bytea`) with 5 MB cap operational.
5. User Story 4 → Automated daily backup and restore drill operational.
6. Polish → Let's Encrypt TLS helper and quickstart validation suite executed.

---

## Phase 8: Convergence

**Purpose**: Close implementation and specification gaps identified during drift review.

- [X] T033 Implement staff IP allowlist middleware restricting access to ADMIN_URL_PATH in `backend/common/middleware.py` and `backend/tests/test_admin_access.py` per FR-004 (partial)
- [X] T034 Add frontend quality gates (ESLint strict and Vitest) to GitHub Actions workflow in `.github/workflows/ci.yml` per FR-017 (partial)
- [X] T035 Align container test path and PostgreSQL role unigerman_app in `specs/001-core-infrastructure/quickstart.md` per plan: operations (partial)
- [X] T036 Synchronize HealthStatus DTO schema with flat boolean contract in `specs/001-core-infrastructure/data-model.md` per FR-005 (partial)

