# Feature Specification Prompt: 100-Product Bilingual Educational Catalog & Redis Caching Engine

> **Prompt File:** `Docs/Specify-prompts/Specify-02-course-catalog-and-categories.md`  
> **Execution Order:** Step 02 of 10  
> **Suggested Branch Name:** `002-catalog-engine`  
> **Target Feature Directory:** `specs/002-catalog-engine`  
> **Prerequisites:** Step 01 (`specs/001-core-infrastructure`)  
> **Primary Components:** `CMP-002` (Django REST Framework API Layer), `CMP-004` (Persistence Layer & PostgreSQL)  
> **Primary Requirements & References:** `BR-001`, `FR-001`, `BRL-003`, `NFR-001`, `openapi.yaml` (`/products/`, `/categories/`), Constitution Principles I, II, VII

---

## Speckit execution contract

Pass this entire file as the only argument to one `/speckit-specify` invocation. Do not invoke `/speckit-specify` again from inside this file.

- `SPECIFY_FEATURE_DIRECTORY` is the **Target Feature Directory** in the header above. Create `spec.md` only there.
- `GIT_BRANCH_NAME` is the **Suggested Branch Name** in the header above.
- Fill `.specify/templates/spec-template.md` in order: user stories (priority, why, independent test, Given/When/Then), edge cases, functional requirements, key entities, success criteria, assumptions.
- Keep the constitution and the analysis bindings in this file. They are decided requirements, not optional implementation notes.
- Emit `[NEEDS CLARIFICATION: ...]` only for the items listed under **Open clarifications** below. If that list says none, emit zero markers and do not stop to ask.

### Open clarifications

- None. Do not add clarification markers.

---

## Feature Description & Context ($ARGUMENTS)

### 1. Business Context & Strategic Purpose
UniGerman’s primary commercial differentiator is productizing the opaque, bespoke German migration and study lifecycle into **100 standardized, individual offerings** with upfront, transparent pricing in Egyptian Pounds (**EGP 450.00** to **EGP 45,500.00**). The backend must reliably expose this catalog via high-performance JSON endpoints, support instantaneous filtering across 11 core categories, and leverage Redis cache-aside storage to guarantee sub-50ms API response times while protecting PostgreSQL from unnecessary read traffic.

### 2. Detailed Scope
- **In Scope:**
  - Django ORM Models:
    - `Category`: `id` (slug primary key, e.g. `language-prep`), `name_en`, `name_ar`, `sort_order`.
    - `Product`: `id` (UUIDv4), `slug` (unique), `category` (FK to Category on_delete=PROTECT), `title_en`, `title_ar`, `description_en`, `description_ar`, `price_egp` (`NUMERIC(10, 2)`), `image_data` (nullable `bytea`), `image_mime_type`, `is_active`, `created_at`.
  - Comprehensive database seeding script importing all 100 standardized products and 11 categories from `Docs/project-overview/03-course-and-service-catalog.md`.
  - Django REST Framework (DRF) Endpoints:
    - `GET /api/v1/categories/`: Returns all 11 active categories sorted by `sort_order`.
    - `GET /api/v1/products/`: Lists active products, supporting optional `?category=<category_id>` filtering and standard 20-item pagination, serializing `price_egp` as an exact decimal string.
    - `GET /api/v1/products/{slug}/`: Retrieves complete localized product detail by slug.
  - Redis cache-aside caching pattern:
    - Cached JSON payloads with automatic TTL (e.g., 24 hours).
    - Django post-save and post-delete signals invalidating relevant Redis cache keys instantly whenever catalog entries are updated in Django Admin.
- **Analysis binding (must survive into spec.md):**
  - Sources: `BRD.md` §7.1 `BR-001`, §8.2 price spectrum, `ASM-003`, `SRS.md` `FR-001`, `openapi.yaml` `/products/`, `/products/{slug}/`, `/categories/`.
  - Seed 100 active products and 11 categories from `Docs/project-overview/03-course-and-service-catalog.md`. Published price bands the seed must respect: single services about EGP 2,350–9,100, packages about EGP 10,000–21,000, turnkey VIP about EGP 32,000–45,500. Every `price_egp` is `NUMERIC(10, 2)` (`ASM-003`).
  - Public catalog reads require no login (Anonymous Visitor). Price edits are SuperAdmin actions specified in Specify-06 and are the mitigation for `RSK-004`.
- **Out of Scope:**
  - Client-side React rendering (handled in Step 03).
  - Shopping cart storage and order creation (handled in Steps 04 and 07).

---

## User Scenarios & Acceptance Criteria

### User Story 1 — High-Speed Public Catalog Discovery (Priority: P1)
As a prospective Egyptian student or parent, I want to request the complete list of educational services so that I can discover language preparation, Studienkolleg admission, and visa dossier packages with transparent EGP pricing.

**Independent Test:**
Perform an HTTP `GET /api/v1/products/`. Verify that the endpoint returns HTTP 200 with all seeded products, every item having English and Arabic titles/descriptions, and `price_egp` serialized as a string matching PostgreSQL `NUMERIC(10, 2)`.

