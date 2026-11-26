# Technical Research & Architectural Decisions: Catalog Engine

**Feature**: 100-Product Bilingual Educational Catalog & Redis Caching Engine  
**Branch**: `002-catalog-engine`  
**Date**: 2026-11-25  
**Spec Reference**: `specs/002-catalog-engine/spec.md`  

---

## 1. Redis Cache-Aside & Dynamic Invalidation Pattern

### Context
Public catalog discovery (`GET /api/v1/products/`, `GET /api/v1/categories/`, and `GET /api/v1/products/{slug}/`) constitutes the overwhelming majority of incoming read traffic. To guarantee sub-35ms p95 latency under concurrent loads while preventing connection exhaustion at PgBouncer and CPU saturation on PostgreSQL, a cache-aside caching pattern backed by Redis is mandated by Constitution Principle I and SRS `FR-001`.

### Research Findings & Architectural Decisions
1. **Cache Pattern & Layer**:
   - **Decision**: Implement the Cache-Aside pattern at the Django REST Framework view/service layer using Django's standard cache framework (`django.core.cache.cache` backed by Redis).
   - **Cache Key Hierarchy**:
     - `unigerman:catalog:categories:all`: Complete serialized list of all 11 active categories sorted by `sort_order`.
     - `unigerman:catalog:products:all`: Full serialized collection of active products, sliced and filtered in-process (< 1ms).
     - `unigerman:catalog:products:detail:{slug}`: Full serialized detail payload for a specific product slug.
   - **TTL Strategy**: 24-hour default TTL (86,400 seconds) for all catalog keys.

2. **Invalidation Mechanism**:
   - **Decision**: Invalidate primary collection keys via atomic O(1) `cache.delete_many(["unigerman:catalog:categories:all", "unigerman:catalog:products:all"])` inside `transaction.on_commit()`, followed by slug detail sweep.
   - **Fault-Tolerant Fallback**: In the event that Redis connection fails, times out, or Redis is down, the cache client logs a structured warning to `unigerman.catalog` and seamlessly falls back to querying PostgreSQL directly via Django ORM without bubbling a 500 error to the client.

### Alternatives Considered
- **Granular Key Invalidation**: Only invalidating specific product detail keys and the first page of product lists.
  - *Rejected*: Invalidation logic becomes fragile and complex when products change categories, sort orders, or active flags, causing stale pagination and filter inconsistencies. A full wildcard catalog purge on admin updates is negligible in cost since catalog updates happen infrequently (e.g. quarterly price revisions) compared to read volume.
- **HTTP Reverse Proxy Caching for JSON REST API (Nginx FastCGI/Proxy Cache)**:
  - *Rejected for API JSON*: Lacks programmatic awareness of Django model lifecycle events and dynamic query parameters, and creates multiple caching tiers that complicate cache invalidation. (Note: Nginx `proxy_cache` is retained at the perimeter strictly for the dedicated binary image streaming endpoint).

---

## 2. PostgreSQL Relational Persistence & Monetary Scale

### Context
Constitution Principle I strictly dictates that all persistent data must be managed exclusively through the Django ORM and PostgreSQL 16+ fronted by PgBouncer transaction pooling. Currency must use exact `NUMERIC(10, 2)` representations, serialized as strings to prevent binary IEEE 754 floating-point corruption.

### Research Findings & Architectural Decisions
1. **Relational Schema**:
   - **`Category` Model**:
     - `id`: `models.SlugField(max_length=64, primary_key=True)` (e.g., `german-language`, `visa-services`).
     - `name_en`: `models.CharField(max_length=128)`
     - `name_ar`: `models.CharField(max_length=128)`
     - `sort_order`: `models.PositiveIntegerField(default=0, db_index=True)`
     - `Meta`: `db_table = 'categories'`, `ordering = ['sort_order']`.
   - **`Product` Model**:
     - `id`: `models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)`
     - `slug`: `models.SlugField(max_length=255, unique=True, db_index=True)`
     - `category`: `models.ForeignKey(Category, on_delete=models.PROTECT, related_name='products')`
     - `title_en`: `models.CharField(max_length=255)`
     - `title_ar`: `models.CharField(max_length=255)`
     - `description_en`: `models.TextField()`
     - `description_ar`: `models.TextField()`
     - `price_egp`: `models.DecimalField(max_digits=10, decimal_places=2)`
     - `image_data`: `models.BinaryField(null=True, blank=True)` (raw binary storage in PostgreSQL `bytea`, deferred by default)
     - `image_mime_type`: `models.CharField(max_length=64, blank=True)`
     - `is_active`: `models.BooleanField(default=True, db_index=True)`
     - `created_at`: `models.DateTimeField(auto_now_add=True, db_index=True)`
     - `Meta`: `db_table = 'products'`, `ordering = ['category__sort_order', 'created_at']`.
     - `indexes`: Composite index on `['is_active', 'category', 'created_at']` for high-speed filtered catalog queries.

2. **Monetary Precision**:
   - `price_egp` is serialized via DRF `DecimalField(coerce_to_string=True, max_digits=10, decimal_places=2)`. This ensures responses emit `"32800.00"` rather than `32800.0`.

### Alternatives Considered
- **Integer Piaster Storage (e.g., storing 32,800.00 EGP as 3,280,000 piasters)**:
  - *Rejected*: While common in some payment systems, Constitution Principle I explicitly standardizes on `PostgreSQL NUMERIC(10, 2)` across all models, migrations, and ADR contracts.

