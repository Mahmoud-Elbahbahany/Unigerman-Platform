# Feature Specification Prompt: Core Infrastructure, Docker Compose Topology & PostgreSQL Persistence Layer

> **Prompt File:** `Docs/Specify-prompts/Specify-01-core-infrastructure-and-database.md`  
> **Execution Order:** Step 01 of 10  
> **Suggested Branch Name:** `001-core-infrastructure`  
> **Target Feature Directory:** `specs/001-core-infrastructure`  
> **Primary Components:** `CMP-004` (PostgreSQL Persistence Layer & Django ORM), `CMP-008` (Nginx & Docker Runtime)  
> **Primary Requirements & References:** `ADR-001`, `ADR-004`, `NFR-003`, `NFR-004`, `NFR-005`, `NFR-006`, `NFR-007`, `TRK-001`, `TRK-003`, Constitution Principles I, V, VII

---

## Speckit execution contract

Pass this entire file as the only argument to one `/speckit-specify` invocation. Do not invoke `/speckit-specify` again from inside this file.

- `SPECIFY_FEATURE_DIRECTORY` is the **Target Feature Directory** in the header above. Create `spec.md` only there.
- `GIT_BRANCH_NAME` is the **Suggested Branch Name** in the header above.
- Fill `.specify/templates/spec-template.md` in order: user stories (priority, why, independent test, Given/When/Then), edge cases, functional requirements, key entities, success criteria, assumptions.
- Keep the constitution and the analysis bindings in this file. They are decided requirements, not optional implementation notes.
- Emit `[NEEDS CLARIFICATION: ...]` only for the items listed under **Open clarifications** below. If that list says none, emit zero markers and do not stop to ask.

### Open clarifications

- [NEEDS CLARIFICATION: error observability — SRS NFR-006 and ADR-004 require hosted Sentry with PII scrubbing; Constitution Principle V forbids hosted Sentry and requires PostgreSQL error logs. Pick one before implementation.]

---

## Feature Description & Context ($ARGUMENTS)

### 1. Business Context & Strategic Purpose
UniGerman (`https://unigerman.education/`) is modernizing its web infrastructure from an embedded SQLite/PocketBase system to an enterprise-grade, decoupled web application. A dependable, reproducible, and secure runtime topology is required across development, staging, and production environments. Concurrency bottlenecks and write-lock contention during peak registration and payment cycles must be eliminated. Furthermore, Egyptian Pound (EGP) financial calculations require zero piaster rounding loss, and student documents (passports, certificates) must be securely persisted directly in PostgreSQL without introducing complex external cloud object storage (S3/R2).

