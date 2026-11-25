# Implementation Plan: Core Infrastructure, Docker Compose Topology & PostgreSQL Persistence Layer

**Branch**: `001-core-infrastructure` | **Date**: 2026-11-25 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/001-core-infrastructure/spec.md`

## Summary

Provision the 6-service Docker Compose topology (`nginx`, `django`, `celery_worker`, `pgbouncer`, `postgres`, `redis`) and Django 6.1.3 modular monolith with PostgreSQL 16+ persistence, PgBouncer transaction-mode connection pooling (port 6432), exact fixed-scale monetary storage (`NUMERIC(10, 2)`), binary document storage (`bytea` <= 5 MB), in-database structured error logging (per Constitution Principle V), automated daily off-volume backups in `Africa/Cairo` timezone, and GitHub Actions CI quality gates.

## Problem Statement

Deploying multi-tier web applications across heterogeneous environments frequently introduces deployment drift between local development machines and production VPS hosts. Additionally, standard floating-point types in financial calculations cause irreversible rounding and truncation errors, while external SaaS dependencies for logging and cloud storage introduce recurring operating costs, privacy exposures, and network failure vulnerabilities.

This feature establishes a reproducible, containerized local and production infrastructure baseline ensuring:
1. Identical runtime topology across local development, staging VPS, and production VPS without configuration drift.
2. Inviolable monetary storage precision down to 0.01 EGP.
3. Fully self-contained logging and document persistence without third-party cloud object storage or error SaaS dependencies.

## Goals & Non-Goals

### Goals
- **Topology Parity**: 6-container coordinated Docker Compose topology (`nginx`, `django`, `celery_worker`, `pgbouncer`, `postgres`, `redis`) executing identically on Linux VPS and development hosts.
- **Connection Pooling**: PgBouncer transaction pooling mode fronting PostgreSQL 16+ with prepared statement thresholds configured for compatibility.
- **Monetary Integrity**: `MonetaryFieldMixin` enforcing exact `NUMERIC(10, 2)` storage and DRF string serialization down to 0.01 EGP.
- **Self-Contained Telemetry**: In-database structured JSON error logging (`ApplicationErrorLog`) with PII scrubbing and automatic fallback to `sys.stderr`.
- **Protected Binary Storage**: PostgreSQL `bytea` storage for binary files <= 5 MB with magic byte validation (JPEG, PNG, PDF only; SVG/HTML/executables rejected) and deferred field loading.
- **Automated Retention**: Daily off-volume database backups in `Africa/Cairo` with 30-day retention and restore verification drill < 15 minutes.
- **Public Health Endpoint**: `/api/health/` returning strictly `status`, `database_connected`, and `redis_connected` with response P95 < 20ms under warm connections.

### Non-Goals
- **Frontend SPA Hosting**: Decoupled React Vite SPA hosting and UI development are excluded from this backend feature branch (per Constitution Principle II).
- **Public Document Upload/Download API**: Public student document upload endpoints and student account models are deferred to subsequent user management features (per `spec.md` FR-010, FR-011).
- **Third-Party SaaS Integrations**: External cloud object storage (S3, R2, MinIO) and hosted error monitoring SaaS (Sentry, GlitchTip) are strictly excluded.
- **Multi-Host Clustering**: Multi-node database replication, distributed Redis clustering, and cross-datacenter off-site transports are out of scope for this single-VPS milestone.

## Proposed Architecture

### Component Topology & Data Flow
```text
[ Client HTTP Request ]
         │
         ▼ (Port 80 HTTP -> 301 Redirect to 443 HTTPS / Plain HTTP in Local Dev)
