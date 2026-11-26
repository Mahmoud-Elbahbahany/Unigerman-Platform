# Tasks: 100-Product Bilingual Educational Catalog & Redis Caching Engine

**Input**: Design documents from `specs/002-catalog-engine/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/catalog-api.json`, `quickstart.md`)  
**Prerequisites**: `plan.md` (complete), `spec.md` (complete), `research.md` (complete), `data-model.md` (complete), `contracts/` (complete)  

## Format: `- [ ] [ID] [P?] [Story?] Description with file path`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Maps task to user story from `spec.md` (`[US1]`, `[US2]`, `[US3]`, `[US4]`)
- Every task includes an explicit, actionable description and target file path

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: App initialization, Clean Architecture package structure, and configuration registration.

- [X] T001 Register `catalog` app in `INSTALLED_APPS` in `backend/config/settings.py` and mount catalog URL routes at `path("api/v1/", include("catalog.urls"))` in `backend/config/urls.py`
- [X] T002 [P] Create Clean Architecture package hierarchy for catalog bounded context in `backend/catalog/__init__.py`, `backend/catalog/domain/__init__.py`, `backend/catalog/application/__init__.py`, `backend/catalog/infrastructure/__init__.py`, and `backend/tests/catalog/__init__.py`
- [X] T003 [P] Define pure Python domain entities and repository interfaces in `backend/catalog/domain/entities.py` and `backend/catalog/domain/repositories.py`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core ORM models, relational database migrations, Django Admin integration, and repository adapters that MUST be complete before ANY user story can proceed.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T004 Implement `Category` ORM model citing `data-model.md` (`Category.id`, `Category.name_en`, `Category.name_ar`, `Category.sort_order`) in `backend/catalog/infrastructure/models.py`
- [X] T005 Implement `Product` ORM model citing `data-model.md` (`Product.id`, `Product.slug`, `Product.category_id`, `Product.title_en`, `Product.title_ar`, `Product.description_en`, `Product.description_ar`, `Product.price_egp`, `Product.image_data`, `Product.image_mime_type`, `Product.is_active`, `Product.created_at`) in `backend/catalog/infrastructure/models.py`
- [X] T006 Create and apply initial Django migrations for `Category` and `Product` tables in `backend/catalog/infrastructure/migrations/0001_initial.py`
- [X] T007 Register `Category` and `Product` models with search fields, list filters, and image upload handling in Django Admin in `backend/catalog/admin.py`
- [X] T008 [P] Implement Django ORM repository adapter conforming to domain repository ports in `backend/catalog/infrastructure/repositories.py`

**Checkpoint**: Foundation ready — user story implementation can now begin.

---

## Phase 3: User Story 1 - High-Speed Public Catalog Discovery (Priority: P1) 🎯 MVP

**Goal**: Expose public REST endpoints for listing all 11 categories and paginated products with category filtering, default sort ordering, and exact EGP decimal string serialization.

**Independent Test**: Send HTTP requests to `GET /api/v1/categories/` and `GET /api/v1/products/`. Verify HTTP 200 with 11 categories and 20 products per page, exact decimal string prices (`"650.00"`, `"32800.00"`), and correct filtering by `?category=`.

### Tests for User Story 1

- [X] T009 [P] [US1] Create unit and contract tests for Category and Product list endpoints in `backend/tests/catalog/test_catalog_list.py`

### Implementation for User Story 1

- [X] T010 [P] [US1] Implement `CategorySerializer` and `ProductListSerializer` mapping snake_case ORM fields to camelCase JSON keys (`priceEgp`, `categoryId`, `nameEn`, `sortOrder`, `hasImage`) per `data-model.md §5` and enforcing exact string serialization for `priceEgp` in `backend/catalog/infrastructure/serializers.py`
- [X] T011 [P] [US1] Implement `CatalogPagination` supporting 20 items per page default and `?page_size=` override up to 100 in `backend/catalog/infrastructure/pagination.py`
- [X] T012 [US1] Implement `ListCategoriesUseCase` and `ListProductsUseCase` in `backend/catalog/application/use_cases.py`
- [X] T013 [US1] Implement `CategoryListView` and `ProductListView` with `.defer('image_data')` and `?category=` filter parameter in `backend/catalog/infrastructure/views.py`
- [X] T014 [US1] Configure public URL routing for `/api/v1/categories/` and `/api/v1/products/` in `backend/catalog/urls.py`

**Checkpoint**: User Story 1 is fully functional and testable independently as the standalone MVP.

---

