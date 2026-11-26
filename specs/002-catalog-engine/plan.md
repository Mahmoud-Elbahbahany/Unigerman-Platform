# Implementation Plan: 100-Product Bilingual Educational Catalog & Redis Caching Engine

**Branch**: `002-catalog-engine` | **Date**: 2026-11-25 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from [spec.md](spec.md)

## Summary

Implement the public course catalog in a Django app (`backend/catalog/`), persisting 100 standardized educational services across 11 categories in PostgreSQL 16+ via the Django ORM. Provide public REST endpoints (`/api/v1/categories/`, `/api/v1/products/`, `/api/v1/products/{slug}/`, `/api/v1/products/{slug}/image/`), backed by a Redis single-collection cache-aside caching engine with sub-35ms response targets and O(1) cache key invalidation triggered by Django post-save/post-delete signals upon staff Django Admin edits. Provide an idempotent seeding command (`python manage.py seed_catalog`) importing the bilingual catalog dataset adhering to fixed-scale monetary precision (`NUMERIC(10, 2)`), preserving live administrative modifications.

## Problem Statement

Prospective Egyptian applicants and parents evaluating German university study and migration pathways encounter fragmented, opaque pricing and inconsistent consulting tiers across traditional agencies. To eliminate opaque and fragmented pricing, the platform standardizes the migration lifecycle into 100 discrete offerings priced upfront in Egyptian Pounds (EGP 450.00 to EGP 45,500.00).

To serve high-volume unauthenticated public traffic without degrading database connection pools or suffering from piaster floating-point corruption, the platform requires:
1. Relational models (`Category` and `Product`) preserving fixed-scale decimal integrity down to 0.01 EGP.
2. Redis caching delivering sub-35ms read latencies, with sub-100ms cache invalidation when staff update prices in Django Admin (addressing [RSK-004](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/Docs/project-overview/04-project-roadmap.md) operational price adjustments).
3. Direct streaming of binary product imagery from PostgreSQL `bytea` without relying on third-party cloud object storage or bloating JSON payloads, protected by reverse-proxy caching.
4. An idempotent 100-product bilingual seeding mechanism to ensure catalog parity across development, staging, and production environments without overwriting live staff edits.

## Goals & Non-Goals

### Goals
- **Relational Catalog Models**: PostgreSQL `Category` and `Product` models with `on_delete=PROTECT` on category relationships, indexed slugs, `image_mime_type`, and fixed-scale `NUMERIC(10, 2)` currency fields serialized via existing `MonetaryDecimalField`.
- **Public REST API**: Public endpoints for listing categories, paginated product browsing (20 items/page, customizable via `?page_size=` up to 100), category filtering (`?category=`), and slug-based product retrieval.
- **Image Streaming**: Endpoint `GET /api/v1/products/{slug}/image/` streaming raw `bytea` bytes with `Content-Type: image/jpeg|image/png` and HTTP caching headers (`Cache-Control: public, max-age=86400`, `ETag` derived from `updated_at`), fronted by Nginx reverse proxy caching.
- **Redis Cache-Aside Caching**: Pre-serialized JSON caching in Redis using Django core's configured `RedisCache` backend (`unigerman:catalog:products:all`, `unigerman:catalog:categories:all`, `unigerman:catalog:products:detail:{slug}`) with 24h TTL, achieving p95 latency < 35ms with in-process slicing and stateless PostgreSQL fallback.
- **Automated O(1) Invalidation**: Django signals executing atomic O(1) deletion of known catalog cache keys in < 100ms via `cache.delete_many()` inside `transaction.on_commit()` whenever catalog records are saved or deleted in Django Admin.
- **Bilingual Catalog Seeding**: Management command `python manage.py seed_catalog` populating all 11 categories and 100 products from [03-course-and-service-catalog.md](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/Docs/project-overview/03-course-and-service-catalog.md) using non-destructive `get_or_create` / `bulk_create(..., ignore_conflicts=True)`.
- **Automated Verification**: Unit and integration test suites covering models, serializers, views, image streaming, magic-byte upload validation, signal invalidation, and cache failover.

### Non-Goals
- **Client-Side React SPA Components**: Catalog UI screens, React Router pages, and TanStack Query client fetching are decoupled and scheduled for Step 03 ([specs/003-react-spa](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs)).
- **Shopping Cart & Checkout**: Session/local cart state and order creation workflows belong to Step 04 ([specs/004-cart](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs)) and Step 07 ([specs/007-checkout](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs)).
- **Public Product Creation API**: Catalog mutation is restricted to SuperAdmin staff via Django Admin; no public POST/PUT/DELETE catalog endpoints are created.
- **External Object Storage**: S3, Cloudflare R2, and MinIO are excluded per Constitution Principle I; all images reside in PostgreSQL `bytea`.