┌─────────────────────────────────────────────────────────────┐
│ Nginx Reverse Proxy (Alpine)                                │
│ - TLS Termination (Let's Encrypt)                          │
│ - Security Headers (HSTS, CSP, nosniff, DENY)               │
│ - 5 MB Client Request Body Cap                              │
└──────────────────────────────┬──────────────────────────────┘
                               │ (Reverse Proxy / UNIX socket / Port 8000)
                               ▼
┌─────────────────────────────────────────────────────────────┐
│ Django Application Server (Gunicorn WSGI)                   │
│ - Health Check View (/api/health/)                          │
│ - In-Database PostgreSQLLogHandler (with stderr fallback)    │
│ - MonetaryFieldMixin & Document Validation Utilities        │
└──────────────┬──────────────────────────────┬───────────────┘
               │                              │
               │ (Port 6432 / Transaction)    │ (Port 6379 / RESP)
               ▼                              ▼
┌──────────────────────────────┐ ┌────────────────────────────┐
│ PgBouncer Connection Pooler  │ │ Redis 7+ Cache & Broker    │
│ - pool_mode = transaction    │ │ - Celery task queue broker │
│ - Port 6432                  │ │ - Cache-aside storage      │
└──────────────┬───────────────┘ └─────────────▲──────────────┘
               │                               │
               │ (Port 5432 / Internal)        │ (Task Execution)
               ▼                               │
┌──────────────────────────────┐ ┌─────────────┴──────────────┐
│ PostgreSQL 16+ Database      │ │ Celery Background Worker   │
│ - NUMERIC(10, 2) Currency    │ │ - Async task processing    │
│ - bytea Document Storage     │ │                            │
│ - ApplicationErrorLog Table  │ │                            │
└──────────────────────────────┘ └────────────────────────────┘
```

## Technical Context

**Language/Version**: Python 3.12+ LTS active container baseline (forward-compatible with Python 3.15 LTS specification)

**Primary Dependencies**: Django 6.1.3, Django REST Framework, Gunicorn WSGI, Celery, Redis 7+, PgBouncer, Nginx (Alpine), Argon2 password hasher, `django-cors-headers`

**Storage**: PostgreSQL 16+ Alpine (`NUMERIC(10, 2)` for currency, `bytea` for files <= 5 MB with deferred loading, relational metadata, structured JSON error logs), Redis 7+ Alpine (cache-aside storage & Celery broker queues)

**Testing**: `pytest` (API tests), `ruff` (linting/formatting) for backend repository scope. (Decoupled React SPA test tools `eslint` and `vitest` operate in the frontend repository)

**Target Platform**: Linux VPS (Ubuntu 24.04 LTS / Debian 12) via Docker Compose v2

**Project Type**: Clean Architecture Modular Monolith backend

**Performance Goals**: 
- `/api/health/` response P95 < 20ms under warm connections (latency > 20ms does not fail the health status)
- Docker Compose boot all 6 services healthy < 45s
- Disaster recovery restore drill < 15 minutes

**Constraints**:
- Single-ORM governance (Django ORM & migrations exclusively; no SQLAlchemy, Alembic, Prisma, or Drizzle)
- 5 MB client file upload limit enforced at Nginx (`client_max_body_size 5m`) and Django request validation
- Exact monetary precision down to 0.01 EGP (`NUMERIC(10, 2)` and DRF string serialization, no `float` or `double`)
- Zero external cloud object storage (binary storage in PostgreSQL `bytea` columns with `.defer('file_data')`)
- In-database structured JSON error logs (`ApplicationErrorLog`) with automatic fallback to `sys.stderr` if database or PgBouncer is unavailable
- PgBouncer transaction pooling safeguards (`DISABLE_SERVER_SIDE_CURSORS = True`, `prepare_threshold: 0` in Django database settings)
- Automated daily backups to a dedicated host directory outside Docker database volumes retained for 30 days in `Africa/Cairo` timezone (RPO < 24 hours, local volume RTO < 15 minutes)

**Scale/Scope**: 6 container services, modular monolith base structure, foundational persistence models, binary document storage, and error logging infrastructure.

## Alternatives Considered

As evaluated and recorded in `research.md`:

1. **Error Logging Mechanism**:
   - *Option A: In-Database PostgreSQL Logging (Selected)*: Zero recurring SaaS fees, zero external data leakage, strictly compliant with Constitution Principle V.
   - *Option B: Hosted Sentry*: Rejected due to recurring SaaS costs, third-party data custody, and network egress requirements.
   - *Option C: Self-Hosted GlitchTip*: Rejected due to substantial operational overhead (requiring 3 additional containers and worker processes).
2. **Binary Document Storage**:
   - *Option A: Relational PostgreSQL `bytea` with Deferred Loading (Selected)*: Self-contained in database backups, no cloud object storage credentials to manage, strictly compliant with Constitution Principle I for files <= 5 MB.
   - *Option B: Cloud Object Storage (S3 / Cloudflare R2)*: Rejected to satisfy Constitution Principle I.
   - *Option C: Local Host Filesystem Mounts*: Rejected due to backup synchronization drift and file permission synchronization risks across containers.
3. **Database Connection Management**:
   - *Option A: PgBouncer in Transaction Mode (Selected)*: Minimizes PostgreSQL backend process memory consumption under high connection concurrency.
   - *Option B: Session Mode Pooling*: Rejected due to poor connection multiplexing under spike traffic.
   - *Option C: Direct PostgreSQL Connections*: Rejected due to Gunicorn worker concurrency exhausting PostgreSQL connection limits.

## Risks & Mitigations

1. **In-Database Logging Failure Cascades**:
   - *Risk*: A database outage prevents writing error logs to `ApplicationErrorLog`, causing logging crashes or lost diagnostics.
   - *Mitigation*: `PostgreSQLLogHandler` in `backend/common/logging.py` catches all database exceptions and immediately emits structured JSON to `sys.stderr`. Docker captures `stderr` independently of database availability.
2. **PgBouncer Transaction-Mode State Leakage**:
   - *Risk*: Server-side prepared statements and cursor state break across transactions in transaction pooling mode.
   - *Mitigation*: Django database connection settings explicitly disable prepared statements (`prepare_threshold: 0`) and server-side cursors (`DISABLE_SERVER_SIDE_CURSORS = True`).
3. **PostgreSQL Buffer Cache Thrashing from Binary Blobs**:
   - *Risk*: Loading 5 MB `bytea` records evicts relational index and table pages from PostgreSQL `shared_buffers`.
   - *Mitigation*: `DocumentVaultRecord` queries enforce deferred loading (`.defer('file_data')`), and binary retrieval views stream binary data using Django's `FileResponse` in chunks.
4. **Single-VPS Host Disaster Scope**:
   - *Risk*: A host-level hardware or hypervisor failure destroys both the database volume and the local host backup directory.
   - *Mitigation*: Document operational scope clearly: local off-volume backups protect against container volume deletion or corruption (RTO < 15m); total VPS disaster recovery requires host-level snapshot transport managed at the VPS hypervisor level.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Principle I (Persistence & Monetary Integrity)**: **PASS**. Single Django ORM on PostgreSQL 16+ fronted by PgBouncer transaction pooling. Exact `NUMERIC(10, 2)` for all monetary columns. Student documents stored directly in PostgreSQL `bytea` columns capped at 5 MB (JPEG, PNG, PDF only; SVG/HTML/executables rejected). No external object storage. Daily backups off-volume retained for 30 days in `Africa/Cairo`.
- **Principle II (Two-Server Architecture)**: **PASS**. Backend server maintains dedicated 6-service Compose topology; communicates with frontend React SPA strictly via REST APIs with CORS allowlisting and credentials.
- **Principle III (Security-First & Transport Hardening)**: **PASS**. Let's Encrypt TLS termination at Nginx with security headers (`HSTS`, `CSP`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`). 5 MB upload limits enforced.
- **Principle IV (Abstracted Payment Gateway & Async Processing)**: **PASS**. Celery and Redis message broker provisioned for asynchronous workflows.
- **Principle V (Topology & Observability)**: **PASS**. Identical 6-service Docker Compose topology across local, staging, and production VPS. Secrets loaded solely from environment (`.env`). Django `DEBUG=False` in staging and production. Structured JSON logging and in-database PostgreSQL error rows with sensitive data scrubbed and stderr fallback. No hosted Sentry dependency.
- **Principle VI (Bilingual RTL-Ready UX)**: **PASS**. Foundational backend APIs configured with UTF-8 encoding (`DEFAULT_CHARSET = 'utf-8'`), `USE_I18N = True`, and `TIME_ZONE = 'Africa/Cairo'`.
- **Principle VII (Modular Monolith & Clean Architecture)**: **PASS**. Django project organized as a modular monolith with bounded contexts; domain logic decoupled from framework dependencies.