## Phase 4: User Story 2 - Single Product Detail & Image Resolution (Priority: P1)

**Goal**: Retrieve complete localized syllabus details for a single product by unique slug and stream raw binary imagery from PostgreSQL `bytea`.

**Independent Test**: Send HTTP request to `GET /api/v1/products/{slug}/` for a valid slug to verify detailed response. Send `GET /api/v1/products/{slug}/image/` to verify binary image streaming with `Content-Type: image/jpeg|image/png` and `Cache-Control`. Verify HTTP 404 for inactive products or missing images.

### Tests for User Story 2

- [X] T015 [P] [US2] Create unit and contract tests for product detail and image streaming endpoints in `backend/tests/catalog/test_product_detail_and_image.py`

### Implementation for User Story 2

- [X] T016 [P] [US2] Implement `ProductDetailSerializer` mapping snake_case ORM fields to camelCase JSON keys per `data-model.md §5` with localized descriptions and category metadata in `backend/catalog/infrastructure/serializers.py`
- [X] T017 [US2] Implement `GetProductDetailUseCase` and `GetProductImageUseCase` in `backend/catalog/application/use_cases.py`
- [X] T018 [US2] Implement `ProductDetailView` (with `.defer('image_data')`) and `ProductImageView` (streaming `image_data` with `Cache-Control: public, max-age=86400`) in `backend/catalog/infrastructure/views.py`
- [X] T019 [US2] Configure URL routing for `/api/v1/products/<slug:slug>/` and `/api/v1/products/<slug:slug>/image/` in `backend/catalog/urls.py`

**Checkpoint**: User Stories 1 AND 2 are both fully functional and testable independently.

---

## Phase 5: User Story 3 - Redis Cache-Aside & Dynamic Invalidation (Priority: P2)

**Goal**: Cache catalog JSON in Redis with 24h TTL, achieve sub-35ms p95 latency, fall back cleanly on Redis outage, and purge `unigerman:catalog:*` upon Django Admin edits.

**Independent Test**: Query catalog twice; verify second query latency < 25ms and Redis key existence. Modify product in Django Admin; verify wildcard purge of `unigerman:catalog:*`. Simulate Redis disconnect; verify graceful HTTP 200 fallback to PostgreSQL.

### Tests for User Story 3

- [X] T020 [P] [US3] Create tests for cache-aside reads, graceful Redis failover, and signal invalidation in `backend/tests/catalog/test_cache_invalidation.py`

### Implementation for User Story 3

- [X] T021 [US3] Implement `CatalogCacheService` handling key generation, 24h TTL caching, and graceful PostgreSQL fallback in `backend/catalog/infrastructure/cache.py`
- [X] T022 [US3] Implement Django `post_save` and `post_delete` signal receivers on `Category` and `Product` executing wildcard cache purge (`unigerman:catalog:*`) in `backend/catalog/infrastructure/signals.py`
- [X] T023 [US3] Register signal receivers in `CatalogConfig.ready()` in `backend/catalog/apps.py`
- [X] T024 [US3] Integrate `CatalogCacheService` into `CategoryListView`, `ProductListView`, and `ProductDetailView` in `backend/catalog/infrastructure/views.py`

**Checkpoint**: User Stories 1, 2, and 3 are functional with high-performance caching and instant administrative invalidation.

---

## Phase 6: User Story 4 - Complete 100-Product Bilingual Database Seeding (Priority: P2)

**Goal**: Provide an idempotent management command `seed_catalog` populating all 11 categories and 100 products from `Docs/project-overview/03-course-and-service-catalog.md` with 100% price and text parity.

**Independent Test**: Execute `python manage.py seed_catalog`. Query PostgreSQL to confirm exactly 11 categories and 100 products exist with correct slugs and price bands in `NUMERIC(10, 2)`. Re-run to verify idempotency.

### Tests for User Story 4

- [X] T025 [P] [US4] Create automated test verifying `seed_catalog` loads exactly 11 categories and 100 products idempotently in `backend/tests/catalog/test_seed_catalog.py`

### Implementation for User Story 4

- [X] T026 [P] [US4] Create catalog fixture dataset matching all 11 categories and 100 products from `Docs/project-overview/03-course-and-service-catalog.md` in `backend/catalog/infrastructure/fixtures/catalog_data.json`
- [X] T027 [US4] Implement `seed_catalog` management command using `update_or_create` inside an atomic transaction, initializing `image_data=None`, and clearing Redis cache in `backend/catalog/infrastructure/management/commands/seed_catalog.py`