**Acceptance Scenarios:**
1. **Given** unauthenticated public access, **When** `GET /api/v1/products/` is requested, **Then** all active products are returned with HTTP 200, including valid slugs, localized names, and EGP prices.
2. **Given** a specific category filter, **When** `GET /api/v1/products/?category=language-courses` is requested, **Then** only products assigned to that category are returned.
3. **Given** an invalid or non-existent category query param, **When** requested, **Then** an empty list is returned with HTTP 200 without throwing a server exception.

---

### User Story 2 — Single Product Detail Resolution (Priority: P1)
As a prospective applicant following a direct link, I want to retrieve comprehensive details for a specific service using its unique slug so that I can review detailed course syllabus, admission requirements, and pricing.

**Independent Test:**
Send `GET /api/v1/products/studienkolleg-t-kurs-prep/`. Verify that the API returns the exact matching product in JSON. Send a request with a non-existent slug and verify HTTP 404 with structured error response.

**Acceptance Scenarios:**
1. **Given** an existing product slug, **When** `GET /api/v1/products/{slug}/` is invoked, **Then** the complete product entity is returned in < 30ms.
2. **Given** an unknown product slug, **When** requested, **Then** HTTP 404 Not Found is returned with a standard JSON error contract (`{"error": "Product not found"}`).
3. **Given** a product marked `is_active=False`, **When** requested by a public user, **Then** the API returns HTTP 404.

---

### User Story 3 — Redis Cache-Aside & Dynamic Invalidation (Priority: P2)
As a system administrator, I want catalog queries cached in Redis and invalidated automatically upon content updates, so that database CPU load remains minimal while price and content updates reflect immediately.

**Independent Test:**
Request `GET /api/v1/products/` twice. Verify the second request is served directly from Redis without hitting PostgreSQL. Modify a product title in Django Admin and verify that subsequent API requests immediately return the updated data.

**Acceptance Scenarios:**
1. **Given** an initial cache miss, **When** `GET /api/v1/products/` executes, **Then** the payload is fetched from PostgreSQL and stored in Redis under a predictable key (`unigerman:catalog:products:all`).
2. **Given** a subsequent request, **When** the cache key exists, **Then** the response is served directly from Redis with response latency < 20ms.
3. **Given** an update to a product's price or description in Django Admin, **When** saved, **Then** Django post-save signals purge the Redis catalog cache keys immediately.

---

## Requirements & Business Rules

### Functional & Technical Requirements
- **FR-001:** Django REST API serves all 100 educational service products across 11 standardized categories via `GET /api/v1/products/` with Redis cache-aside caching.
- **CMP-002 (DRF API Layer):** Clean serializers, standard pagination at 20 items per page, and permission classes allowing unrestricted public read access to catalog endpoints.
- **CMP-004 (Persistence Layer):** Exact relational definitions for `Category` and `Product` models utilizing PostgreSQL `NUMERIC(10, 2)` for `price_egp`.
- **BRL-003 (Pricing Standard):** All service catalog items quoted and billed in Egyptian Pounds (EGP).
- **RSK-004 (EGP Depreciation):** Euro-denominated partner costs can rise when the pound falls. Mitigation is operational, not an FX engine: Finance reviews and adjusts EGP catalog prices on a quarterly schedule indexed to exchange rates, through the staff price edit that already invalidates the Redis catalog cache. Checkout continues to bill the stored EGP amount.
- **NFR-001 (Performance):** Cached API responses delivered in < 50ms under typical loads.
- **NFR-005:** Catalog API behavior is covered by pytest; serializer and cache-key units that live in React are covered by Vitest. Both run in the Specify-01 CI gate.

### Data Contract (`Category` and `Product`)
```python
# Category Schema
Category:
  id: str (Slug PK, max 64)
  name_en: str (max 128)
  name_ar: str (max 128)
  sort_order: int

# Product Schema
Product:
  id: UUIDv4 PK
  slug: str (unique, max 255)
  category: FK -> Category (PROTECT)
  title_en: str (max 255)
  title_ar: str (max 255)
  description_en: text
  description_ar: text
  price_egp: Decimal (max_digits=10, decimal_places=2)
  image_data: bytes (nullable bytea)
  image_mime_type: str (max 64)
  is_active: bool (default True)
  created_at: DateTime
```

---

## Edge Cases & Error Handling
1. **Redis Server Unavailability:** If Redis goes offline, the catalog view must log a warning and fall back gracefully to direct PostgreSQL querying without raising a 500 error to the client.
2. **Special Characters in Slugs:** Slugs must be strictly alphanumeric with hyphens, rejecting path traversal characters or script tags.
3. **Price Serialization Accuracy:** DRF serializers must explicitly output `price_egp` as a string (`"32800.00"`), never a float (`32800.0`), preventing client parsing discrepancies.

---

## Success Criteria & Measurable Outcomes
- **SC-001:** Database seeding command loads all 100 products and 11 categories with 100% price and text accuracy.
- **SC-002:** `GET /api/v1/products/` returns cached responses with p95 latency < 35ms.
- **SC-003:** Updating any catalog item in Django Admin invalidates the Redis cache in < 100ms.
