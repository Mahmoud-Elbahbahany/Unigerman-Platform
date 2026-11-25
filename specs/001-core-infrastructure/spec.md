# Feature Specification: Core Infrastructure, Docker Compose Topology & PostgreSQL Persistence Layer

**Feature Branch**: `001-core-infrastructure`

**Created**: 2026-11-25

**Status**: Draft

**Input**: User description: "Docs/Specify-prompts/Specify-01-core-infrastructure-and-database.md"

## Clarifications

### Session 2026-11-25

- Q: Where must application errors be recorded for v1? → A: PostgreSQL only, inside the backend. No hosted Sentry.
- Q: What must the 6-container health test in this feature prove? → A: Backend only (`nginx`, `django`, `celery_worker`, `pgbouncer`, `postgres`, `redis`). The React app is a separate frontend host and is outside this health test.
- Q: When must Playwright browser checks run? → A: Manual gate before each release. Pull requests run Ruff, pytest, ESLint, and Vitest only.
- Q: How should HTTP and TLS behave in local development versus staging and production? → A: Let's Encrypt and HTTP-to-HTTPS 301 only on staging and production. Local API stays plain HTTP.
- Q: How much of student-document storage must this feature implement? → A: Storage rules only: `bytea`, 5 MB, JPEG/PNG/PDF magic bytes. No student account table and no public upload API yet.
- Q: What should GET `/api/health/` return, and who may call it? → A: Anyone may call it. HTTP 200 means database and Redis are up. Body is status plus those two booleans. No versions, host names, or error text. HTTP 503 if either dependency is down. A response slower than 20 ms still returns 200 when both dependencies are up.
- Q: Where must the daily PostgreSQL backup file be written? → A: A host directory outside the database volume, path set by environment variable. Keep 30 days. Names use `Africa/Cairo`.
- Q: What must Nginx do with the Django admin path in this feature? → A: Proxy only a non-default admin path from an environment variable, and only from an allowlisted staff network. Every other admin-like path is rejected.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Local & Production Environment Parity (Priority: P1)

As a DevOps engineer and platform developer, I want a reproducible 6-container backend Docker Compose configuration so that the backend behaves the same in local development, staging, and production without configuration drift.

**Why this priority**: Foundational backend runtime for all subsequent platform features. The React app runs on its own frontend host and is outside this feature's health test.

**Independent Test**: Deploy via `docker compose up -d --build`. Verify that all 6 backend containers (`nginx`, `django`, `celery_worker`, `pgbouncer`, `postgres`, `redis`) start up healthy, Django connects to PostgreSQL via PgBouncer port 6432, and Celery connects to Redis. Do not require a frontend container in this test.

**Acceptance Scenarios**:

1. **Given** a fresh clone of the repository and a valid `.env` file, **When** `docker compose up -d` is executed, **Then** all 6 backend containers achieve `healthy` status within 45 seconds.
2. **Given** Nginx on staging or production receives a request on port 80, **When** accessed from the outside, **Then** it returns an HTTP 301 redirect to HTTPS. **Given** the local development API, **When** a client calls it, **Then** the API is served over plain HTTP and does not require that redirect.
3. **Given** an HTTP request to `/api/health/` from any caller, **When** the database and Redis are both up, **Then** it returns HTTP 200 with only `status`, `database_connected`, and `redis_connected`. **When** either dependency is down, **Then** it returns HTTP 503. A duration over 20 ms does not by itself change a 200 into an error.

---

### User Story 2 - Exact Fixed-Scale Monetary Persistence (Priority: P1)

As the platform finance officer, I want all currency amounts to be strictly stored as `NUMERIC(10, 2)` and transmitted as strings so that piasters are never lost or corrupted by binary floating-point rounding.

**Why this priority**: Commercial integrity and zero financial loss in Egyptian Pounds (EGP); eliminates cumulative rounding errors across course catalog pricing, shopping cart calculations, checkout invoicing, and student refunds.

**Independent Test**: Run database migration tests creating products and orders with varying decimal amounts (e.g. `450.50`, `32800.75`). Query PostgreSQL system catalogs to verify column data types are `numeric(10, 2)`. Validate that the ORM and serializers never coerce values into Python or JavaScript floating-point numbers.

**Acceptance Scenarios**:

1. **Given** an order with item amounts containing piasters, **When** saved via the Django ORM, **Then** the database stores exact values without floating-point drift.
2. **Given** any sum or refund calculation in SQL, **When** executed, **Then** the sum matches exact decimal mathematics down to the last piaster (`0.01 EGP`).

---

### User Story 3 - Secure Binary Document Persistence (`bytea`) (Priority: P2)

As a compliance and admissions officer, I want the storage rules for student verification documents (passports, transcripts, certificates) defined so that accepted files can later be stored in PostgreSQL `bytea` columns, with size caps enforced at Nginx and Django.

**Why this priority**: Compliance and data protection for sensitive student verification records directly in PostgreSQL without external object storage (S3/R2/MinIO) or public file URLs.

