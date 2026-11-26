# Consolidated Goldfish Review Report: Catalog Engine Implementation Plan

**Target Document**: `specs/002-catalog-engine/plan.md`  
**Review Execution Mode**: Uninterrupted Full Protocol (Stages 5–9)  
**Goldfish Context**:
- `specs/002-catalog-engine/spec.md`
- `specs/002-catalog-engine/tasks.md`
- `.specify/memory/constitution.md`
- `specs/002-catalog-engine/research.md`
- `specs/002-catalog-engine/data-model.md`
- `specs/002-catalog-engine/quickstart.md`
- `specs/002-catalog-engine/contracts/catalog-api.json`

---

## Review Stage Deliverables & Status

| Stage | Review Name | Evaluation Lens | Standard Applied | Deliverable Report |
|---|---|---|---|---|
| **Stage 5** | Initial Zoom Out Review | `egm-zoom-out`, `egm-inventive-catalyst` | `zoom-out-standard.md` | [zoom_out_report.md](zoom_out_report.md) |
| **Stage 6** | Comprehension Test | `egm-comprehension` | Self-containment & clarity | [comprehension_report.md](comprehension_report.md) |
| **Stage 7** | Critic Review | `egm-design`, `egm-structural`, `egm-style` | `feature-spec-standard.md` | [critic_report.md](critic_report.md) |
| **Stage 8** | Intermediate Zoom Out | `egm-zoom-out` | `zoom-out-standard.md` | [intermediate_zoom_out_report.md](intermediate_zoom_out_report.md) |
| **Stage 9** | Implementation Readiness | `egm-implementation-readiness`, `egm-codebase-details`, `egm-style` | `implementation-readiness-standard.md` | [implementation_readiness_report.md](implementation_readiness_report.md) |

---

## Consolidated Action Items by Priority

### 🔴 Blockers

#### 1. Standardize on Single-Collection Caching with Django Core `RedisCache` and O(1) Key Invalidation
* **Raw Finding IDs**: `READ-01`, `READ-02`, `ZOOM-04`, `ZOOM-06`, `ZOOM-08`, `ZOOM-11`, `COMP-01`, `CRIT-03`
* **Issue Description**:
  The plan and child specifications contained multiple contradictions:
  1. `data-model.md` and `research.md` instructed invalidation via `cache.delete_many(cache.keys("unigerman:catalog:*"))`. However, Django core's configured `django.core.cache.backends.redis.RedisCache` in `backend/config/settings.py` does not implement `.keys()`, and executing `KEYS` in production Redis blocks the single-threaded event loop.
  2. `spec.md` mandates caching the entire 100-product dataset (~50 KB) in a single collection (`unigerman:catalog:products:all`), whereas `data-model.md` introduced combinatorial query coordinates (`products:list:{cat}:{page}:{size}`), leading to severe cache fragmentation.
  3. Speculative mitigations (distributed Redis mutexes, XFetch, Celery purge queues, namespace version inversion) were proposed during earlier reviews, introducing extreme over-engineering for a trivial 50 KB dataset.
* **Consolidated Action**:
  - Reconcile `plan.md` to strictly enforce `spec.md`'s single-collection caching architecture (`unigerman:catalog:products:all`, `unigerman:catalog:categories:all`, and `unigerman:catalog:products:detail:{slug}`).
  - Invalidate cache upon admin edits by executing explicit O(1) key deletion: `cache.delete_many(["unigerman:catalog:products:all", f"unigerman:catalog:products:detail:{slug}"])` inside `transaction.on_commit()`.
  - Standardize strictly on Django core's built-in `RedisCache` backend already configured in `settings.py`, eliminating `django-redis` and removing pattern scanning entirely.

#### 2. Reverse Proxy Image Caching & Drop Mutable `immutable` Header
* **Raw Finding IDs**: `CRIT-01`, `CRIT-04`, `ZOOM-09`, `ZOOM-12`
* **Issue Description**:
  1. Routing binary image downloads (up to 5 MB `bytea`) directly through synchronous Django Gunicorn workers creates head-of-line blocking and worker exhaustion under concurrent catalog browsing.
  2. Speculative proposals to offload image transmission using Nginx `X-Accel-Redirect` / `sendfile` violate Constitution Principle I by forcing Django to dump database bytea streams to shared Docker disk volumes.
  3. Specifying `Cache-Control: immutable` on mutable slug URLs (`/api/v1/products/{slug}/image/`) prevents browser revalidation when staff replace product images in Django Admin.
