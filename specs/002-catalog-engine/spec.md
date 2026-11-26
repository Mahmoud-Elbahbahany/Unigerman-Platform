# Feature Specification: 100-Product Bilingual Educational Catalog & Redis Caching Engine

**Feature Branch**: `002-catalog-engine`

**Created**: 2026-11-25

**Status**: Draft

**Input**: User description: "Docs/Specify-prompts/Specify-02-course-catalog-and-categories.md"

## Clarifications

### Session 2026-11-25

- Q: How should product image binaries stored in PostgreSQL bytea be delivered to clients? → A: Dedicated endpoint GET /api/v1/products/{slug}/image/ returning raw binary bytes with Content-Type and Cache-Control headers.
- Q: What should be the default sort ordering of products when calling GET /api/v1/products/? → A: Grouped by category display order, then by creation date (category__sort_order, created_at).
- Q: How should the 100-product seeding script initialize image_data and image_mime_type? → A: Initialize with image_data=None (hasImage=False); actual images uploaded via Django Admin.
- Q: What should be the invalidation scope in Redis when a product or category is modified in Django Admin? → A: Broad wildcard invalidation of all catalog keys (unigerman:catalog:*) on any product or category update/delete.
- Q: Should the catalog products list API allow client-customizable page size parameters? → A: Allow client override via ?page_size= up to a maximum cap of 100 (defaults to 20).
- Q: What JSON should GET /api/v1/products/, GET /api/v1/products/{slug}/, and GET /api/v1/categories/ return? → A: camelCase fields matching OpenAPI contracts; category is categoryId string; products list uses a page object with count, next, previous, and results; categories returns an unpaginated array sorted by sortOrder; detail is one object.
- Q: Which catalog responses are stored in Redis, and how is the key chosen? → A: Cache the full active-product list at unigerman:catalog:products:all and categories at unigerman:catalog:categories:all; filter and paginate from that cache; cache each detail at unigerman:catalog:products:detail:{slug}; do not store image bytes in Redis.
- Q: What should a second run of seed_catalog do to a product that already exists? → A: Insert missing categories and products only. Leave existing prices, bilingual text, active flag, and images unchanged.
- Q: What JSON body should the image URL return when the product is unknown, inactive, or has no image? → A: HTTP 404 with {"error": "Product not found"} for all three cases.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - High-Speed Public Catalog Discovery (Priority: P1)

As a prospective Egyptian student or parent, I want to request the complete list of educational services and categories so that I can discover language preparation, Studienkolleg admission, and visa dossier packages with transparent EGP pricing without having to register or log in.

**Why this priority**: Core commercial discovery surface for all 100 standardized educational services across 11 categories; delivers the primary marketing and browsing capability for Egyptian applicants without login barriers.

**Independent Test**: Send an HTTP GET request to `/api/v1/products/` and `/api/v1/categories/`. Verify HTTP 200 response containing all categories sorted by display order and active catalog items, each with verified English and Arabic titles/descriptions, category assignment, and exact decimal string price formatting matching PostgreSQL `NUMERIC(10, 2)`. Test filtering by category (`?category=language-courses`) and verify only matching products are returned. Test pagination override (`?page_size=50`).

**Acceptance Scenarios**:

1. **Given** an unauthenticated visitor, **When** `GET /api/v1/products/` is requested, **Then** HTTP 200 returns a page object (`count`, `next`, `previous`, `results`) of active products, 20 per page by default, ordered by `category__sort_order` then `created_at`, each result using camelCase fields (`id`, `slug`, `titleEn`, `titleAr`, `descriptionEn`, `descriptionAr`, `priceEgp`, `hasImage`, `isActive`, `categoryId`).
2. **Given** a specific category filter parameter, **When** `GET /api/v1/products/?category=language-courses` is requested, **Then** only active products assigned to that category are returned.
3. **Given** an invalid or non-existent category query parameter, **When** `GET /api/v1/products/?category=unknown-cat` is requested, **Then** an empty list is returned with HTTP 200 without throwing a server exception.
4. **Given** an unauthenticated visitor, **When** `GET /api/v1/categories/` is requested, **Then** HTTP 200 returns an array of all 11 categories sorted ascending by `sortOrder`, each with camelCase fields `id`, `nameEn`, `nameAr`, and `sortOrder`.
5. **Given** a client requesting custom pagination, **When** `GET /api/v1/products/?page_size=50` or `?page_size=100` is requested, **Then** the API respects the requested page size up to a maximum cap of 100 items per page.