### 2. Detailed Scope
- **In Scope:**
  - Standardized multi-container Docker Compose topology comprising exactly 6 coordinated services:
    1. `nginx`: Alpine-based reverse proxy terminating TLS (Let's Encrypt), serving compiled SPA static assets, proxying `/api/` and allowlisted admin paths, enforcing security headers (`HSTS`, `CSP`, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options: DENY`), and enforcing strict 5 MB client upload limits.
    2. `django`: Python 3.15.2 running Django 6.1.3 behind Gunicorn WSGI (`--bind 0.0.0.0:8000 --workers 3`), operating with `DEBUG=False` in staging and production.
    3. `celery_worker`: Celery process executing async tasks using Redis as message broker.
    4. `pgbouncer`: Transaction-mode connection pooler fronting PostgreSQL (listening on port 6432) to prevent connection exhaustion.
    5. `postgres`: PostgreSQL 16+ Alpine database storing relational entities, exact `NUMERIC(10, 2)` monetary columns, binary `bytea` student documents, and application error logs.
    6. `redis`: Redis 7+ Alpine server providing catalog cache-aside storage and Celery broker queues.
  - Base Django project initialization (`unigerman`) structured as a Clean Architecture Modular Monolith with bounded contexts.
  - Strict single-ORM governance: Django ORM and Django migrations are the sole schema and data access mechanisms (no SQLAlchemy, Alembic, Prisma, or Drizzle).
  - Automated off-volume daily database backup script running via cron, retaining snapshots for 30 days in `Africa/Cairo` timezone, with a verified restore test drill.
  - In-database structured JSON error logging in PostgreSQL, completely eliminating third-party SaaS error tracking dependencies (no hosted Sentry billing).
- **Analysis binding (must survive into spec.md):**
  - Sources: `Pipeline-Log.md` §2, `SRS.md` §2.3–2.4, `SDD.md` §3 and §8, `ADR-001`, `ADR-004`, `BRD.md` `CON-003`, `ASM-001`.
  - Pin the runtime exactly: Python 3.15.2, Django 6.1.3, Node.js 26.13.1 LTS, React 19.3.1, PostgreSQL 16+, Redis 7+, six Compose services (Nginx, Gunicorn, Celery, PgBouncer, PostgreSQL, Redis).
  - Explicit exclusions: SvelteKit, Next.js, Prisma, Drizzle, SQLAlchemy, Alembic, PocketBase, SQLite as the primary database, Cloudflare R2, AWS S3, MinIO, Stripe as the first provider, GraphQL, float/double money columns, and any staff UI inside the public SPA.
  - `ASM-001`: UniGerman is a proprietary Egyptian commercial consultancy. `CON-003`: the stack above is mandatory.
  - User classes exist in the schema even if later prompts implement their screens: Anonymous Visitor, Registered Student, Staff (session + TOTP), SuperAdmin (catalog prices, staff accounts, audit logs).
- **Out of Scope:**
  - Microservices or multi-database partitioning.
  - External S3/R2/MinIO cloud storage buckets.
  - Public UI screens (handled in subsequent feature prompts).

---

## User Scenarios & Acceptance Criteria

### User Story 1 — Local & Production Environment Parity (Priority: P1)
As a DevOps engineer and developer, I want a reproducible 6-container Docker Compose configuration so that the application behaves identically in local development, staging VPS, and production VPS without configuration drift.

**Independent Test:**
Execute `docker compose up -d --build`. Verify that all 6 containers (`nginx`, `django`, `celery_worker`, `pgbouncer`, `postgres`, `redis`) start up healthy, Django connects to PostgreSQL via PgBouncer port 6432, Celery connects to Redis, and Nginx proxies incoming HTTP/HTTPS traffic properly.

**Acceptance Scenarios:**
1. **Given** a fresh clone of the repository and a valid `.env` file, **When** `docker compose up -d` is executed, **Then** all 6 containers achieve `healthy` status within 45 seconds.
2. **Given** Nginx receives a request on port 80, **When** accessed from the outside, **Then** it immediately returns an HTTP 301 redirect to HTTPS.
3. **Given** an HTTP request to `/api/health/`, **When** evaluated, **Then** it returns HTTP 200 with database connectivity and Redis ping confirmation in < 20ms.

---

### User Story 2 — Exact Fixed-Scale Monetary Persistence (Priority: P1)
As the platform finance officer, I want all currency amounts to be strictly stored as `NUMERIC(10, 2)` and transmitted as strings so that piasters are never lost or corrupted by binary floating-point rounding.

**Independent Test:**
Run database migration tests creating products and orders with varying decimal amounts (e.g. `450.50`, `32800.75`). Query PostgreSQL system catalogs to verify column data types are `numeric(10, 2)`. Validate that the ORM and serializers never coerce values into Python or JavaScript floating-point numbers.

**Acceptance Scenarios:**
1. **Given** an order with item amounts containing piasters, **When** saved via the Django ORM, **Then** the database stores exact values without floating-point drift.
2. **Given** any sum or refund calculation in SQL, **When** executed, **Then** the sum matches exact decimal mathematics down to the last piaster (`0.01 EGP`).

---

### User Story 3 — Secure Binary Document Persistence (`bytea`) (Priority: P2)
As a compliance officer, I want student verification documents (passports, transcripts) stored securely inside PostgreSQL `bytea` columns with size caps enforced at Nginx and Django, so that sensitive files cannot be accessed via direct public URL traversals.

**Independent Test:**
Attempt an upload of a 6 MB PDF and verify rejection by Nginx with HTTP 413. Attempt an upload of a 3 MB valid JPEG/PDF and verify successful binary insertion into the PostgreSQL database table.

**Acceptance Scenarios:**
1. **Given** an uploaded file exceeding 5 MB, **When** received by Nginx, **Then** it is rejected immediately with HTTP 413 Payload Too Large before reaching the Django worker.
2. **Given** an uploaded file of type JPEG, PNG, or PDF under 5 MB, **When** validated by Django, **Then** the raw binary bytes are stored in the PostgreSQL `file_data` `bytea` column, with filename and MIME type recorded in relational metadata.
3. **Given** an upload containing executable code, SVG, or HTML, **When** inspected for magic bytes, **Then** Django rejects the file with HTTP 400 Bad Request.

---

### User Story 4 — Disaster Recovery & Backup Assurance (Priority: P3)
As a system administrator, I want automated daily PostgreSQL database backups and a documented restore drill, so that data loss in any catastrophic failure is bounded by RPO < 24 hours and RTO < 2 hours.

**Independent Test:**
Execute the automated backup script. Verify that a compressed SQL dump is generated with timestamp in `Africa/Cairo`, copied to an isolated backup directory, and successfully restored into a test database container.

**Acceptance Scenarios:**
1. **Given** the daily cron trigger, **When** executed, **Then** an off-volume PostgreSQL dump is generated and pruned according to the 30-day retention policy.
2. **Given** a disaster recovery test, **When** the latest backup dump is restored into a clean PostgreSQL container, **Then** all relational tables, indexes, and constraints are 100% verified without data loss.

---

## Requirements & Business Rules

### Functional & Technical Requirements
- **FR-015 (Storage Schema):** Relational tables and binary `bytea` storage for documents capped at 5 MB (JPEG, PNG, PDF only).
- **CMP-004 (Persistence Layer):** Single Django ORM data access layer with PgBouncer connection pooling. All schema changes managed via Django migrations. No secondary ORMs.
- **CMP-008 (Operations Runtime):** Multi-container Docker Compose configuration with Nginx reverse proxy, TLS termination, static SPA hosting, and security headers.
- **NFR-003 (Monetary Integrity):** All monetary fields configured strictly as `models.DecimalField(max_digits=10, decimal_places=2)`.
- **NFR-004 (Security Posture):** Nginx security headers (`HSTS`, `CSP`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`).
- **NFR-005 (Test Coverage):** GitHub Actions on every pull request runs Ruff, pytest (API and payments), ESLint with TypeScript strict, Vitest (React units), and Playwright (critical browser flows, including checkout owned by later prompts). This prompt owns the toolchain and the CI gate; each later prompt must map its acceptance scenarios onto that suite.
- **NFR-006 (Error Observability) — unresolved conflict:** SRS and ADR-004 require Sentry browser and Django SDKs with passwords, card references, and other PII scrubbed before egress. Constitution Principle V forbids a hosted Sentry dependency and requires application errors to be logged in PostgreSQL. The generated spec must keep both statements and mark the choice as a clarification; do not implement a hosted Sentry project until that conflict is resolved. PostgreSQL error rows remain mandatory and must stay scrubbed.
- **NFR-007 (Backup Recovery):** Automated daily off-volume backups; RPO < 24h, RTO < 2h.
- **TRK-001 (Migration Safety):** Automated verification scripts ensuring data integrity during database schema provisioning.
- **TRK-003 (Storage Bloat Mitigation):** Enforce strict 5 MB per file upload cap to prevent database bloat.

### Constitutional Constraints (Constitution v1.6.0)
- **Principle I:** PostgreSQL 16+ fronted by PgBouncer. Single Django ORM. Strict `NUMERIC(10, 2)`. Uploaded files in `bytea` capped at 5 MB. JPEG, PNG, PDF only. SVG/HTML/executables rejected. No external object storage (S3/R2/MinIO). Daily backups retained for 30 days in `Africa/Cairo`.
- **Principle V:** Local, staging, and production share the identical 6-service Docker Compose topology. Secrets from environment only. Django `DEBUG=False` in staging and production. Application errors logged directly into PostgreSQL. No hosted Sentry dependency.
- **Principle VII:** Modular monolith with Clean Architecture. Domain layer free of Django/DRF dependencies.

---

## Edge Cases & Error Handling
1. **Database Connection Saturation:** Under sudden traffic surges, PgBouncer maintains transaction-level pooling, queuing client requests gracefully without dropping database connections.
2. **Nginx Client Disconnect During Upload:** Partial binary stream uploads are aborted cleanly; database transactions roll back if the full file is not received.
3. **Secret Key Absence:** Django container must fail fast at startup if `SECRET_KEY`, `POSTGRES_PASSWORD`, or other critical environment variables are unset.
4. **Log Scrubbing:** Application logs and stored database error rows must sanitize and exclude sensitive tokens, passwords, CSRF tokens, and binary file bytes.

---

## Success Criteria & Measurable Outcomes
- **SC-001:** Docker Compose starts all 6 services with zero errors in under 45 seconds.
- **SC-002:** Database schema successfully migrates with 100% of money columns explicitly created as `numeric(10, 2)`.
- **SC-003:** Nginx achieves an "A" rating on Mozilla HTTP Observatory headers audit.
- **SC-004:** Backup restore drill completes in < 15 minutes, restoring 100% of tables and records.