* **Consolidated Action**:
  - Retain direct DRF binary streaming from PostgreSQL `bytea`, but configure Nginx reverse proxy caching (`proxy_cache`) at the proxy layer for `/api/v1/products/*/image/`, offloading repeat downloads from Python workers without disk management code in Django.
  - Drop the `immutable` directive from `plan.md`. Set `Cache-Control: public, max-age=86400` with an `ETag` header derived from the product's `updated_at` timestamp.

#### 3. Reconcile Specification Section Omissions and Structural Symmetry
* **Raw Finding IDs**: `CRIT-02`, Structural Finding 1
* **Issue Description**:
  The Feature Specification Standard requires that the introductory feature specification section contain explicit evaluations of alternatives and constraints/risks. While present later in lines 102–127, lines 1–72 defined the architecture in isolation without cross-referencing trade-offs.
* **Consolidated Action**:
  Integrate concise cross-references to `## Alternatives Considered` and `## Risks & Mitigations` directly within `## Proposed Architecture`.

---

### 🟡 Major Findings

#### 4. Enforce Non-Destructive Catalog Seeding via `get_or_create`
* **Raw Finding IDs**: `ZOOM-02`
* **Issue Description**:
  `plan.md` specified `update_or_create` for `python manage.py seed_catalog`. This directly violates `spec.md` (Clarification Q8 & Acceptance Scenario 4.3), which mandates inserting missing items only. Running `update_or_create` on every deployment would overwrite live quarterly price adjustments and image metadata entered by staff in Django Admin.
* **Consolidated Action**:
  Update `plan.md` to specify `get_or_create` (or `bulk_create(..., ignore_conflicts=True)`) to ensure idempotent, non-destructive seeding.

#### 5. Codebase Reuse: Standard `MonetaryDecimalField` and `unigerman` Structured Logger
* **Raw Finding IDs**: `ZOOM-01`, `READ-09`
* **Issue Description**:
  `plan.md` proposed re-implementing ad-hoc `serializers.DecimalField(...)` configurations and generic logging formatters, overlooking existing verified infrastructure in the codebase.
* **Consolidated Action**:
  - Mandate reuse of `MonetaryDecimalField` from `backend/common/serializers.py` to enforce `max_digits=10`, `decimal_places=2`, and `coerce_to_string=True`.
  - Mandate that Redis failover warnings route through `logging.getLogger("unigerman.catalog")` to utilize the existing `PostgreSQLLogHandler`.

#### 6. Reconcile Project Structure, Target Scope Annotations, and Test Partitions
* **Raw Finding IDs**: `READ-03`, `READ-04`, `READ-05`, `READ-08`, `COMP-03`, `ZOOM-03`, `ZOOM-14`
* **Issue Description**:
  1. The Project Structure tree lacked explicit `[Create]`, `[Modify]`, or `[Delete]` operation tags required by the Implementation Readiness Standard.
  2. Three files required by `tasks.md` and codebase linters were missing from the tree: `backend/catalog/infrastructure/repositories.py` (`[Create]`), `backend/catalog/infrastructure/fixtures/catalog_data.json` (`[Create]`), and `backend/pyproject.toml` (`[Modify]`).
  3. Test file names in `plan.md` differed from `tasks.md` user-story-partitioned test files.
  4. Encapsulation of `.defer('image_data')` inside the repository adapter was not explicitly documented.
* **Consolidated Action**:
  - Annotate all tree entries with explicit operation tags (`[Create]`, `[Modify]`).
  - Add `repositories.py`, `fixtures/catalog_data.json`, and `pyproject.toml` to the file tree.
  - Align test file naming with `tasks.md` (`test_catalog_list.py`, `test_product_detail_and_image.py`, `test_cache_invalidation.py`, `test_seed_catalog.py`).
  - Document that `DjangoProductRepository` encapsulates `.defer('image_data')`.

#### 7. Reconcile Image Model Schema and Upload Validation Test Coverage
* **Raw Finding IDs**: `COMP-02`, `ZOOM-13`, `READ-06`
* **Issue Description**:
  The architecture diagram omitted the `image_mime_type` attribute defined in `data-model.md`, and the test plan omitted test assertions for validating image magic bytes and enforcing the 5 MB upload limit.
* **Consolidated Action**:
  Update the diagram to include `image_mime_type` and explicitly add upload validation test cases to the test plan.

---

### 🟢 Nits

#### 8. Editorial, Tone, and Presentation Calibrations
* **Raw Finding IDs**: `CRIT-06`, `CRIT-07`, `CRIT-08`, `CRIT-09`, `CRIT-10`, `READ-07`, `READ-10`, `COMP-04`, `COMP-05`, `ZOOM-07`
* **Consolidated Action**:
  - Calibrate claims: replace *"instant"* with *"sub-100ms"*; calibrate Python version to `"Python 3.12+"`.
  - Strip marketing fluff and buzzwords (`"dedicated Clean Architecture"`, `"high-performance"`, `"strictly excluded"`).
  - Convert the ASCII data flow diagram into a native `mermaid` flowchart.
  - Format all file references as clickable Markdown links.