---

### User Story 2 - Single Product Detail & Image Resolution (Priority: P1)

As a prospective applicant following a direct link or search result, I want to retrieve comprehensive details and binary imagery for a specific service using its unique slug so that I can review the detailed course syllabus, admission requirements, transparent pricing, and visual media.

**Why this priority**: Enables direct marketing links, SEO landing pages, and detailed educational syllabus/advising evaluation per service before student enrollment.

**Independent Test**: Request `GET /api/v1/products/complete-language-support-program/`. Verify full localized product detail payload is returned. Request `GET /api/v1/products/complete-language-support-program/image/` and verify raw binary image with correct `Content-Type` and `Cache-Control` is streamed. Request a non-existent slug `GET /api/v1/products/non-existent-course/` and verify HTTP 404 with structured error response. Request an inactive product and verify HTTP 404.

**Acceptance Scenarios**:

1. **Given** an existing active product slug, **When** `GET /api/v1/products/{slug}/` is invoked, **Then** the complete product entity is returned in under 30ms with localized metadata, price, and category reference.
2. **Given** an existing active product with an uploaded image, **When** `GET /api/v1/products/{slug}/image/` is requested, **Then** the endpoint streams raw binary image bytes directly with the corresponding MIME type (`image/jpeg` or `image/png`) and `Cache-Control: public, max-age=86400`.
3. **Given** a product without an image (`image_data` is null), **When** `GET /api/v1/products/{slug}/image/` is requested, **Then** HTTP 404 is returned with `{"error": "Product not found"}`.
4. **Given** an unknown product slug, **When** `GET /api/v1/products/{slug}/` or the image URL is requested, **Then** HTTP 404 is returned with `{"error": "Product not found"}`.
5. **Given** a product marked `is_active=False`, **When** a public user requests the detail or image URL, **Then** the API returns HTTP 404 with `{"error": "Product not found"}`.

---

### User Story 3 - Redis Cache-Aside & Dynamic Invalidation (Priority: P2)

As a system administrator, I want catalog queries cached in Redis and invalidated automatically upon content updates, so that database CPU load remains minimal while price and content updates reflect immediately across the platform.

**Why this priority**: Protects PostgreSQL database resources and PgBouncer connection pools from read saturation under traffic surges, while ensuring catalog updates by staff in Django Admin reflect instantly across all client queries.

**Independent Test**: Request `GET /api/v1/products/` twice. Verify the second request is served directly from Redis without hitting PostgreSQL. Modify a product title or price in Django Admin and verify that subsequent API requests immediately return the updated data due to wildcard cache key invalidation.

**Acceptance Scenarios**:

1. **Given** an initial cold cache miss, **When** `GET /api/v1/products/` or `GET /api/v1/categories/` executes, **Then** the full active product list and the category list are fetched from PostgreSQL and stored in Redis under `unigerman:catalog:products:all` and `unigerman:catalog:categories:all` with a 24-hour TTL. A product detail miss stores that one object at `unigerman:catalog:products:detail:{slug}`. Image bytes are not written to Redis.
2. **Given** a warm cache, **When** a list request includes a category filter, page, or `page_size`, **Then** the API filters and paginates the cached full list in process and responds in under 20ms without querying PostgreSQL. A cached detail slug is served from `unigerman:catalog:products:detail:{slug}` on the same terms.
3. **Given** an update, creation, or deletion of any product or category in Django Admin, **When** saved or deleted, **Then** Django post-save and post-delete signals execute a wildcard purge of all catalog-related Redis cache keys (`unigerman:catalog:*`) immediately.