**Independent Test**: Attempt an upload of a 6 MB PDF and verify rejection by Nginx with HTTP 413. Submit a 3 MB JPEG, PNG, or PDF and a disguised executable, SVG, or HTML file to the document storage validator and verify acceptance or HTTP 400. This feature does not expose a public upload API and does not create a student account table.

**Acceptance Scenarios**:

1. **Given** an uploaded file exceeding 5 MB, **When** received by Nginx, **Then** it is rejected immediately with HTTP 413 Payload Too Large before reaching the Django worker.
2. **Given** a JPEG, PNG, or PDF under 5 MB, **When** the storage validator accepts it, **Then** the raw binary bytes are eligible for a PostgreSQL `file_data` `bytea` column, with filename and MIME type recorded as relational metadata.
3. **Given** an upload containing executable code, SVG, or HTML, **When** inspected for magic bytes, **Then** Django rejects the file with HTTP 400 Bad Request.

---

### User Story 4 - Disaster Recovery & Backup Assurance (Priority: P3)

As a system administrator, I want automated daily PostgreSQL database backups written outside the database volume and a documented restore drill, so that data loss in any catastrophic failure is bounded by RPO < 24 hours and RTO < 2 hours.

**Why this priority**: Business continuity and disaster recovery guarantees ensuring data durability and rapid operational recovery in case of catastrophic host failure.

**Independent Test**: Execute the automated backup script. Verify that a compressed SQL dump is generated with a timestamp in `Africa/Cairo`, written to the host directory configured by environment variable (not the PostgreSQL data volume), and successfully restored into a test database container.

**Acceptance Scenarios**:

1. **Given** the daily cron trigger, **When** executed, **Then** a dump is written to the configured off-volume host directory and pruned according to the 30-day retention policy.
2. **Given** a disaster recovery test, **When** the latest backup dump is restored into a clean PostgreSQL container, **Then** all relational tables, indexes, and constraints are 100% verified without data loss.

---

### Edge Cases

