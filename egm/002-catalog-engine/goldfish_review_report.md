# Goldfish Annotated Review Report

**Target:** `specs/002-catalog-engine/plan.md` (`full file`, lines 1–203)  
**Status:** `resolved`

---

## Prioritized Findings & AI Suggestions

### 1. Redis Cache Backend Ambiguity & Non-Existent `cache.keys()` Pattern Deletion [`egm-codebase-details` / `egm-implementation-readiness`] - Severity: Blocker
* **Affected Scope:** [plan.md#L77](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/002-catalog-engine/plan.md#L77), [plan.md#L106](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/002-catalog-engine/plan.md#L106), [plan.md#L178-L179](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/002-catalog-engine/plan.md#L178-L179); cross-reference `backend/config/settings.py` lines 190–195 and `data-model.md` §3.
* **Discrepancy Description:** `plan.md` lists dependencies ambiguously as `django-redis (or Django core RedisCache)`. In the codebase, `backend/config/settings.py` configures `CACHES["default"]` using Django core's `django.core.cache.backends.redis.RedisCache` without `django-redis`. Child specifications (`data-model.md` and `research.md`) instruct invalidation via `cache.delete_many(cache.keys("unigerman:catalog:*"))`. Calling `cache.keys()` on Django's built-in `RedisCache` raises an immediate `AttributeError: 'RedisCache' object has no attribute 'keys'`. Furthermore, calling `KEYS` in production Redis is a blocking O(N) operation.
* **Rationale:** Violates the Zero-Decision Rule and causes runtime application crashes during cache invalidation.
* **AI Suggestion:** PROPOSE FIX
* **Justification:** Eliminate `(or Django core RedisCache)` ambiguity. Standardize strictly on Django core's configured `django.core.cache.backends.redis.RedisCache`. By adopting the single-collection caching strategy, invalidation deletes at most two known keys (`unigerman:catalog:products:all` and `unigerman:catalog:products:detail:{slug}`) using standard `cache.delete_many([key1, key2])`, removing `cache.keys()` pattern matching entirely.
* **Proposed Edit:**
  * Location: `specs/002-catalog-engine/plan.md` lines 77, 106, 178–179
  * Change: Specify `django.core.cache.backends.redis.RedisCache` as the primary cache backend. Explicitly define cache invalidation using `cache.delete_many(["unigerman:catalog:products:all", f"unigerman:catalog:products:detail:{slug}"])` inside `transaction.on_commit()`.

---

### 2. Contradiction in Cache Strategy (Single-Collection vs. Combinatorial Query Keys) [`egm-implementation-readiness` / `egm-zoom-out`] - Severity: Blocker
* **Affected Scope:** [plan.md#L27](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/002-catalog-engine/plan.md#L27), [plan.md#L105-L108](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/002-catalog-engine/plan.md#L105-L108); cross-reference `spec.md` lines 21, 73–74 and `data-model.md` §3.
* **Discrepancy Description:** `spec.md` (lines 21, 73–74) mandates caching the full active-product dataset at `unigerman:catalog:products:all` and filtering/paginating in-memory (< 1ms). In contrast, `data-model.md` and `research.md` propose generating combinatorial cache keys per query coordinate (`unigerman:catalog:products:list:{category_id}:{page}:{page_size}`), causing severe cache fragmentation for a trivial 50 KB dataset. Furthermore, speculative mitigations (distributed Redis locks, XFetch, Celery queues, namespace versioning) were proposed in earlier reviews.
* **Rationale:** Violates the Zero-Decision Rule and introduces severe over-engineering.
* **AI Suggestion:** PROPOSE FIX
* **Justification:** Enforce `spec.md`'s single-collection caching architecture. A 100-product catalog (< 50 KB JSON) is easily cached under a single key, giving 100% cache hits across all client query parameters (`?category=`, `?page=`, `?page_size=`). Speculative distributed mutexes, XFetch algorithms, and Celery queues are explicitly rejected.
* **Proposed Edit:**
  * Location: `specs/002-catalog-engine/plan.md` (Goals & Alternatives Considered)
  * Change: Explicitly specify single-collection caching: `unigerman:catalog:products:all`, `unigerman:catalog:categories:all`, and `unigerman:catalog:products:detail:{slug}`. Note that filtering and pagination occur in-process, and reject speculative distributed locks and queue-based invalidators.

---

### 3. Python Worker Saturation via Direct `bytea` Binary Image Streaming [`egm-design`] - Severity: Blocker
* **Affected Scope:** [plan.md#L26](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/002-catalog-engine/plan.md#L26), [plan.md#L36](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/002-catalog-engine/plan.md#L36), [plan.md#L54](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/002-catalog-engine/plan.md#L54), [plan.md#L68-L70](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/002-catalog-engine/plan.md#L68-L70)
* **Discrepancy Description:** Streaming up to 5 MB binary images directly through Django Gunicorn workers creates head-of-line blocking and thread exhaustion under concurrent client catalog browsing. However, offloading via Nginx `X-Accel-Redirect` / `sendfile` violates Constitution Principle I by requiring database bytea extraction onto shared Docker disk volumes.
* **Rationale:** Exhausts Gunicorn worker threads and delays concurrent JSON API queries.
* **AI Suggestion:** PROPOSE FIX
* **Justification:** Retain direct DRF streaming from PostgreSQL `bytea`, but configure Nginx reverse proxy caching (`proxy_cache`) at the proxy layer for `/api/v1/products/*/image/`. Nginx caches the binary response after the first fetch, serving repeat requests directly from cache without touching Python workers or PostgreSQL.
* **Proposed Edit:**
  * Location: `specs/002-catalog-engine/plan.md` (Proposed Architecture & Goals)
  * Change: Document Nginx reverse proxy caching (`proxy_cache cache_zone 24h`) for `/api/v1/products/*/image/`, while preserving direct Django DRF `HttpResponse` streaming from PostgreSQL `bytea`.

---

### 4. Specification Symmetry & Trade-off Linkage in Introductory Scope [`egm-design` / `egm-structural`] - Severity: Blocker
* **Affected Scope:** [plan.md#L1-L72](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/002-catalog-engine/plan.md#L1-L72)
* **Discrepancy Description:** Lines 1–72 outline Summary, Problem Statement, Goals/Non-Goals, and Proposed Architecture in isolation without embedding trade-off justifications or cross-referencing `## Alternatives Considered` and `## Risks & Mitigations`.
* **Rationale:** Violates the Feature Specification Standard (The Alternatives Rule & Risks/Limits).
* **AI Suggestion:** PROPOSE FIX
* **Justification:** Embedding explicit architectural trade-off rationales and cross-references directly in `## Proposed Architecture` ensures compliance with the standard.
* **Proposed Edit:**
  * Location: `specs/002-catalog-engine/plan.md` line 38 (`## Proposed Architecture`)
  * Change: Add an introductory subsection summarizing architectural trade-offs with explicit links to `## Alternatives Considered` and `## Risks & Mitigations`.

---

### 5. Client Caching Inconsistency — HTTP `immutable` on Mutable Slug URIs [`egm-design` / `egm-zoom-out`] - Severity: Major
* **Affected Scope:** [plan.md#L26](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/002-catalog-engine/plan.md#L26) (`GET /api/v1/products/{slug}/image/`)
* **Discrepancy Description:** Setting `Cache-Control: public, max-age=86400, immutable` on mutable slug URLs prevents browser revalidation when staff replace an image in Django Admin.
* **Rationale:** Causes stale image display for up to 24 hours with zero capability for server-side invalidation.
* **AI Suggestion:** PROPOSE FIX
* **Justification:** Drop the `immutable` directive from `plan.md`. Set `Cache-Control: public, max-age=86400` with an `ETag` header derived from the product's `updated_at` timestamp to enable 304 Not Modified revalidation.
* **Proposed Edit:**
  * Location: `specs/002-catalog-engine/plan.md` line 26
  * Change: Replace `Cache-Control: public, max-age=86400, immutable` with `Cache-Control: public, max-age=86400` and `ETag: W/"<product.updated_at.timestamp()>"` conditional revalidation.

---

### 6. Destructive Seeding Strategy Violates Requirements [`egm-zoom-out`] - Severity: Major
* **Affected Scope:** [plan.md#L9](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/002-catalog-engine/plan.md#L9), [plan.md#L112-L114](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/002-catalog-engine/plan.md#L112-L114)
* **Discrepancy Description:** `plan.md` specifies `update_or_create` for `python manage.py seed_catalog`. This directly violates `spec.md` (Clarification Q8 & Acceptance Scenario 4.3), which mandates inserting missing items only. Running `update_or_create` on every deployment would overwrite live quarterly price adjustments and image metadata entered by staff in Django Admin.
* **Rationale:** Violates requirements and destroys production administrative modifications.
* **AI Suggestion:** PROPOSE FIX
* **Justification:** Update `plan.md` to specify `get_or_create` (or `bulk_create(..., ignore_conflicts=True)`), ensuring idempotent and non-destructive catalog seeding.
* **Proposed Edit:**
  * Location: `specs/002-catalog-engine/plan.md` lines 9, 113
  * Change: Replace `update_or_create` with `get_or_create` (or `bulk_create(..., ignore_conflicts=True)`), explicitly documenting that existing live records, custom prices, active flags, and image data are preserved.

---

### 7. Reinventing the Wheel — Overlooking Existing `MonetaryDecimalField` and `unigerman` Logger [`egm-zoom-out` / `egm-codebase-details`] - Severity: Major
* **Affected Scope:** [plan.md#L24](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/002-catalog-engine/plan.md#L24), [plan.md#L95](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/002-catalog-engine/plan.md#L95), [plan.md#L120](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/002-catalog-engine/plan.md#L120), [plan.md#L175](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/002-catalog-engine/plan.md#L175)
* **Discrepancy Description:** The codebase already provides `MonetaryDecimalField` in `backend/common/serializers.py` (configured with `max_digits=10`, `decimal_places=2`, `coerce_to_string=True`) and a configured `unigerman` logger channel in `settings.py` routing through `PostgreSQLLogHandler`. The plan proposed re-implementing ad-hoc serializers and logging.
* **Rationale:** Violates codebase reuse principles and creates pattern fragmentation.
* **AI Suggestion:** PROPOSE FIX
* **Justification:** Explicitly mandate importing and reusing `MonetaryDecimalField` and routing cache failover logs to `logging.getLogger("unigerman.catalog")`.
* **Proposed Edit:**
  * Location: `specs/002-catalog-engine/plan.md` lines 24, 95, 120, 175
  * Change: Cite `backend/common/serializers.py` (`MonetaryDecimalField`) and `logging.getLogger("unigerman.catalog")` directly.

---

### 8. File Tree Operation Annotations Missing (`[Create]` / `[Modify]` / `[Delete]`) [`egm-codebase-details`] - Severity: Major
* **Affected Scope:** [plan.md#L142-L200](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/002-catalog-engine/plan.md#L142-L200) (`## Project Structure`)
* **Discrepancy Description:** File trees under `### Documentation` and `### Source Code` omit explicit operation tags (`[Create]`, `[Modify]`, `[Delete]`), violating the Implementation Readiness Standard.
* **Rationale:** Prevents automated Phase 5 write allowlist validation during implementation.
* **AI Suggestion:** PROPOSE FIX
* **Justification:** Add explicit `[Create]` or `[Modify]` labels to every entry in the file trees.
* **Proposed Edit:**
  * Location: `specs/002-catalog-engine/plan.md` lines 145–199
  * Change: Prefix each file path with its corresponding operation tag (e.g. `[Modify] backend/config/settings.py`, `[Create] backend/catalog/domain/entities.py`).

---

### 9. Missing Target Scope Boundaries (`repositories.py`, `fixtures/catalog_data.json`, `pyproject.toml`) [`egm-codebase-details` / `egm-implementation-readiness`] - Severity: Major
* **Affected Scope:** [plan.md#L172-L190](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/002-catalog-engine/plan.md#L172-L190); cross-reference `tasks.md` T008, T026, T028 and `backend/pyproject.toml`.
* **Discrepancy Description:** The Project Structure tree omits:
  1. `backend/catalog/infrastructure/repositories.py` (`[Create]`) for ORM repository adapters.
  2. `backend/catalog/infrastructure/fixtures/catalog_data.json` (`[Create]`) for seeding fixture data.
  3. `backend/pyproject.toml` (`[Modify]`) to add `"catalog"` to `known-first-party` to prevent Ruff isort errors.
* **Rationale:** Violates target scope boundary completeness.
* **AI Suggestion:** PROPOSE FIX
* **Justification:** Add these three paths to the Project Structure file tree.
* **Proposed Edit:**
  * Location: `specs/002-catalog-engine/plan.md` lines 172–190
  * Change: Insert the three files into the file hierarchy with descriptive comments.

---

### 10. Test Suite File Partition Mismatch Between Plan and Tasks [`egm-codebase-details`] - Severity: Major
* **Affected Scope:** [plan.md#L191-L199](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/002-catalog-engine/plan.md#L191-L199) vs `tasks.md` lines 48, 70, 91, 112
* **Discrepancy Description:** `plan.md` partitions tests into 5 files (`test_models.py`, `test_views.py`, etc.), whereas `tasks.md` partitions them into 4 user-story-focused files (`test_catalog_list.py`, `test_product_detail_and_image.py`, `test_cache_invalidation.py`, `test_seed_catalog.py`).
* **Rationale:** Violates the Zero-Decision Rule and creates file naming ambiguity.
* **AI Suggestion:** PROPOSE FIX
* **Justification:** Reconcile test file naming in `plan.md` to match `tasks.md` exactly.
* **Proposed Edit:**
  * Location: `specs/002-catalog-engine/plan.md` lines 191–199
  * Change: Replace test file listings with the 4 user-story test files from `tasks.md`.

---

### 11. Image MIME Type Storage and Upload Validation Test Coverage [`egm-comprehension` / `egm-implementation-readiness`] - Severity: Major
* **Affected Scope:** [plan.md#L68-L70](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/002-catalog-engine/plan.md#L68-L70), [plan.md#L191-L199](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/002-catalog-engine/plan.md#L191-L199); cross-reference `data-model.md` §2.2.
* **Discrepancy Description:** The schema diagram omits `image_mime_type`, and the test plan omits validation assertions for image magic byte detection and enforcing the 5 MB upload limit.
* **Rationale:** Leads to missing columns in migrations and unverified image security boundaries.
* **AI Suggestion:** PROPOSE FIX
* **Justification:** Update the diagram to include `image_mime_type: VARCHAR(64)` and add explicit upload validation test assertions to the test plan.
* **Proposed Edit:**
  * Location: `specs/002-catalog-engine/plan.md` lines 68–70, 196
  * Change: Add `image_mime_type` to the `products` table schema in the diagram and add magic byte validation test assertions to `test_product_detail_and_image.py`.

---

### 12. Clean Architecture Layering and Encapsulating `.defer('image_data')` [`egm-zoom-out` / `egm-comprehension`] - Severity: Major
* **Affected Scope:** [plan.md#L40-L71](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/002-catalog-engine/plan.md#L40-L71), [plan.md#L97](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/002-catalog-engine/plan.md#L97)
* **Discrepancy Description:** The Proposed Architecture diagram showed DRF views bypassing Clean Architecture use cases and querying PostgreSQL/Redis directly. Furthermore, the constraint requiring `.defer('image_data')` was unassigned to any specific layer.
* **Rationale:** Creates architectural confusion regarding layer responsibilities.
* **AI Suggestion:** PROPOSE FIX
* **Justification:** Update the diagram to show DRF Views delegating to Application Use Cases, and explicitly specify that `DjangoProductRepository` encapsulates `.defer('image_data')` internally.
* **Proposed Edit:**
  * Location: `specs/002-catalog-engine/plan.md` lines 40–71, 97
  * Change: Update the diagram and annotate `DjangoProductRepository` as encapsulating `.defer('image_data')`.

---

### 13. Speculative Forward-Compatibility Claim ("Python 3.15 LTS") [`egm-style`] - Severity: Major
* **Affected Scope:** [plan.md#L75](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/002-catalog-engine/plan.md#L75)
* **Discrepancy Description:** Line 75 claims `container baseline forward-compatible with Python 3.15 LTS`, which is unverified hedging regarding an unreleased runtime.
* **Rationale:** Violates technical documentation objectivity guidelines.
* **AI Suggestion:** PROPOSE FIX
* **Justification:** Calibrate the language version to `Python 3.12+`.
* **Proposed Edit:**
  * Location: `specs/002-catalog-engine/plan.md` line 75
  * Change: Replace `Python 3.12+ (container baseline forward-compatible with Python 3.15 LTS)` with `Python 3.12+`.

---

### 14. Uncalibrated Claims & Hyperbole ("Instant", "Comprehensive") [`egm-style`] - Severity: Major
* **Affected Scope:** [plan.md#L17](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/002-catalog-engine/plan.md#L17), [plan.md#L30](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/002-catalog-engine/plan.md#L30)
* **Discrepancy Description:** Line 17 uses *"instant wildcard cache invalidation"*, and line 30 uses *"Comprehensive pytest coverage"*.
* **Rationale:** Uncalibrated hyperbole and subjective claims.
* **AI Suggestion:** PROPOSE FIX
* **Justification:** Calibrate line 17 to *"sub-100ms cache invalidation"* and narrow line 30 to concrete unit and integration test suites.
* **Proposed Edit:**
  * Location: `specs/002-catalog-engine/plan.md` lines 17, 30
  * Change: Replace *"instant"* with *"sub-100ms"*, and replace line 30 with *"Unit and integration test suites covering models, serializers, views, image streaming, signal invalidation, and cache failover."*

---

### 15. In-Process Worker Microcaches and Custom Circuit Breakers [`egm-zoom-out` vs. `egm-design`] - Severity: Major
* **Affected Scope:** [plan.md#L118-L121](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/002-catalog-engine/plan.md#L118-L121) (`Risks & Mitigations`)
* **Discrepancy Description:** Critic CRIT-05 suggested adding an in-process local memory microcache (`lru_cache` or `TTLCache`) and a custom circuit breaker inside Django workers during Redis failover.
* **Rationale:** As established in Intermediate Zoom Out (`ZOOM-10`), in-process memory is isolated per Gunicorn worker; serving from local memory caches prevents live admin price updates from reflecting across workers, violating the core pricing consistency requirement. PgBouncer already handles connection pooling and prevents pool exhaustion.
* **AI Suggestion:** CONTEST
* **Justification:** PgBouncer is specifically architected to multiplex connections and buffer sudden failover spikes. Introducing stateful in-process caching breaks price consistency across worker processes.
* **Proposed Edit:**
  * Location: `specs/002-catalog-engine/plan.md` lines 118–121
  * Change: Explicitly document that PgBouncer transaction mode multiplexing absorbs transient connection spikes during Redis failover, keeping the Django failover stateless without in-process memory caching.

---

### 16. Editorial, Tone, Diagram Format, and Link Precision [`egm-style` / `egm-structural` / `egm-codebase-details`] - Severity: Nit
* **Affected Scope:** [plan.md#L5](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/002-catalog-engine/plan.md#L5), [plan.md#L9](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/002-catalog-engine/plan.md#L9), [plan.md#L13](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/002-catalog-engine/plan.md#L13), [plan.md#L26-L29](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/002-catalog-engine/plan.md#L26-L29), [plan.md#L40-L71](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/002-catalog-engine/plan.md#L40-L71), [plan.md#L106](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/002-catalog-engine/plan.md#L106), [plan.md#L170](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/002-catalog-engine/plan.md#L170), [plan.md#L175](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/002-catalog-engine/plan.md#L175), [plan.md#L203](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/002-catalog-engine/plan.md#L203)
* **Discrepancy Description:** ASCII diagram, bare text file references, promotional buzzwords, and missing serializer annotations (`GetProductImageUseCase`, `ProductListSerializer`, `ProductDetailSerializer`).
* **Rationale:** Minor style, navigation, and completeness refinements.
* **AI Suggestion:** PROPOSE FIX
* **Justification:** Converting to a native Mermaid flowchart, formatting clickable links, stripping promotional filler, and updating serializer annotations sharpens the document.
* **Proposed Edit:**
  * Location: Throughout `specs/002-catalog-engine/plan.md`
  * Change: Convert ASCII diagram to Mermaid flowchart, add clickable links, strip fluff modifiers, and update use case / serializer annotations.
