# Data Model Specification: Catalog Engine

**Feature**: 100-Product Bilingual Educational Catalog & Redis Caching Engine  
**Branch**: `002-catalog-engine`  
**Date**: 2026-11-25  
**Spec Reference**: `specs/002-catalog-engine/spec.md`  

---

## 1. Relational Entities & PostgreSQL Schema

The catalog engine introduces two core relational tables into PostgreSQL 16+ via the Django ORM: `categories` and `products`.

```mermaid
erDiagram
    CATEGORY ||--o{ PRODUCT : "classifies (PROTECT)"
    
    CATEGORY {
        varchar id PK "Slug identifier (max 64)"
        varchar name_en "English name (max 128)"
        varchar name_ar "Arabic name (max 128)"
        int sort_order "Display sequence index"
    }

    PRODUCT {
        uuid id PK "UUIDv4 identifier"
        varchar slug UK "URL slug identifier (max 255)"
        varchar category_id FK "References categories(id)"
        varchar title_en "English title (max 255)"
        varchar title_ar "Arabic title (max 255)"
        text description_en "Detailed English syllabus"
        text description_ar "Detailed Arabic syllabus"
        numeric price_egp "NUMERIC(10, 2) price in EGP"
        bytea image_data "Raw image binary (nullable, <= 5 MB)"
        varchar image_mime_type "MIME type (image/jpeg, image/png)"
        boolean is_active "Catalog visibility flag"
        timestamptz created_at "Creation timestamp"
    }
```

---

## 2. Model Specifications

### 2.1 Category Model (`categories`)

Represents a high-level operational grouping of services (e.g. German Language, University Placement, Visa Services).

| Field | Type | Modifiers / Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(64)` | `PRIMARY KEY`, slug format (`^[a-z0-9-]+$`) | Unique human-readable slug identifier (e.g. `german-language`) |
| `name_en` | `VARCHAR(128)` | `NOT NULL` | English category name |
| `name_ar` | `VARCHAR(128)` | `NOT NULL` | Arabic category name |
| `sort_order` | `INTEGER` | `NOT NULL`, `DEFAULT 0`, `INDEX` | Numeric ordering sequence for display in navigation/filter tabs |

**Table Constraints & Indexes**:
- Primary Key: `categories_pkey` ON `(id)`
- Index: `categories_sort_order_idx` ON `(sort_order)`

---

### 2.2 Product Model (`products`)

Represents one of the 100 standardized, fixed-price educational service packages or consultation offerings.

| Field | Type | Modifiers / Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY`, default `uuid_generate_v4()` | Globally unique product identifier |
| `slug` | `VARCHAR(255)` | `UNIQUE`, `NOT NULL`, `INDEX`, slug format | URL-safe slug for detail routing (e.g. `complete-language-support-program`) |
| `category_id` | `VARCHAR(64)` | `FOREIGN KEY` references `categories(id)` ON DELETE PROTECT | Category association; deletion of category with products is blocked |
| `title_en` | `VARCHAR(255)` | `NOT NULL` | English service title |
| `title_ar` | `VARCHAR(255)` | `NOT NULL` | Arabic service title |
| `description_en` | `TEXT` | `NOT NULL` | Complete English description and syllabus |
| `description_ar` | `TEXT` | `NOT NULL` | Complete Arabic description and syllabus |
| `price_egp` | `NUMERIC(10, 2)` | `NOT NULL`, check `price_egp >= 0.00` | Fixed-scale currency in Egyptian Pounds |
| `image_data` | `BYTEA` | `NULLABLE` | Stored binary image bytes (max 5 MB) |
| `image_mime_type` | `VARCHAR(64)` | `NULLABLE`, choices: `image/jpeg`, `image/png` | MIME type for binary streaming |
| `is_active` | `BOOLEAN` | `NOT NULL`, `DEFAULT TRUE`, `INDEX` | Public catalog visibility flag |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, default `CURRENT_TIMESTAMP`, `INDEX` | Record creation timestamp in UTC |

**Table Constraints & Indexes**:
- Primary Key: `products_pkey` ON `(id)`
- Unique Index: `products_slug_key` ON `(slug)`
- Foreign Key: `products_category_id_fk` REFERENCES `categories(id)` ON DELETE PROTECT
- Composite Index: `products_listing_idx` ON `(is_active, category_id, created_at)`
- Check Constraint: `check_positive_price` CHECK `(price_egp >= 0)`

---

## 3. Caching Entities (Redis Key-Value Schema)