## Proposed Architecture

Architectural trade-offs for caching, image streaming, and seeding are evaluated in [Alternatives Considered](#alternatives-considered) and mitigated in [Risks & Mitigations](#risks--mitigations).

```mermaid
flowchart TD
    Client["Anonymous Visitor / Client"] -->|HTTP GET /api/v1/...| Nginx["Nginx Reverse Proxy<br/>(proxy_cache for /products/*/image/)"]
    
    Nginx -->|Proxy Pass| DRF["Django REST Framework API Layer<br/>(CategoryListView, ProductListView, ProductDetailView, ProductImageView)"]
    
    DRF -->|Invoke Use Cases| App["Application Layer (Clean Architecture)<br/>ListCategories, ListProducts, GetProductDetail, GetProductImage"]
    
    App -->|1. Check Active Cache| RedisCache["Django Core RedisCache<br/>- unigerman:catalog:products:all<br/>- unigerman:catalog:categories:all<br/>- unigerman:catalog:products:detail:{slug}"]
    
    App -->|2. Cache Miss: Fetch via Adapter| Repo["DjangoProductRepository / DjangoCategoryRepository<br/>(Encapsulates .defer('image_data'))"]
    
    Repo -->|Port 6432 (Transaction Mode)| PgBouncer["PgBouncer Connection Pooler"]
    
    PgBouncer -->|Query Execution| Postgres[("PostgreSQL 16+ Database<br/>- categories (id, name_en, name_ar, sort_order)<br/>- products (slug, NUMERIC, bytea image_data, image_mime_type, is_active)")]
    
    Postgres -.->|Staff Admin Edit Signal| Signals["Django Post-Save / Post-Delete Signals"]
    Signals -->|transaction.on_commit<br/>O(1) cache.delete_many| RedisCache
```

## Technical Context

**Language/Version**: Python 3.12+

**Primary Dependencies**: Django 6.1.3, Django REST Framework, Django core RedisCache (`django.core.cache.backends.redis.RedisCache`), Gunicorn, psycopg, Celery

**Storage**: PostgreSQL 16+ fronted by PgBouncer port 6432 (`NUMERIC(10, 2)` monetary scale, `bytea` image storage <= 5 MB with deferred loading, `image_mime_type VARCHAR(64)`), Redis 7+ for cache-aside catalog keys

**Testing**: `pytest`, `pytest-django`, `pytest-mock`, `ruff` for code linting and formatting

**Target Platform**: Linux VPS container environment via Docker Compose v2

**Project Type**: Clean Architecture Modular Monolith Django app (`backend/catalog/`)

**Performance Goals**:
- Cached catalog API responses p95 < 35ms under local and staging test loads.
- Image streaming endpoint response < 50ms for existing binary images (cached at Nginx).
- Cache invalidation completes in < 100ms upon Django Admin save/delete.
- Database seeding command completes in < 10 seconds for all 100 products.

**Constraints**:
- Single-ORM governance: all queries managed strictly through Django ORM and migrations.
- Exact monetary precision: reuse `MonetaryDecimalField` from `backend/common/serializers.py` (`models.DecimalField(max_digits=10, decimal_places=2)`, `coerce_to_string=True`).
- Zero external cloud object storage: binary images stored in PostgreSQL `bytea` capped at 5 MB (JPEG/PNG only) with runtime magic byte validation.
- Queryset optimization: `DjangoProductRepository` encapsulates `.defer('image_data')` internally on listing queries to prevent PostgreSQL buffer pool thrashing.
- Unauthenticated public access: catalog endpoints permit public reads without authentication.
- Observability: route Redis failover warnings to `logging.getLogger("unigerman.catalog")` to utilize `PostgreSQLLogHandler`.

**Scale/Scope**: 11 operational categories, 100 standardized educational services (~50 KB uncompressed JSON), 4 REST endpoints, 1 database seed command, 1 signal invalidator.

## Alternatives Considered

As recorded in [research.md](research.md):
1. **Caching Architecture**:
   - *Option A: Single-Collection Cache-Aside in Redis with O(1) Invalidation (Selected)*: Low read latency (< 25ms), predictable invalidation semantics, and immediate cache eviction upon admin updates. Slices in-process (< 1ms), achieving 100% cache hits across all client query parameters (`?category=`, `?page=`, `?page_size=`). Deletes known keys via `cache.delete_many()` in < 1ms without blocking `KEYS` or multi-round-trip `SCAN`.
   - *Option B: Query-Coordinate Key Invalidation (`products:list:{cat}:{page}:{size}`)*: Rejected due to severe cache fragmentation across customizable page sizes (up to 100), frequent cache misses, and risk of cache drift.
   - *Option C: Speculative Concurrency Mitigations (Distributed Mutexes, XFetch, Celery Queues, Namespace Versioning)*: Rejected per Zoom Out standard as extreme over-engineering for a static 50 KB dataset.
2. **Product Image Delivery**:
   - *Option A: Dedicated Streaming Route with Nginx Proxy Caching (Selected)*: Separates binary payload streaming from metadata JSON, keeps API payloads light, enables browser-level HTTP caching (`max-age=86400` with `ETag`), and prevents Gunicorn worker exhaustion via Nginx `proxy_cache`.
   - *Option B: Inlined Base64 inside Product JSON*: Rejected due to 33% payload bloat, slower JSON parsing, and cache invalidation thrashing.
   - *Option C: Disk Offloading via Nginx `X-Accel-Redirect` / `sendfile`*: Rejected because dumping PostgreSQL `bytea` streams onto shared container volumes violates Constitution Principle I and introduces disk lifecycle race conditions.
3. **Database Seeding Strategy**:
   - *Option A: Non-Destructive Management Command via `get_or_create` (Selected)*: Safe to re-run in CI and deployments without creating duplicates and without overwriting live staff price adjustments or image metadata entered in Django Admin.
   - *Option B: `update_or_create`*: Rejected because it overwrites live quarterly operational adjustments and wipes image links.
   - *Option C: Raw SQL Dumps*: Rejected due to lack of ORM validation and portability across test environments.

## Risks & Mitigations

1. **Redis Downtime / Connection Timeout**:
   - *Risk*: If Redis is unreachable, catalog views could raise unhandled 500 errors, degrading public catalog availability.
   - *Mitigation*: The caching service catches Redis connection errors, logs a structured warning to `unigerman.catalog`, and immediately executes direct PostgreSQL queries via PgBouncer. PgBouncer transaction mode connection pooling multiplexes connections to absorb failover traffic spikes without requiring stateful in-process memory caches that cause price drift across workers.
2. **PostgreSQL Buffer Pool Thrashing & Worker Saturation from Image Binary**:
   - *Risk*: Loading `image_data` `bytea` fields during product list queries thrashes PostgreSQL memory, and concurrent binary downloads exhaust Gunicorn worker threads.
   - *Mitigation*: `DjangoProductRepository` explicitly encapsulates `.defer('image_data')` on listing queries. Raw binary bytes are read solely within `ProductImageView`. Nginx reverse proxy caching (`proxy_cache`) caches binary responses at the perimeter, serving repeat requests without touching Django workers or PostgreSQL.
3. **Currency Conversion & Exchange Rate Volatility (RSK-004)**:
   - *Risk*: Fluctuations between EUR and EGP affect gross margins on European study packages.
   - *Mitigation*: Finance reviews and updates EGP catalog prices quarterly in Django Admin; saving updates immediately evicts `unigerman:catalog:products:all` and `unigerman:catalog:products:detail:{slug}`, ensuring updated EGP prices reflect across all catalog consumers immediately.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

- **Principle I (Persistence & Exact Monetary Integrity)**: **PASS**. All catalog data stored in PostgreSQL 16+ via Django ORM. `price_egp` is `NUMERIC(10, 2)` serialized as a string via `MonetaryDecimalField`. Image data stored in `bytea` <= 5 MB with `image_mime_type VARCHAR(64)` (JPEG/PNG only). Redis used strictly as cache-aside store with 24h TTL.
- **Principle II (Two-Server Architecture & REST Boundary)**: **PASS**. Catalog services are exposed strictly through DRF REST endpoints returning JSON (and binary stream for images). Standard pagination (20 items/page, max 100). No direct database access from frontend.
- **Principle III (Security-First & Staff Isolation)**: **PASS**. Public catalog reads are unrestricted. Catalog modifications are restricted to SuperAdmin staff in Django Admin on the isolated backend host.
- **Principle IV (Abstracted Payment Gateway)**: **PASS**. N/A for this catalog feature (catalog models do not handle checkout; they provide the authoritative pricing and items for later checkout).
- **Principle V (Topology & Observability)**: **PASS**. Uses the established 6-service Docker Compose topology (`postgres`, `redis`, `django`, `nginx`). Structured JSON logs emitted via `unigerman.catalog`.
- **Principle VI (Bilingual RTL-Ready UX)**: **PASS**. All categories and products store localized `name_en`/`name_ar`, `title_en`/`title_ar`, and `description_en`/`description_ar`.
- **Principle VII (Modular Monolith & Clean Architecture)**: **PASS**. Structured as an independent bounded context in `backend/catalog/` with clear boundary between domain entities, application use cases, and infrastructure adapters.

## Project Structure

### Documentation (this feature)

```text
specs/002-catalog-engine/
├── [Create] plan.md              # This implementation plan
├── [Create] research.md          # Phase 0: Technology evaluations & architectural decisions
├── [Create] data-model.md        # Phase 1: Relational models, schemas, and Redis cache contracts
├── [Create] quickstart.md        # Phase 1: Runnable validation scenarios and test commands
├── contracts/                    # Phase 1: OpenAPI 3.1.0 specifications
│   └── [Create] catalog-api.json # OpenAPI spec for categories, products, and image streaming
└── checklists/
    └── [Create] requirements.md  # Spec quality checklist (16/16 passing)
```

### Source Code (repository root)

```text
backend/
├── catalog/                                    # Dedicated Catalog Bounded Context
│   ├── [Create] __init__.py
│   ├── [Create] apps.py                        # CatalogConfig with signal registration
│   ├── [Create] admin.py                       # Django Admin models for Category & Product with image upload validation
│   ├── domain/                                # Clean Architecture Domain Layer
│   │   ├── [Create] __init__.py
│   │   ├── [Create] entities.py                # ProductEntity, CategoryEntity
│   │   └── [Create] repositories.py            # Repository interfaces / ports
│   ├── application/                           # Clean Architecture Application Layer
│   │   ├── [Create] __init__.py
│   │   ├── [Create] use_cases.py               # ListCategories, ListProducts, GetProductDetail, GetProductImageUseCase
│   │   └── [Create] services.py                # CatalogCacheService interface
│   ├── infrastructure/                        # Clean Architecture Infrastructure Adapters
│   │   ├── [Create] __init__.py
│   │   ├── [Create] models.py                  # Category & Product Django ORM models (image_data, image_mime_type)
│   │   ├── [Create] repositories.py            # DjangoCategoryRepository, DjangoProductRepository (.defer('image_data'))
│   │   ├── [Create] serializers.py             # CategorySerializer, ProductListSerializer, ProductDetailSerializer
│   │   ├── [Create] pagination.py              # CatalogPagination (default 20, max 100)
│   │   ├── [Create] views.py                   # DRF API views (CategoryListView, ProductListView, ProductDetailView, ProductImageView)
│   │   ├── [Create] cache.py                   # Single-collection Redis cache-aside implementation & failover
│   │   ├── [Create] signals.py                 # Post-save/delete O(1) cache.delete_many invalidation
│   │   ├── fixtures/
│   │   │   └── [Create] catalog_data.json      # Static 100-product seed fixture dataset
│   │   ├── migrations/                        # Database migrations (0001_initial.py)
│   │   │   ├── [Create] __init__.py
│   │   │   └── [Create] 0001_initial.py
│   │   └── management/
│   │       ├── [Create] __init__.py
│   │       └── commands/
│   │           ├── [Create] __init__.py
│   │           └── [Create] seed_catalog.py    # Idempotent non-destructive seed command (get_or_create)
│   └── [Create] urls.py                        # URL routing for catalog endpoints
├── config/
│   ├── [Modify] settings.py                    # Register catalog app
│   └── [Modify] urls.py                        # Mount /api/v1/ -> catalog.urls
├── [Modify] pyproject.toml                     # Add "catalog" to known-first-party in Ruff config
└── tests/
    └── catalog/                               # Pytest test suite for catalog engine (partitioned by user story)
        ├── [Create] __init__.py
        ├── [Create] test_catalog_list.py       # [US1] Category and Product list API tests & pagination
        ├── [Create] test_product_detail_and_image.py # [US2] Detail endpoint, bytea streaming, magic byte validation
        ├── [Create] test_cache_invalidation.py # [US3] Redis single-collection caching, O(1) signal invalidation, failover
        └── [Create] test_seed_catalog.py       # [US4] Non-destructive seeding verification & parity tests
```

## Complexity Tracking

No constitution violations detected. Standard Django ORM, DRF, and Django core Redis caching patterns applied.
