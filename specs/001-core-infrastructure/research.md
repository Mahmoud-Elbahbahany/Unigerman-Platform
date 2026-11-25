# Phase 0 Research: Core Infrastructure, Docker Compose Topology & PostgreSQL Persistence Layer

**Feature**: `001-core-infrastructure`  
**Date**: 2026-11-25  
**Spec Reference**: `specs/001-core-infrastructure/spec.md`  

---

## 1. Error Observability Architecture (Resolving Clarification)

### Context & Conflict
- **SRS NFR-006 & ADR-004**: Stated a preference for Sentry browser and Django SDKs with PII scrubbing before egress.
- **Constitution Principle V**: Explicitly forbids hosted Sentry or external SaaS error tracking dependencies ("Application errors MUST be stored in PostgreSQL through Django, inside the backend topology... Sentry and any other hosted error product MUST NOT be required").

### Decision
Implement in-database structured JSON error logging directly in PostgreSQL via a dedicated table `ApplicationErrorLog` (`common.models.ApplicationErrorLog`) and a custom Django logging handler (`common.logging.PostgreSQLLogHandler`), augmented with strict sanitization/PII scrubbing before persistence. No hosted Sentry SaaS account or network egress is required or configured for deployment.

### Rationale
- Constitution Principle V represents the ratified, governing document (v2.0.1) and takes precedence over older ADR and SRS drafting.
- Avoids recurring third-party SaaS billing and external network dependencies.
- Errors remain queryable via Django Admin for allowlisted staff.
- Strict PII scrubbing prevents security tokens, passwords, CSRF tokens, session cookies, Paymob HMAC secrets, and binary document bytes from ever being stored in log rows.

### Alternatives Considered
- **Hosted Sentry SaaS**: Rejected due to direct violation of Constitution Principle V and commercial cost constraints.
- **Self-Hosted GlitchTip / Sentry on Host**: Rejected for Phase 1 as an unnecessary 7th container adding memory overhead to the VPS.
- **File-Only Rotating Logs**: Insufficient for centralized querying and auditing by staff through the admin panel.

---

## 2. Docker Compose Topology & Container Orchestration