## Project Structure

### Documentation (this feature)

```text
specs/001-core-infrastructure/
├── [MODIFY] plan.md              # This implementation plan
├── [CREATE] research.md          # Phase 0: Technology evaluations & resolved decisions
├── [CREATE] data-model.md        # Phase 1: Relational entities & schema specifications
├── [CREATE] quickstart.md        # Phase 1: Runnable end-to-end validation scenarios
├── contracts/                    # Phase 1: OpenAPI & interface contracts
│   └── [MODIFY] health-check.json
└── [CREATE] tasks.md             # Phase 2: Actionable tasks (/speckit-tasks output)
```

### Source Code (repository root)

```text
.github/
└── workflows/
    └── [CREATE] ci.yml                        # GitHub Actions: Ruff linting and pytest test execution

backend/
├── [CREATE] Dockerfile                        # Python 3.15.2, non-root user, Gunicorn
├── [CREATE] requirements.txt                  # Django 6.1.3, DRF, Celery, Redis, psycopg, etc.
├── [CREATE] pyproject.toml                    # Ruff linting, formatting, and pytest configuration
├── [CREATE] manage.py
├── config/
│   ├── [CREATE] __init__.py
│   ├── [CREATE] settings.py                   # Environment-driven, Argon2, security headers, CORS
│   ├── [CREATE] urls.py                       # Root URLconf (/api/, admin path via env)
│   ├── [CREATE] wsgi.py                       # WSGI entrypoint for Gunicorn
│   ├── [CREATE] asgi.py
│   └── [CREATE] celery.py                     # Celery app initialization with Redis broker
├── common/                                    # Shared cross-cutting infrastructure
│   ├── [CREATE] __init__.py
│   ├── [CREATE] models.py                     # DocumentVaultRecord, ApplicationErrorLog, MonetaryFieldMixin
│   ├── [CREATE] validators.py                 # Magic byte validation utility (JPEG, PNG, PDF)
│   ├── [CREATE] logging.py                    # PostgreSQLLogHandler with PII scrubbing & stderr fallback
│   ├── [CREATE] views.py                      # HealthCheckView (/api/health/)
│   ├── [CREATE] serializers.py                # HealthCheck & Monetary precision serializers
│   ├── [CREATE] admin.py                      # Django Admin registration for Error Logs & Vault
│   └── migrations/
│       ├── [CREATE] 0001_initial.py           # Initial schema: ApplicationErrorLog
│       └── [CREATE] 0002_document_vault.py    # DocumentVaultRecord schema & constraints
├── core/                                      # Core bounded context (scaffolding)
│   ├── [CREATE] __init__.py
│   ├── domain/                                # Base domain exceptions & value objects
│   ├── application/                           # Application ports (scaffolding)
│   └── infrastructure/                        # Framework adapters (scaffolding)
└── tests/
    ├── [CREATE] __init__.py
    ├── [CREATE] test_health.py                # Health check endpoint unit & integration tests
    ├── [CREATE] test_logging.py               # PII scrubbing & stderr fallback logging tests
    ├── [CREATE] test_money.py                 # Monetary precision & scale validation tests
    ├── [CREATE] test_vault.py                 # Document vault byte limits & magic byte validation tests
    └── [CREATE] test_backup.py                # Database backup & restore script verification tests

docker/
├── nginx/
│   ├── [CREATE] Dockerfile                    # Nginx (Alpine)
│   └── [CREATE] nginx.conf                    # TLS, security headers, reverse proxy, 5 MB cap
├── pgbouncer/
│   ├── [CREATE] Dockerfile                    # PgBouncer (Alpine)
│   ├── [CREATE] pgbouncer.ini                 # Transaction pooling mode (port 6432)
│   └── [CREATE] userlist.txt                  # Authentication credentials
└── postgres/
    └── [CREATE] init.sql                      # PostgreSQL extensions (uuid-ossp, pg_stat_statements)

scripts/
├── [CREATE] backup-db.sh                      # Cron off-volume backup with 30-day retention
├── [CREATE] restore-db.sh                     # Automated restore verification drill
└── [CREATE] init-letsencrypt.sh               # Staging/production TLS certificate provisioning

[CREATE] docker-compose.yml                    # 6 backend services: nginx, django, celery_worker, pgbouncer, postgres, redis
[CREATE] docker-compose.override.yml.example   # Local dev overrides (bind 8000 & 6432 to localhost)
[CREATE] .env.example                          # Environment variable template
```

