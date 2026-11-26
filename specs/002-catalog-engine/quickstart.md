# Quickstart Validation Guide: Catalog Engine & Redis Caching

**Feature**: `002-catalog-engine`  
**Date**: 2026-11-25  
**Spec Reference**: `specs/002-catalog-engine/spec.md`  
**Contract Reference**: [catalog-api.json](contracts/catalog-api.json)  
**Data Model Reference**: [data-model.md](data-model.md)  

---

## 1. Prerequisites

- Feature 001 core infrastructure running (`docker compose ps` shows 6 healthy containers).
- Database migrations up to date.
- Python environment with `pytest`, `requests`, and `redis-tools` or curl.

---

## 2. Setup & Database Seeding

Run the database migrations and catalog seed command to populate all 11 categories and 100 standardized products:

```bash
# 1. Apply database migrations
docker compose exec django python manage.py migrate

# 2. Seed the 100-product educational catalog
docker compose exec django python manage.py seed_catalog
```

**Expected Outcome**:
- Management command outputs: `Successfully seeded 11 categories and 100 products.`
- Re-running the command confirms idempotency without creating duplicate products or raising errors.

---

## 3. Validation Scenarios

### Scenario 1: Verify Categories List Endpoint
Validates public retrieval of the 11 categories sorted by `sort_order`.

```bash
curl -s http://localhost:8000/api/v1/categories/ | jq .
```

**Expected Outcome**:
- HTTP 200 OK
- Array of exactly 11 category objects.
- Ordered by `sortOrder` ascending (`german-language`, `consultations`, etc.).

---

### Scenario 2: Public Product Catalog Browsing & Pagination
Validates listing products, default ordering, and page size override.

```bash
# 1. Fetch first page with default pagination (20 items)
curl -s "http://localhost:8000/api/v1/products/" | jq '{count: .count, items: (.results | length)}'

# 2. Fetch with custom page size of 50 items
curl -s "http://localhost:8000/api/v1/products/?page_size=50" | jq '{count: .count, items: (.results | length)}'

# 3. Filter by category
curl -s "http://localhost:8000/api/v1/products/?category=german-language" | jq '{count: .count, results: [.results[].slug]}'
```

**Expected Outcome**:
- Query 1 returns `count: 100, items: 20`.
- Query 2 returns `count: 100, items: 50`.
- Query 3 returns `count: 8` with all slugs matching the German Language category.
- Every `priceEgp` is serialized as an exact decimal string (e.g. `"650.00"`, `"32800.00"`).

---

### Scenario 3: Single Product Detail Resolution
Validates product resolution by slug and inactive product handling.

```bash
# 1. Retrieve valid product detail
curl -s "http://localhost:8000/api/v1/products/complete-language-support-program/" | jq .

# 2. Retrieve non-existent product
curl -s -w "\nHTTP: %{http_code}\n" "http://localhost:8000/api/v1/products/non-existent-course/"
```

**Expected Outcome**:
- Query 1 returns full product payload with localized titles, descriptions, and exact price (`"32800.00"`).
- Query 2 returns HTTP 404 with `{"error": "Product not found"}`.

---

### Scenario 4: Product Image Streaming Endpoint
Validates raw binary image streaming from PostgreSQL `bytea`.

```bash
# 1. Request image for product with hasImage=false
curl -i -s "http://localhost:8000/api/v1/products/complete-language-support-program/image/"
```

**Expected Outcome**:
- HTTP 404 Not Found with `{"error": "Product not found"}` when `image_data` is null.
- When an image is uploaded via Django Admin, returns HTTP 200 with `Content-Type: image/jpeg` or `image/png`, `ETag`, and `Cache-Control: public, max-age=86400`.

---

### Scenario 5: Redis Cache-Aside & Admin Signal Invalidation
Validates cache acceleration and immediate cache purging upon Django Admin changes.

```bash
# 1. Cold cache request (populates Redis)
curl -s -w "Time: %{time_total}s\n" "http://localhost:8000/api/v1/products/" > /dev/null

# 2. Warm cache request (served from Redis)
curl -s -w "Time: %{time_total}s\n" "http://localhost:8000/api/v1/products/" > /dev/null

# 3. Verify Redis key exists
docker compose exec redis redis-cli KEYS "unigerman:catalog:*"
```

**Expected Outcome**:
- Warm request responds in < 25ms.
- Redis CLI lists populated catalog keys.
- Modifying a product in Django Admin automatically invalidates catalog cache keys (`products:all`, `categories:all`, and slug detail) via signal on transaction commit.

---

### Scenario 6: Automated Test Suite Execution
Executes all catalog unit and integration tests via pytest.

```bash
docker compose exec django pytest tests/catalog/ -v
```

**Expected Outcome**:
- 100% of test cases pass.