---

### User Story 4 - Complete 100-Product Bilingual Database Seeding (Priority: P2)

As a content administrator, I want a comprehensive database seeding script importing all 100 standardized educational services across 11 categories so that the production, staging, and local environments maintain complete parity with business catalog specifications.

**Why this priority**: Establishes the authoritative product foundation representing all 100 educational offerings across 11 categories with 100% price and text parity as specified in business analysis artifacts (`Docs/project-overview/03-course-and-service-catalog.md`).

**Independent Test**: Run the management seed command `python manage.py seed_catalog` on an empty database. Query the database to verify exactly 11 categories and 100 products exist with correct slugs, localized English/Arabic titles and descriptions, `image_data=None` (`has_image` false), and exact price bands in EGP. Run the command again after changing one stored price and confirm that price, text, active flag, and image are unchanged and no duplicate rows appear.

**Acceptance Scenarios**:

1. **Given** an empty database, **When** the catalog seeding command is executed, **Then** all 11 categories and 100 products are inserted with complete English and Arabic content, valid category foreign keys, and `image_data=None` (`has_image` false).
2. **Given** the first seed execution, **When** inspecting product prices, **Then** every price matches the published price bands (single services EGP 450–9,100, packages EGP 10,000–21,000, turnkey VIP EGP 32,000–45,500) stored strictly as fixed-scale `NUMERIC(10, 2)`.
3. **Given** categories or products that already exist, **When** the seeding command runs again, **Then** it inserts only missing rows and does not change existing prices, bilingual text, `is_active`, or image bytes.

---

### Edge Cases

- **Redis Server Unavailability**: If the Redis caching service is unreachable, down, or encounters a connection timeout, the API must log a structured warning and fall back gracefully to direct PostgreSQL querying without raising a 500 Internal Server Error or dropping client requests.
- **Special Characters and Traversal in Slugs**: Slug path parameters must be strictly sanitized and validated against standard URL slug patterns (alphanumeric characters and hyphens), rejecting path traversal attempts, script tags, or SQL injection vectors with HTTP 404 or 400.
- **Price Serialization Accuracy**: All prices must be serialized strictly as exact two-decimal string values (e.g. `"32800.00"`, `"450.00"`), never formatted as numeric floats (`32800.0`), preventing binary IEEE 754 precision loss on frontend clients per Constitution Principle I.
- **Inactive Product Segregation**: Products with `is_active=False` must be excluded from public list endpoints (`GET /api/v1/products/`) and must return HTTP 404 on slug retrieval (`GET /api/v1/products/{slug}/`) and image retrieval (`GET /api/v1/products/{slug}/image/`).
- **Product Image Absence**: When a product exists but has no uploaded image (`image_data` is null), `GET /api/v1/products/{slug}/image/` returns HTTP 404 with `{"error": "Product not found"}`. The same body is used for an unknown slug and for an inactive product. The product detail JSON for an active product with no image returns `has_image: false`.
- **Category Deletion Protection**: A category containing associated products must be protected from accidental deletion in the database (`on_delete=models.PROTECT`), preventing orphan products or cascading product removals.
- **Pagination Boundary & Page Size Clamping**: Requesting a page beyond total available pages returns an empty results list with HTTP 200. Requesting `?page_size=` greater than 100 is clamped to 100; non-positive or non-integer page sizes fall back to the default of 20 items per page.
- **Embedded Image Data Constraints**: Product images stored in PostgreSQL `bytea` must adhere strictly to the 5 MB file size limit and magic-byte MIME type restrictions (JPEG, PNG only) established in Constitution Principle I, returning `has_image: true/false` in JSON representations and serving raw images via `GET /api/v1/products/{slug}/image/` to prevent JSON payload bloat.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST expose a public REST API endpoint `GET /api/v1/products/` that lists active educational catalog products ordered by default by `category__sort_order` ascending, then `created_at` ascending. The endpoint MUST support pagination defaulting to 20 items per page with client override via `?page_size=` up to a maximum cap of 100, and optional category filtering (`?category=<category slug>`). The HTTP 200 body MUST be a page object with `count`, `next`, `previous`, and `results`. Each result MUST use camelCase fields and `categoryId` string matching `contracts/catalog-api.json`.
- **FR-002**: System MUST expose a public REST API endpoint `GET /api/v1/products/{slug}/` that returns one JSON object for an active product, using camelCase fields: localized titles and descriptions (`titleEn`, `titleAr`, `descriptionEn`, `descriptionAr`), `categoryId` (slug string), `priceEgp` (decimal string), `hasImage`, `isActive`, and `createdAt`.
- **FR-003**: System MUST expose a public REST API endpoint `GET /api/v1/products/{slug}/image/` that streams raw binary image bytes directly from PostgreSQL `bytea` with appropriate `Content-Type` (`image/jpeg` or `image/png`) and HTTP caching header `Cache-Control: public, max-age=86400`. Unknown slugs, inactive products, and products with no image MUST each return HTTP 404 with `{"error": "Product not found"}`.
- **FR-004**: System MUST expose a public REST API endpoint `GET /api/v1/categories/` that returns all 11 categories ordered ascending by `sortOrder`, returning an unpaginated JSON array of category objects with camelCase fields `id`, `nameEn`, `nameAr`, and `sortOrder` per `contracts/catalog-api.json`.
- **FR-005**: All catalog endpoints MUST permit unauthenticated public access (Anonymous Visitor) without requiring session cookies or login credentials.
- **FR-006**: System MUST persist catalog data using the Django ORM in PostgreSQL 16+ via `Category` and `Product` models conforming to Constitution Principle I.
- **FR-007**: The `Category` model MUST define:
  - `id`: SlugField primary key (max length 64)
  - `name_en`: CharField (max length 128)
  - `name_ar`: CharField (max length 128)
  - `sort_order`: PositiveIntegerField