### Decision
Standardize on a coordinated 6-service Docker Compose topology across local development, staging, and production:
1. `nginx`: Alpine-based reverse proxy terminating TLS (Let's Encrypt), serving compiled SPA assets, reverse-proxying `/api/` and allowlisted admin paths, enforcing security headers (`HSTS`, `CSP`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`), and enforcing a strict 5 MB client upload limit (`client_max_body_size 5M`).
2. `django`: Python 3.15.2 running Django 6.1.3 behind Gunicorn WSGI (`--bind 0.0.0.0:8000 --workers 3`), operating with `DEBUG=False` in staging and production.
3. `celery_worker`: Dedicated Celery process executing async tasks using Redis as message broker.
4. `pgbouncer`: Transaction-mode connection pooler fronting PostgreSQL (listening on port 6432) to prevent connection saturation during concurrent registrations.
5. `postgres`: PostgreSQL 16+ Alpine database storing relational entities, exact `NUMERIC(10, 2)` monetary values, binary `bytea` student documents, and application error logs.
6. `redis`: Redis 7+ Alpine server providing catalog cache-aside storage and Celery message broker queues.

### Rationale
- Completely eliminates environment drift between local development, staging VPS, and production VPS.
- Isolates responsibilities cleanly: Nginx shields the application from slow clients and oversized uploads; PgBouncer shields PostgreSQL from connection exhaustion.
- Meets Constitution Principle I & V.

### Alternatives Considered
- **Kubernetes / Docker Swarm**: Unjustified operational complexity and resource consumption for a single-VPS modular monolith deployment.
- **Single Monolithic Container (Supervisord)**: Poor process isolation, non-standard scaling, and complicated container health checks.

---

## 3. Database Connection Pooling (PgBouncer)

### Decision
Deploy PgBouncer in **transaction pooling mode** (`pool_mode = transaction`) listening on port 6432, fronting PostgreSQL 16+. Django connects to PgBouncer rather than directly to PostgreSQL port 5432.

### Rationale
- Under burst traffic (e.g. registration deadlines, flash course releases), hundreds of concurrent HTTP requests could exhaust PostgreSQL's `max_connections` (default 100), leading to fatal `500 Internal Server Error` connection rejections.
- Transaction pooling holds a server connection only during active SQL transactions and releases it back to the pool immediately upon commit or rollback, supporting thousands of virtual client connections with a small pool of 20-30 physical database backends.

### Technical Caveats Addressed
- Prepared statements (`prepare_threshold`) in Django must be disabled or set to 0 when using transaction-mode pooling, or configured using `server_reset_query` if supported.
- Session-level state (e.g. `SET timezone`) is avoided in favor of explicit transaction-level parameters.

---

## 4. Binary Document Storage (`bytea`) & Size Enforcement

### Decision
Store student verification documents (passports, national IDs, academic certificates) directly inside PostgreSQL `bytea` columns on the `DocumentVaultRecord` table.
- Enforce 5 MB maximum upload limit at Nginx (`client_max_body_size 5M;`).
- Enforce 5 MB validation and magic byte inspection at Django (`python-magic` or pure Python header validation).
- Restrict permitted formats strictly to `image/jpeg`, `image/png`, and `application/pdf`.
- Reject SVG, HTML, scripts, and executable binaries with HTTP 400.

### Rationale
- Directly implements Constitution Principle I.
- Eliminates external cloud storage dependencies (AWS S3, Cloudflare R2, MinIO), avoiding monthly billing, egress costs, and orphaned cloud file synchronization issues.
- Backups of the database provide atomic snapshots of both student relational data and their uploaded documents simultaneously.
- Private document security: Documents cannot be discovered or accessed via static web server URL traversals; every document download requires authenticated, authorized Django view verification.

### Alternatives Considered
- **Local Filesystem Media Storage**: Subject to Docker volume sync issues, web server path traversal risks, and backup desynchronization.
- **External S3 / Cloudflare R2**: Explicitly forbidden by Constitution Principle I.

---

## 5. Monetary Calculation & Precision Governance

### Decision
- Store all monetary values in Egyptian Pounds (EGP) as PostgreSQL `NUMERIC(10, 2)` via Django `models.DecimalField(max_digits=10, decimal_places=2)`.
- Serialize all currency amounts over the REST API as formatted decimal strings (e.g. `"450.00"`, `"12850.50"`).
- Prohibit any JavaScript floating-point calculations or Python `float` conversions in monetary workflows.

### Rationale
- Binary floating-point arithmetic (IEEE 754) is non-deterministic for base-10 decimals and causes fractional piaster rounding errors over time.
- Ensures exact penny/piaster reconciliation across catalog pricing, discount calculations, order totals, Paymob transactions, and refunds.

---

## 6. Project Architecture: Clean Architecture Modular Monolith

### Decision
Structure the Django backend (`backend/`) as a Clean Architecture Modular Monolith:
- Core configuration: `backend/config/` (settings, wsgi, asgi, urls, celery).
- Common foundational layer: `backend/common/` (health checks, logging, error storage, base models, sanitization utils).
- Bounded context modules:
  - `backend/core/` (infrastructure, health, runtime monitoring)
  - Future modules: `catalog/`, `cart/`, `orders/`, `students/`, `payments/`, `staff/`
- Each module follows Clean Architecture layering:
  - `domain/`: Pure Python business entities, value objects, exceptions (no Django/DRF imports).
  - `application/`: Use cases, service interfaces, input/output ports.
  - `infrastructure/`: Django ORM models, migrations, DRF serializers, views, Celery task adapters.

### Rationale
- Enforces strict compliance with Constitution Principle VII.
- Isolates business rules from third-party framework churn while preserving Django ORM's robust migration and admin capabilities.