- **Database Connection Saturation**: Under sudden spikes in traffic, PgBouncer maintains transaction-level pooling on port 6432, queuing client requests gracefully without dropping database connections or exhausting PostgreSQL worker limits.
- **Client Disconnect During Upload**: If a client disconnects mid-upload, partial binary stream uploads are aborted cleanly; database transactions roll back if the full file is not received.
- **Missing Required Environment Variables**: The Django container fails fast at startup if critical environment variables (`SECRET_KEY`, `POSTGRES_PASSWORD`, backup directory, admin path, staff network allowlist) are unset or empty in an environment that requires them.
- **Log and Error Sanitization**: Application logs and stored database error rows must sanitize and exclude sensitive tokens, passwords, CSRF tokens, session cookies, Paymob HMAC secrets, and raw binary file bytes.
- **Disallowed File Extensions or Masquerading**: Uploads attempting to bypass extension filters (e.g. executable or SVG renamed to `.pdf` or `.png`) are inspected by magic bytes and rejected with HTTP 400.
- **Health dependency down**: If the database or Redis check fails, `/api/health/` returns HTTP 503 and does not include error text, versions, or host names.
- **Unexpected admin path**: A request to `/admin/` or any admin path other than the configured non-default path is rejected. A request to the configured path from outside the staff network allowlist is rejected.
- **Local TLS**: Local development does not obtain a Let's Encrypt certificate and does not redirect the API from HTTP to HTTPS.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST provision a coordinated 6-service backend Docker Compose topology (`nginx`, `django`, `celery_worker`, `pgbouncer`, `postgres`, `redis`) with standardized health checks for each service. The React frontend host is out of this topology's health test.
- **FR-002**: On staging and production, the system MUST terminate TLS via Let's Encrypt at Nginx and redirect all HTTP traffic on port 80 to HTTPS with HTTP 301. Local development MUST serve the API over plain HTTP without that redirect.
- **FR-003**: System MUST enforce HTTP security headers on all responses (`HSTS`, `CSP`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`).
- **FR-004**: System MUST route `/api/` to Django/Gunicorn. It MUST proxy only the non-default admin path supplied by environment variable, and only from an allowlisted staff network. It MUST reject every other admin-like path.
- **FR-005**: System MUST provide a public health check at `/api/health/`. HTTP 200 means the database and Redis are connected. The JSON body MUST contain only `status`, `database_connected`, and `redis_connected`. HTTP 503 MUST be returned when either dependency is down. Response time MUST NOT change a successful dependency check into an error.
- **FR-006**: System MUST persist all relational and binary application data in PostgreSQL 16+ managed exclusively through the Django ORM and Django migrations (no secondary ORMs or schema tools).
- **FR-007**: System MUST route all application database transactions through PgBouncer connection pooling operating in transaction mode on port 6432.
- **FR-008**: System MUST store all Egyptian Pound (EGP) and piaster monetary values strictly as `NUMERIC(10, 2)` (`models.DecimalField(max_digits=10, decimal_places=2)`) and serialize them as decimal strings to eliminate floating-point drift.
- **FR-009**: System MUST enforce a strict 5 MB client upload size limit at both Nginx (`client_max_body_size`) and Django request validation.
- **FR-010**: System MUST validate student-document bytes using file magic bytes, accepting strictly JPEG, PNG, and PDF formats, and explicitly rejecting SVG, HTML, and executable binaries with HTTP 400. This feature MUST NOT add a public document upload API.
- **FR-011**: Accepted student-document bytes MUST be storable in PostgreSQL `bytea` with relational metadata (filename, MIME type, size, upload timestamp), without external object storage (S3/R2/MinIO). This feature MUST NOT create a student account table or a student foreign key.
- **FR-012**: System MUST execute automated daily PostgreSQL backups using cron, write them to a host directory outside the database volume (path from an environment variable), name them in the `Africa/Cairo` timezone, and retain snapshots for 30 days.
- **FR-013**: System MUST record structured JSON application errors in PostgreSQL through Django. Hosted Sentry and any other hosted error product MUST NOT be required.
- **FR-014**: System MUST sanitize all application logs and stored database error records, stripping passwords, session cookies, CSRF tokens, Paymob HMAC secrets, Django SECRET_KEY, card data, and document binary bytes.
- **FR-015**: System MUST configure Celery with Redis broker queues to process asynchronous tasks, and configure Redis for catalog cache-aside storage while keeping user login sessions strictly in Django database-backed sessions.
- **FR-016**: System MUST structure the Django project as a Clean Architecture Modular Monolith with bounded contexts, where domain entities and use case ports are decoupled from framework dependencies.
- **FR-017**: Pull requests MUST run Ruff, pytest, ESLint with TypeScript strict checking, and Vitest. Playwright browser checks MUST be a manual gate before each release and MUST NOT be a required pull-request job.

### Key Entities *(include if feature involves data)*

- **DocumentStorageContract**: Rules for a later student-document table. This feature does not create that table and does not reference a student. Attributes the later table must satisfy: `file_data` (`bytea`, max 5 MB), `filename` (string), `mime_type` (string: image/jpeg, image/png, application/pdf), `file_size_bytes` (integer <= 5242880), `uploaded_at` (timestamp with timezone).
- **ApplicationErrorLog**: Represents structured runtime application error entries logged in PostgreSQL. No hosted error service. Attributes: `id` (bigint), `timestamp` (timestamp with timezone in Africa/Cairo), `level` (string: ERROR, CRITICAL), `logger_name` (string), `message` (text, sanitized), `stack_trace` (text, sanitized), `context_data` (JSONB, sanitized - no PII/secrets/binary), `request_path` (string, optional).
- **HealthStatus**: Public health payload. Attributes: `status` (string: healthy, unhealthy), `database_connected` (boolean), `redis_connected` (boolean). Versions, host names, error text, and timing fields are not part of the response.
- **SystemConfiguration**: Environment-provided operational settings (secrets, database credentials, off-volume backup directory, non-default admin path, staff network allowlist, CORS origins). Attributes: `environment` (development, staging, production), `debug_mode` (boolean: false in staging/prod), `timezone` (Africa/Cairo).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Docker Compose topology starts all 6 backend containers (`nginx`, `django`, `celery_worker`, `pgbouncer`, `postgres`, `redis`) with healthy status in under 45 seconds on fresh initialization.
- **SC-002**: 100% of monetary columns in the database schema are provisioned as fixed-scale `numeric(10, 2)` with zero float/double representations.
- **SC-003**: Nginx configuration on staging and production achieves an "A" rating on Mozilla HTTP Observatory headers audit.
- **SC-004**: System rejects 100% of file uploads exceeding 5 MB at the web server boundary with HTTP 413.
- **SC-005**: 100% of non-permitted document file formats (SVG, HTML, executables) are rejected prior to persistence.
- **SC-006**: Under normal local load, with the database and Redis up, `/api/health/` responds in under 20 milliseconds and returns HTTP 200. The 20 ms figure is a measurement target, not a reason to return HTTP 503.
- **SC-007**: The backup script writes a valid compressed dump each day to the configured off-volume host directory, and a restore drill validates 100% table and constraint integrity in under 15 minutes.
- **SC-008**: 100% of application logs and PostgreSQL error records are sanitized, with zero sensitive tokens, passwords, secrets, or binary byte dumps present. No hosted error product is required for this outcome.

## Assumptions

- Host VPS runs a modern 64-bit Linux distribution with Docker Engine 24+ and Docker Compose v2 installed.
- Dedicated host resources (CPU and RAM) are sufficient to run the 6 backend container services simultaneously.
- Staging and production have DNS records that point at the backend host so Let's Encrypt can issue and renew certificates. Local development has no public certificate.
- System clock and cron jobs are set to the `Africa/Cairo` timezone.
- The off-volume backup directory is a host path mounted into the backup job and is not the PostgreSQL data volume.
- Student documents do not exceed 5 MB each. Creating the student account model and the public upload API is a later feature. This feature only fixes the storage rules.
- The React SPA is hosted on a separate frontend server. It is not one of the 6 containers in this feature's health test.
- Application errors are rows in PostgreSQL. Hosted Sentry is out of scope for v1.