- **FR-008**: The `Product` model MUST define:
  - `id`: UUIDField primary key (default `uuid.uuid4`, editable=False)
  - `slug`: SlugField (unique, max length 255)
  - `category`: ForeignKey to `Category` with `on_delete=models.PROTECT`
  - `title_en`: CharField (max length 255)
  - `title_ar`: CharField (max length 255)
  - `description_en`: TextField
  - `description_ar`: TextField
  - `price_egp`: DecimalField with `max_digits=10` and `decimal_places=2`
  - `image_data`: BinaryField (nullable `bytea`, max 5 MB)
  - `image_mime_type`: CharField (max length 64, nullable)
  - `is_active`: BooleanField (default True)
  - `created_at`: DateTimeField (auto_now_add=True)
- **FR-009**: System MUST serialize `price_egp` as an exact decimal string (e.g. `"450.00"`, `"32800.00"`) across all API responses, strictly forbidding float representations per Constitution Principle I and BRL-003.
- **FR-010**: System MUST cache the full active-product JSON list at `unigerman:catalog:products:all` and the category list at `unigerman:catalog:categories:all`, each with a 24-hour TTL. List filtering and pagination MUST be applied to that cached list. Each active product detail object MUST be cached at `unigerman:catalog:products:detail:{slug}` with the same TTL. Image bytes MUST NOT be stored in Redis.
- **FR-011**: System MUST implement Django post-save and post-delete signals that automatically execute a pattern-based wildcard invalidation of all catalog Redis cache keys (`unigerman:catalog:*`) whenever a `Product` or `Category` is created, updated, or deleted via Django Admin or programmatic scripts.
- **FR-012**: System MUST gracefully fall back to direct PostgreSQL queries if Redis is offline or unreachable, logging a structured warning without failing client requests.
- **FR-013**: System MUST provide a seeding management command that inserts all 100 standardized educational services across the 11 categories defined in `Docs/project-overview/03-course-and-service-catalog.md` when those rows are absent, adhering to established price bands (single services EGP 450–9,100, packages EGP 10,000–21,000, turnkey VIP EGP 32,000–45,500) and initializing `image_data=None` (`has_image` false). A later run MUST insert only missing categories and products and MUST leave existing prices, bilingual text, `is_active`, and image bytes unchanged.
- **FR-014**: System MUST restrict product price and content modifications strictly to authorized SuperAdmin staff in Django Admin (located on the isolated backend server), satisfying RSK-004 operational pricing adjustments.
- **FR-015**: The catalog API, binary image streaming, and caching behaviors MUST be fully covered by automated `pytest` test suites executed within the CI pipeline.