Redis 7+ stores pre-serialized JSON responses via Django core's configured `RedisCache` backend to eliminate PostgreSQL read queries for repetitive catalog traffic.

| Key Pattern | Data Type | TTL | Payload Contents | Invalidation Trigger |
| :--- | :--- | :--- | :--- | :--- |
| `unigerman:catalog:categories:all` | String (JSON) | 86,400s (24h) | Array of all 11 serialized category objects | Any Category save/delete signal |
| `unigerman:catalog:products:all` | String (JSON) | 86,400s (24h) | Complete active product collection (filtered/paginated in-process) | Any Product or Category save/delete signal |
| `unigerman:catalog:products:detail:{slug}` | String (JSON) | 86,400s (24h) | Serialized product detail object | Any Product update/delete signal |

**Invalidation Execution**:
When Django triggers a `post_save` or `post_delete` signal on `Product` or `Category`, the signal receiver executes atomic O(1) deletion of known primary keys followed by slug detail cleanup:
```python
cache.delete_many(["unigerman:catalog:categories:all", "unigerman:catalog:products:all"])
raw_client = cache._cache.get_client()
keys = raw_client.keys("*:unigerman:catalog:*") + raw_client.keys("unigerman:catalog:*")
if keys:
    raw_client.delete(*keys)
```

---

## 4. Validation Rules & Invariants

1. **Exact Currency Representation**:
   - `price_egp` values must always be instantiated and serialized as Python `Decimal` or string, never converted to `float`.
   - Valid example: `Decimal("32800.00")` -> serialized as `"32800.00"`.
2. **Slug Formatting**:
   - Must match regex: `^[a-z0-9]+(?:-[a-z0-9]+)*$`
   - Path traversal sequences (`..`), slashes (`/`), or script characters (`<`, `>`) are strictly rejected.
3. **Image Constraints**:
   - Max length / byte size: 5,242,880 bytes (5 MB).
   - Magic bytes verification:
     - JPEG: `\xFF\xD8\xFF`
     - PNG: `\x89\x50\x4E\x47\x0D\x0A\x1A\x0A`
   - Formats such as SVG, HTML, or executable binaries are rejected by validators.
4. **Referential Deletion Protection**:
   - Categories containing one or more associated products cannot be deleted (`models.PROTECT`). Attempting to delete raises `django.db.models.ProtectedError`.

---

## 5. Serialization & Field Mapping (ORM snake_case to API camelCase)

To maintain standard Python conventions internally while honoring OpenAPI 3.1.0 specifications and TypeScript frontend conventions (`Docs/analysis/openapi.yaml`), DRF serializers must map model `snake_case` attributes to JSON `camelCase` keys:

### Category Serialization Mapping (`CategorySerializer`)
| ORM Model Field (`snake_case`) | API JSON Key (`camelCase`) | Serializer Type / Source Mapping |
| :--- | :--- | :--- |
| `id` | `id` | `serializers.CharField(read_only=True)` |
| `name_en` | `nameEn` | `serializers.CharField(source='name_en')` |
| `name_ar` | `nameAr` | `serializers.CharField(source='name_ar')` |
| `sort_order` | `sortOrder` | `serializers.IntegerField(source='sort_order')` |

### Product Serialization Mapping (`ProductListSerializer` & `ProductDetailSerializer`)
| ORM Model Field (`snake_case`) | API JSON Key (`camelCase`) | Serializer Type / Source Mapping |
| :--- | :--- | :--- |
| `id` | `id` | `serializers.UUIDField(read_only=True)` |
| `slug` | `slug` | `serializers.CharField(read_only=True)` |
| `category_id` | `categoryId` | `serializers.CharField(source='category_id')` |
| `title_en` | `titleEn` | `serializers.CharField(source='title_en')` |
| `title_ar` | `titleAr` | `serializers.CharField(source='title_ar')` |
| `description_en` | `descriptionEn` | `serializers.CharField(source='description_en')` |
| `description_ar` | `descriptionAr` | `serializers.CharField(source='description_ar')` |
| `price_egp` | `priceEgp` | `serializers.DecimalField(source='price_egp', max_digits=10, decimal_places=2, coerce_to_string=True)` |
| `image_data` | `hasImage` | `serializers.SerializerMethodField()` (evaluates `bool(obj.image_data)`) |
| `is_active` | `isActive` | `serializers.BooleanField(source='is_active')` |
| `created_at` | `createdAt` | `serializers.DateTimeField(source='created_at', read_only=True)` |