---

## Traceability Matrix

| Raw Finding ID | Reviewer Lens | Stage | Consolidated Action Item |
|---|---|---|---|
| `READ-01` | `egm-codebase-details` | Stage 9 | Item 1: Standardize on Single-Collection Caching |
| `READ-02` | `egm-implementation-readiness` | Stage 9 | Item 1: Standardize on Single-Collection Caching |
| `ZOOM-04` | `egm-zoom-out` | Stage 5 | Item 1: Standardize on Single-Collection Caching |
| `ZOOM-06` | `egm-inventive-catalyst` | Stage 5 | Item 1: Standardize on Single-Collection Caching |
| `ZOOM-08` | `egm-zoom-out` | Stage 8 | Item 1: Standardize on Single-Collection Caching |
| `ZOOM-11` | `egm-zoom-out` | Stage 8 | Item 1: Standardize on Single-Collection Caching |
| `COMP-01` | `egm-comprehension` | Stage 6 | Item 1: Standardize on Single-Collection Caching |
| `CRIT-03` | `egm-design` | Stage 7 | Item 1: Standardize on Single-Collection Caching |
| `CRIT-01` | `egm-design` | Stage 7 | Item 2: Reverse Proxy Image Caching |
| `CRIT-04` | `egm-design` | Stage 7 | Item 2: Reverse Proxy Image Caching |
| `ZOOM-09` | `egm-zoom-out` | Stage 8 | Item 2: Reverse Proxy Image Caching |
| `ZOOM-12` | `egm-zoom-out` | Stage 8 | Item 2: Reverse Proxy Image Caching |
| `CRIT-02` | `egm-design` | Stage 7 | Item 3: Reconcile Specification Section Omissions |
| `ZOOM-02` | `egm-zoom-out` | Stage 5 | Item 4: Non-Destructive Catalog Seeding |
| `ZOOM-01` | `egm-zoom-out` | Stage 5 | Item 5: Codebase Reuse (`MonetaryDecimalField`) |
| `READ-09` | `egm-codebase-details` | Stage 9 | Item 5: Codebase Reuse (`unigerman` logger) |
| `READ-03` | `egm-codebase-details` | Stage 9 | Item 6: Project Structure Operation Annotations |
| `READ-04` | `egm-codebase-details` | Stage 9 | Item 6: Missing Scope Boundaries |
| `READ-05` | `egm-codebase-details` | Stage 9 | Item 6: Test Partition Mismatch |
| `READ-08` | `egm-codebase-details` | Stage 9 | Item 6: Serializer and Use Case Annotations |
| `COMP-03` | `egm-comprehension` | Stage 6 | Item 6: Clean Architecture & Queryset Boundaries |
| `ZOOM-03` | `egm-zoom-out` | Stage 5 | Item 6: Clean Architecture Layering in Diagram |
| `ZOOM-14` | `egm-zoom-out` | Stage 8 | Item 6: Encapsulate `.defer()` in Adapter |
| `COMP-02` | `egm-comprehension` | Stage 6 | Item 7: Image MIME Type Storage & Validation |
| `ZOOM-13` | `egm-zoom-out` | Stage 8 | Item 7: Image MIME Type Storage & Validation |
| `READ-06` | `egm-implementation-readiness` | Stage 9 | Item 7: Image Upload Test Coverage |
| `CRIT-06` | `egm-style` | Stage 7 | Item 8: Editorial & Tone Calibration |
| `CRIT-07` | `egm-style` | Stage 7 | Item 8: Editorial & Tone Calibration |
| `CRIT-08` | `egm-structural` | Stage 7 | Item 8: Editorial & Tone Calibration (Mermaid) |
| `CRIT-09` | `egm-structural` | Stage 7 | Item 8: Editorial & Tone Calibration (Links) |
| `CRIT-10` | `egm-style` | Stage 7 | Item 8: Editorial & Tone Calibration |
| `READ-07` | `egm-style` | Stage 9 | Item 8: Editorial & Tone Calibration |
| `READ-10` | `egm-style` | Stage 9 | Item 8: Editorial & Tone Calibration |
| `COMP-04` | `egm-comprehension` | Stage 6 | Item 8: Editorial & Tone Calibration (Links) |
| `COMP-05` | `egm-comprehension` | Stage 6 | Item 8: Editorial & Tone Calibration (Naming) |
| `ZOOM-07` | `egm-zoom-out` | Stage 5 | Item 8: Editorial & Tone Calibration (Casing) |