### Key Entities *(include if feature involves data)*

- **Category**: Represents a high-level educational service classification (e.g., German Language, Visa Services, University Services). Key attributes: `id` (slug primary key), `name_en` (English title), `name_ar` (Arabic title), `sort_order` (display sorting integer).
- **Product**: Represents a standardized, fixed-price educational service package or consultation offering. Key attributes: `id` (UUID), `slug` (unique URL identifier), `category` (foreign key to Category), `title_en` / `title_ar` (localized service names), `description_en` / `description_ar` (localized comprehensive descriptions), `price_egp` (fixed-scale monetary price in Egyptian Pounds, 2 decimal places), `image_data` (binary image bytes, JPEG/PNG up to 5 MB), `image_mime_type` (image MIME type), `is_active` (catalog visibility flag), `created_at` (timestamp).
- **CatalogCacheEntry**: Ephemeral Redis values for the full active-product list (`unigerman:catalog:products:all`), the category list (`unigerman:catalog:categories:all`), and one product detail object per slug (`unigerman:catalog:products:detail:{slug}`), each with a 24-hour TTL. Image bytes are not a cache entry.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Database seeding command loads all 100 products and 11 categories with 100% price, slug, and bilingual text accuracy matching `Docs/project-overview/03-course-and-service-catalog.md`.
- **SC-002**: Cached catalog endpoints (`GET /api/v1/products/` and `GET /api/v1/categories/`) respond with p95 latency under 35 milliseconds under standard local load.
- **SC-003**: Dedicated product image endpoint `GET /api/v1/products/{slug}/image/` streams raw binary bytes with correct MIME type and `Cache-Control` header within 50ms for existing images, and returns HTTP 404 for products without images.
- **SC-004**: 100% of price fields across catalog API responses are formatted as exact decimal strings with zero floating-point number coercion.
- **SC-005**: Updating any product price, title, or status in Django Admin triggers wildcard Redis cache invalidation (`unigerman:catalog:*`) in under 100 milliseconds, ensuring immediate consistency for subsequent API requests.
- **SC-006**: In the event of a simulated Redis outage, 100% of public catalog read requests succeed with HTTP 200 by falling back directly to PostgreSQL.
- **SC-007**: 100% of automated catalog test cases (unit and integration tests for models, serializers, views, signals, image streaming, and caching) pass under `pytest`.

## Assumptions

- Product catalog read traffic is public and does not require user authentication or session state.
- Category slugs and product slugs are permanent identifiers designed for clean, SEO-friendly URLs.
- Product imagery is optional; when present, image bytes are stored directly in PostgreSQL `bytea` columns adhering to the 5 MB limit and JPEG/PNG formats per Constitution Principle I.
- The first seed inserts all 100 products with `image_data=None` (`has_image` false). Later runs do not overwrite staff price edits or uploaded images. Production and promotional images are uploaded via Django Admin by staff.
- Exchange rate fluctuations impacting partner costs (RSK-004) are addressed through quarterly staff administrative price updates in Django Admin, which immediately invalidate the Redis cache; automatic real-time currency conversion is not required in v1.
- Client-side React rendering, shopping cart persistence, and checkout workflows are decoupled and handled in subsequent features (Specify-03, Specify-04, Specify-07).
- Backend Redis instance provisioned in Step 01 is configured and accessible via standard Django cache framework backends (`django-redis`).