---

## 3. High-Performance Binary Image Storage & Streaming

### Context
Product imagery is required for visual discovery. Constitution Principle I mandates storing binary files directly in PostgreSQL `bytea` columns capped at 5 MB (JPEG and PNG formats only), while strictly prohibiting external cloud object storage (S3, R2, MinIO).

### Research Findings & Architectural Decisions
1. **Separation of Image Binary from JSON Metadata**:
   - Product list and detail JSON serializers do not serialize raw binary bytes or large base64 strings. Instead, serializers expose `has_image: bool` (derived from `bool(obj.image_data)` or `bool(obj.image_mime_type)`).
   - The Django ORM querysets in catalog views explicitly defer `image_data` using `.defer('image_data')` to prevent memory bloat and buffer cache thrashing when listing products.

2. **Dedicated Binary Streaming Endpoint**:
   - **Endpoint**: `GET /api/v1/products/{slug}/image/`
   - **Response**: Streams binary bytes directly using Django's `HttpResponse` or `FileResponse` with the appropriate `Content-Type: image/jpeg` or `image/png`.
   - **HTTP Caching**: Emits `Cache-Control: public, max-age=86400` and `ETag` (computed from product UUID/update timestamp) to enable client and browser caching, offloaded and cached by reverse proxy (Nginx `proxy_cache`), offloading backend requests.
   - **Missing Image Handling**: If `image_data` is null or empty, the endpoint returns HTTP 404 with standard structured error JSON `{"error": "Product not found"}`.

### Alternatives Considered
- **Base64 Data URIs in JSON Payload**:
  - *Rejected*: Inlining a 2MB image as base64 inside JSON increases payload size by ~33%, blocks concurrent image downloads, invalidates JSON cache unnecessarily, and degrades parsing performance.
- **Local Host Disk File Mounts**:
  - *Rejected*: Inconsistent across separate container filesystems and complicates database backups and restore drills.

---

## 4. Idempotent 100-Product Catalog Seeding

### Context
The catalog requires exact seeding of 100 standardized educational services across 11 categories as defined in `Docs/project-overview/03-course-and-service-catalog.md`. The seeding must be executable in CI, staging, and production without corrupting data or duplicating records.

### Research Findings & Architectural Decisions
1. **Catalog Definition Structure**:
   - Maintain a canonical, version-controlled JSON/Python fixture dataset containing the 11 categories and 100 products with exact slugs, localized English/Arabic titles and descriptions, and published price points.
2. **Management Command Execution**:
   - Implement `python manage.py seed_catalog`.
   - The command uses `Category.objects.get_or_create(...)` and `Product.objects.get_or_create(...)` keyed on unique identifiers (`Category.id` and `Product.slug`), preventing overwriting live administrative edits or uploaded product images.
   - Products are seeded with `image_data=None` (`hasImage=False`); imagery can be uploaded subsequently via Django Admin.
   - The entire command executes inside a PostgreSQL `transaction.atomic()` block.
   - After successful execution, the command purges all Redis catalog cache keys.

---

## 5. Clean Architecture & Modular Monolith Organization

### Context
Constitution Principle VII mandates Clean Architecture within bounded contexts. Domain entities and business logic must remain decoupled from framework dependencies (Django, DRF, Celery).

### Research Findings & Architectural Decisions
- The feature is encapsulated within a dedicated bounded context app: `backend/catalog/`.
- **Domain Layer (`backend/catalog/domain/`)**:
  - Pure Python domain models: `CategoryEntity`, `ProductEntity`.
  - Repository interfaces (ports): `CategoryRepositoryInterface`, `ProductRepositoryInterface`.
  - Business rules & invariant validation (slug format, positive prices, piaster bounds).
- **Application Layer (`backend/catalog/application/`)**:
  - Use cases: `ListCategoriesUseCase`, `ListProductsUseCase`, `GetProductDetailUseCase`, `GetProductImageUseCase`.
- **Infrastructure Layer (`backend/catalog/infrastructure/`)**:
  - Django ORM models (`Category`, `Product`), database migrations.
  - Django ORM repository implementations conforming to domain ports.
  - Django REST Framework views, serializers, pagination, and URL routes.
  - Signals for Redis cache invalidation.
  - Database management command `seed_catalog`.

---

## Summary of Decisions

| Topic | Selected Approach | Key Justification |
| :--- | :--- | :--- |
| **Cache Pattern** | Single-collection cache in Redis with 24h TTL (`products:all`) | Sub-35ms response, zero key explosion, in-process slicing |
| **Invalidation** | Explicit atomic `delete_many` on signals (`categories:all`, `products:all`) | Guarantees instant consistency across all list/detail views without expensive wildcard scans |
| **Monetary Type** | PostgreSQL `NUMERIC(10, 2)` serialized as string | Zero piaster rounding error; satisfies Principle I |
| **Image Delivery** | Dedicated `GET /products/{slug}/image/` route with Nginx `proxy_cache` | Prevents JSON bloat; enables edge reverse-proxy caching (`max-age=86400`, `ETag`) |
| **Seeding** | Idempotent `get_or_create` management command | Non-destructive seeding; parity across local, staging, and production |
| **Architecture** | Clean Architecture modular monolith in `backend/catalog/` | Modular boundaries, decoupled domain per Principle VII |
