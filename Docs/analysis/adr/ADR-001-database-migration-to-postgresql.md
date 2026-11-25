# ADR-001: Architecture Decision Record — Database Migration to PostgreSQL 16 with Django ORM
- **Status:** Accepted (Updated per Product Tech Stack Specification)
- **Date:** 2026-11-23
- **Deciders:** Product Owner, Lead Software Architect
- **Technical Domain:** Data Persistence, ACID Integrity & ORM Selection

---

## Context
The legacy/audited UniGerman platform utilized PocketBase (embedded SQLite) for records and file serving. For an educational e-commerce platform processing live transactions in Egyptian Pounds (EGP) with Paymob webhooks, SQLite's file-based locking introduces write-lock contention, lack of robust connection pooling, and concurrency bottlenecks.

## Options Considered

| Option | Pros | Cons |
| :--- | :--- | :--- |
| **Option A: Retain PocketBase / SQLite** | Rapid prototyping. | Write-lock contention; lacks enterprise connection pooling; unsuited for concurrent order transactions. |
| **Option B: PostgreSQL 16+ via Django ORM & PgBouncer** | Mature ACID transactions; strict relational integrity; Django migrations; connection pooling via PgBouncer; enterprise reliability; native `NUMERIC(10, 2)` monetary handling; integrated bytea file storage. | Requires dedicated PostgreSQL and PgBouncer containers. |
| **Option C: Node/TypeScript ORM (Prisma / Drizzle) or SQLAlchemy** | JavaScript/TypeScript synergy. | Disallowed by product specification (Django ORM is the single data layer; SQLAlchemy and TS ORMs are explicitly excluded). |

## Decision
**Adopt Option B: PostgreSQL 16+ managed exclusively through the Django 6.1 ORM with PgBouncer connection pooling.**
1. **Engine:** PostgreSQL 16 or newer in Docker, fronted by **PgBouncer** connection pooling.
2. **Data Layer:** Single data layer: **Django ORM and Django migrations**. (No SQLAlchemy, Alembic, Prisma, or Drizzle).
3. **Monetary Storage:** All monetary columns strictly use `PostgreSQL NUMERIC` with a fixed scale of 2 (`NUMERIC(10, 2)`). Floating point or double columns are forbidden to prevent piaster rounding loss.
4. **File Storage:** Uploaded file bytes are stored directly in PostgreSQL (`bytea`) with metadata in normal tables, under strict size caps enforced at Nginx and Django. (No external Cloudflare R2, AWS S3, or MinIO).
5. **Caching:** **Redis** operates as cache-aside for catalog JSON and Celery broker. Login sessions remain in Django's database session store.

## Consequences
### Positive
- Strict ACID transaction guarantees across order creation, inventory, and Paymob webhook callbacks.
- Exact monetary accounting in EGP and piasters with zero floating-point math issues.
- Standardized Django migration workflow with automated schema integrity.
- Simplified operational footprint without third-party object storage dependencies.

### Negative / Follow-ups
- Storing files in `bytea` requires enforcing upload limits (e.g., max 5MB for student docs) in Nginx and Django to prevent database bloat.
- Daily automated PostgreSQL backups must include off-volume storage and regular restore checks.

## Related Traceability
- Implements: `BR-001`, `BR-003`, `BR-004`, `BR-005`
- Components: `CMP-004` (Persistence Layer / PostgreSQL), `CMP-003` (Order & Payment Engine)