## Implementation Phases & Stability Checkpoints

### Phase 1: Setup & Toolchain
- Initialize repository layout, `.env.example`, `docker-compose.override.yml.example`.
- Pin backend dependencies in `requirements.txt` and configure Ruff in `pyproject.toml`.
- Configure `.github/workflows/ci.yml` for Ruff linting and pytest.
- **Checkpoint 1**: CI workflow passes linting and basic test execution; container manifests parse without syntax errors.

### Phase 2: Foundational Persistence & Error Logging
- Initialize Django configuration in `backend/config/settings.py` with Argon2, CORS, and environment loading.
- Implement structured JSON logging handler with PII scrubbing and automatic `stderr` fallback in `backend/common/logging.py`.
- Implement `ApplicationErrorLog` model and apply initial migration `0001_initial.py`.
- Register `ApplicationErrorLog` in Django Admin with read-only views for staff auditing.
- **Checkpoint 2**: Django starts, connects to database, logs errors into PostgreSQL, falls back to `stderr` on DB disconnect, and displays logs in Django Admin.

### Phase 3: Topology Parity & Health Endpoint
- Define `docker-compose.yml` coordinating all 6 container services with container healthchecks.
- Implement `HealthCheckView` in `backend/common/views.py` returning strictly `{"status": "healthy", "database_connected": true, "redis_connected": true}` per `contracts/health-check.json`.
- Configure Nginx reverse proxy with TLS termination, security headers, and 5 MB body limit.
- **Checkpoint 3**: `docker compose up -d` brings all 6 services to healthy status within 45s; `/api/health/` returns HTTP 200 with boolean connectivity flags.