**Checkpoint**: All 4 user stories are fully implemented, tested, and seeded.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Code quality, test suite execution, and end-to-end verification.

- [X] T028 [P] Run Ruff linter and code formatter across `backend/catalog/` and `backend/tests/catalog/` in `backend/pyproject.toml`
- [X] T029 Execute full test suite via `pytest backend/tests/catalog/` and verify 100% pass rate
- [X] T030 Execute end-to-end validation scenarios documented in `specs/002-catalog-engine/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Can start immediately.
- **Foundational (Phase 2)**: Depends on Phase 1 completion — BLOCKS all user stories.
- **User Stories (Phase 3+)**: Depend on Phase 2 completion.
  - User Story 1 (P1): MVP core discovery.
  - User Story 2 (P1): Detail resolution & image streaming (depends on US1 models/serializers).
  - User Story 3 (P2): Redis caching & signal invalidation (wraps US1 & US2 views).
  - User Story 4 (P2): 100-product seeding (populates data for US1 & US2).
- **Polish (Phase 7)**: Depends on all user stories being complete.

### Parallel Execution Opportunities

- Phase 1: T002, T003 can execute in parallel.
- Phase 2: T008 can run in parallel with T007.
- Phase 3 (US1): T009 (tests), T010 (serializers), and T011 (pagination) can run in parallel.
- Phase 4 (US2): T015 (tests) and T016 (serializers) can run in parallel.
- Phase 5 (US3): T020 (tests) can run in parallel with cache service implementation.
- Phase 6 (US4): T025 (tests) and T026 (fixture dataset) can run in parallel.
- Phase 7: T028 can run in parallel before test runs.

---

## Implementation Strategy

### MVP First (User Story 1 Only)
1. Complete Phase 1: Setup (T001–T003).
2. Complete Phase 2: Foundational (T004–T008).
3. Complete Phase 3: User Story 1 (T009–T014).
4. **STOP and VALIDATE**: Verify Category and Product list endpoints independently via curl and pytest.

### Incremental Delivery
1. Foundation & US1 → MVP released (Public catalog list & categories).
2. Add US2 → Product detail pages and direct image streaming enabled.
3. Add US3 → Redis cache-aside acceleration (< 35ms latency) and admin invalidation.
4. Add US4 → Complete 100-product bilingual dataset seeded.
5. Polish → Ruff formatting, full pytest pass, and quickstart validation.

---

## Phase 8: Convergence

- [X] T031 [US4] Replace `update_or_create` with non-destructive `get_or_create` for Category and Product in `backend/catalog/management/commands/seed_catalog.py` and `backend/catalog/infrastructure/management/commands/seed_catalog.py` per FR-013 and US4/AC3 (contradicts)
- [X] T032 [US4] Enhance `backend/tests/catalog/test_seed_catalog.py` to mutate an existing product before re-running `seed_catalog` and assert that modified prices, bilingual text, and active flags remain untouched per US4/AC3 (partial)
- [X] T033 [P] Reconcile duplicate management command file `backend/catalog/infrastructure/management/commands/seed_catalog.py` to delegate or cleanly import from `backend/catalog/management/commands/seed_catalog.py` per plan touch-points (unrequested)

---

## Phase 9: Convergence

- [X] T034 [US3] Refactor `CatalogCacheService` and `ProductListView` to implement single-collection cache-aside (`unigerman:catalog:products:all`, `unigerman:catalog:categories:all`) with in-process filtering/pagination and O(1) invalidation per FR-010, plan.md, and research.md (contradicts)
- [X] T035 [US1] Wire DRF views (`CategoryListView`, `ProductListView`, `ProductDetailView`, `ProductImageView`) to delegate data retrieval to Application Use Cases and repository adapters per Constitution VII and plan.md (contradicts)
- [X] T036 [US2] Align `ProductImageView` missing image 404 response to return `{"error": "Product not found"}` per FR-003, US2/AC3, and Clarification Q9, updating contracts and tests (contradicts)
- [X] T037 [US2] Update `ProductImageView` cache headers to `Cache-Control: public, max-age=86400` with ETag validation per plan.md and FR-003 (partial)
- [X] T038 [P] [US1] Refactor `ProductListSerializer` and `ProductDetailSerializer` to import and reuse `MonetaryDecimalField` from `common.serializers` per plan.md (partial)
- [X] T039 [P] Add `"catalog"` to `tool.ruff.lint.isort.known-first-party` in `backend/pyproject.toml` per plan.md touch points (missing)