### Phase 4: Monetary Precision
- Implement `MonetaryFieldMixin` in `backend/common/models.py` wrapping `models.DecimalField(max_digits=10, decimal_places=2)`.
- Implement currency serializer field ensuring string serialization in `backend/common/serializers.py`.
- Write unit tests in `backend/tests/test_money.py` validating that floating-point assignments raise validation errors and arithmetic remains exact.
- **Checkpoint 4**: Monetary fields enforce 2-decimal scale down to 0.01 EGP and serialize to strings without float conversion.

### Phase 5: Document Storage Validation
- Implement magic byte validator in `backend/common/validators.py` for JPEG, PNG, and PDF files.
- Implement `DocumentVaultRecord` model in `backend/common/models.py` with `bytea` storage, deferred loading manager, and size/mime check constraints.
- Apply migration `0002_document_vault.py` and register model in admin.
- Write unit tests in `backend/tests/test_vault.py` confirming rejection of >5 MB files and SVG/HTML/executable uploads.
- **Checkpoint 5**: Document storage accepts valid JPEG/PNG/PDF under 5 MB, rejects oversized or forbidden formats with HTTP 400/413, and defers binary payload loading.

### Phase 6: Automated Backups & DR Verification
- Implement `scripts/backup-db.sh` executing `pg_dump | gzip` into host directory with 30-day retention in `Africa/Cairo`.
- Implement `scripts/restore-db.sh` performing clean database restoration and verification.
- Write integration test in `backend/tests/test_backup.py` verifying backup generation, checksum integrity, and restore drill completion in < 15 minutes.
- **Checkpoint 6**: Backup and restore scripts successfully back up and restore database state within 15 minutes meeting RPO < 24h and local volume RTO < 15m.

## Test Plan & Verification Criteria

1. **Unit & Model Tests (`backend/tests/`)**:
   - `test_money.py`: Assert `MonetaryFieldMixin` accepts `Decimal('100.50')`, rejects `100.555` or float assignments, and serializes as string `"100.50"`.
   - `test_vault.py`: Assert magic byte validator accepts valid JPEG, PNG, PDF headers; rejects SVG, HTML, and binary executables; rejects payloads > 5 MB.
   - `test_logging.py`: Assert `PostgreSQLLogHandler` scrubs `Authorization` headers, passwords, and API keys; assert database connection failure triggers fallback JSON emission to `sys.stderr`.
2. **Integration & API Tests**:
   - `test_health.py`:
     - Assert `GET /api/health/` returns HTTP 200 with body `{"status": "healthy", "database_connected": true, "redis_connected": true}`.
     - Simulate PostgreSQL down -> assert HTTP 503 with body `{"status": "unhealthy", "database_connected": false, "redis_connected": true}` and zero leaked error text.
     - Simulate Redis down -> assert HTTP 503 with body `{"status": "unhealthy", "database_connected": true, "redis_connected": false}`.
3. **Operational & Security Verification**:
   - Validate Nginx enforces `client_max_body_size 5m` with HTTP 413 on oversized requests.
   - Validate security headers (`HSTS`, `CSP`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`).
   - Validate `docker compose up -d --build` completes all healthchecks in < 45 seconds.
   - Execute disaster recovery restore drill via `scripts/restore-db.sh` in < 15 minutes.

## Complexity Tracking

No architectural violations detected. All design choices conform to Constitution Principles I–VII.
