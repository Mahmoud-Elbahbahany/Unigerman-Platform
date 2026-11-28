# Goldfish Annotated Review Report

**Target:** `specs/010-contact-legal-seo/plan.md` (`full file`)
**Status:** resolved

## Prioritized Findings & AI Suggestions

### B1: Contradiction on Category URLs in `sitemap.xml` [`egm-design`, `egm-comprehension`] - Severity: Blocker
*   **Affected Scope:** [Lines 35, 97](specs/010-contact-legal-seo/plan.md#L35-L97) (`## Technical Context`, `## Design notes`)
*   **Discrepancy Description:** `plan.md` L35 mandates category URLs in `sitemap.xml` ("plus published category URLs"), while L97 states: "Category filters are not separate public pages. The map lists /en and /ar for the catalog index and does not add /categories/<slug>."
*   **Rationale:** An implementer cannot determine whether query-filtered category URLs or separate routes should be emitted in `sitemap.xml`.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:** In the SPA (`frontend/src/routes/index.tsx`), `/catalog` handles category filtering purely through client-side state/query parameters; there are no dedicated `/categories/<slug>` route components. Category URLs should not be emitted as separate sitemap entries.
*   ***Proposed Edit:***
    *   Location: `## Technical Context` (L35) & `## Design notes` (L97)
    *   Change: Update L35 to "Two branches, three legal documents, 100 services × 2 languages in the site map, plus catalog index (`/en`, `/ar`), partnerships, contact, and legal URLs." Reconcile L97 to explicitly state that the catalog index covers all services and category query filters are excluded from `sitemap.xml`.

---

### B2: Missing Mandatory Feature Specification Standard Sections [`egm-structural`, `egm-design`] - Severity: Blocker
*   **Affected Scope:** [Lines 1-106](specs/010-contact-legal-seo/plan.md#L1-L106) (Document-wide)
*   **Discrepancy Description:** `plan.md` lacks dedicated sections for `Problem Statement`, `Goals & Non-Goals`, `Alternatives Considered`, and `Risks & Mitigations`.
*   **Rationale:** The Feature Specification Standard ("The Alternatives Rule" and "Risks & Limits") mandates documenting evaluated alternatives with technical rejection rationales and explicit risks & mitigations.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:** Synthesize the business motivation from `spec.md`, the architectural trade-offs from `research.md`, and the operational risk mitigations identified across the EGM review directly into dedicated standard sections.
*   ***Proposed Edit:***
    *   Location: Insert `## Problem Statement`, `## Goals & Non-Goals`, `## Proposed Architecture`, `## Alternatives Considered`, and `## Risks & Mitigations`.

---

### B3: Contradicts Code — `backend/catalog/application/` Port Does Not Exist [`egm-codebase-details`, `egm-zoom-out`] - Severity: Blocker
*   **Affected Scope:** [Lines 49, 78](specs/010-contact-legal-seo/plan.md#L49-L78) (`## Constitution Check`, `## Project Structure`)
*   **Discrepancy Description:** `plan.md` asserts that `backend/catalog/application/` is an "existing port used to list published category and product slugs".
*   **Rationale:** In the codebase, `backend/catalog/application/__init__.py` is empty and no listing port exists. Describing it as existing misstates implementation scope.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:** The port must be explicitly listed as a new module to be created (`backend/catalog/application/public_listings.py`) with explicit function signatures.
*   ***Proposed Edit:***
    *   Location: `## Project Structure` & `## Design Notes`
    *   Change: Document `backend/catalog/application/public_listings.py` as a new file exposing `list_published_category_slugs() -> list[str]` and `list_active_product_slugs() -> list[tuple[str, datetime]]`.

---

### B4: Contradicts Code — Reverse Proxy Routing Topology for `sitemap.xml` and `robots.txt` [`egm-codebase-details`, `egm-zoom-out`] - Severity: Blocker
*   **Affected Scope:** [Lines 15, 27, 85](specs/010-contact-legal-seo/plan.md#L15-L85) (`## Summary`, `## Technical Context`, `## Project Structure`)
*   **Discrepancy Description:** `plan.md` states: "Frontend Nginx serves the SPA and robots.txt and proxies /sitemap.xml."
*   **Rationale:** In `docker-compose.yml`, `unigerman_nginx` (`docker/nginx/nginx.conf`) is the edge gateway that routes traffic to `django_backend` and `frontend_static`. `frontend/nginx.conf` has no upstream to Django.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:** `/sitemap.xml` must be proxied at the edge in `docker/nginx/nginx.conf` directly to `django_backend`. Static `robots.txt` belongs in `frontend/public/robots.txt` served directly by `frontend_static`.
*   ***Proposed Edit:***
    *   Location: `## Summary`, `## Technical Context`, `## Project Structure`
    *   Change: Specify `docker/nginx/nginx.conf` proxies `/sitemap.xml` to `django_backend`, and `frontend/public/robots.txt` is served statically.

---

### B5: Missing Repository-Relative File Allowlist [`egm-implementation-readiness`, `egm-codebase-details`] - Severity: Blocker
*   **Affected Scope:** [Lines 70-88](specs/010-contact-legal-seo/plan.md#L70-L88) (`### Source Code`)
*   **Discrepancy Description:** `plan.md` lists directory stubs and placeholders without marking each file as `Create`, `Modify`, or `Delete`, and omits exact repository-relative paths for critical backend and frontend wiring files.
*   **Rationale:** Violates Target Scope & File Boundary requirement of the Implementation Readiness Standard.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:** Enumerate every file to be created or modified with repository-relative paths.
*   ***Proposed Edit:***
    *   Location: `### Source Code (repository root)`
    *   Change: Replace directory tree with a strict create/modify file allowlist.

---

### B6: Codebase Integration Traps (Staff Admin Site, Celery Discovery, Logger) [`egm-codebase-details`] - Severity: Blocker
*   **Affected Scope:** [Lines 73-76, 95-98](specs/010-contact-legal-seo/plan.md#L73-L98) (`## Project Structure`, `## Design notes`)
*   **Discrepancy Description:** Omits mandatory codebase wiring: custom `StaffOTPAdminSite`, root `inquiries/tasks.py` entrypoint for Celery autodiscovery, and `unigerman.*` logger namespace for PostgreSQL error capture.
*   **Rationale:** Registering on default `admin.site` hides inquiries from staff; omitting root `tasks.py` prevents Celery from discovering tasks; non-`unigerman` loggers bypass `ApplicationErrorLog`.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:** Document the exact integration requirements matching `backend/orders/` and `backend/config/settings.py`.
*   ***Proposed Edit:***
    *   Location: `## Design Notes` & `## Project Structure`
    *   Change: Explicitly require `staff_admin_site.register`, root `backend/inquiries/tasks.py`, and `logging.getLogger("unigerman.inquiries.tasks")`.

---

### B7: Security Leak — Secret Staff Admin Path in Public `robots.txt` [`egm-design`] - Severity: Blocker
*   **Affected Scope:** [Contracts/public-routes.md](specs/010-contact-legal-seo/contracts/public-routes.md#L12) & [plan.md](specs/010-contact-legal-seo/plan.md#L15)
*   **Discrepancy Description:** `contracts/public-routes.md` disallows the secret staff admin prefix in public `/robots.txt`.
*   **Rationale:** Constitution Principle III requires the admin path to remain unlinked and non-default. Disclosing it in public `robots.txt` leaks the path to reconnaissance bots.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:** Remove the admin prefix from `robots.txt`. The admin portal is already protected by Nginx IP allowlisting and returns `X-Robots-Tag: noindex, nofollow`.
*   ***Proposed Edit:***
    *   Location: `## Design Notes` (and `contracts/public-routes.md`)
    *   Change: State that public `/robots.txt` disallows `/api/` and `/:lang/account/` (or profile routes), but explicitly omits the non-default staff admin prefix.

---

### M1: Undefined Anonymous CSRF Bootstrap Flow [`egm-comprehension`, `egm-design`, `egm-zoom-out`] - Severity: Major
*   **Affected Scope:** [Lines 11, 45](specs/010-contact-legal-seo/plan.md#L11-L45) (`## Summary`, `## Constitution Check`)
*   **Discrepancy Description:** `plan.md` does not explain how unauthenticated visitors obtain the CSRF token before submitting the contact form.
*   **Rationale:** Without a CSRF token, anonymous `POST /api/v1/contact/` will fail with HTTP 403.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:** The codebase already provides `GET /api/v1/auth/csrf/` (`CsrfCookieView`), called on mount in `AuthProvider`, with `apiClient` automatically injecting `X-CSRFToken` from `document.cookie` with `credentials: 'include'`.
*   ***Proposed Edit:***
    *   Location: `## Design Notes`
    *   Change: Document reuse of existing `GET /api/v1/auth/csrf/` and `apiClient` for CSRF token acquisition.

---

### M2: Over-Engineered Sitemap Caching vs. Codebase Reuse [`egm-zoom-out`, `egm-design`] - Severity: Major
*   **Affected Scope:** [Lines 15, 23, 31, 97](specs/010-contact-legal-seo/plan.md#L15-L97)
*   **Discrepancy Description:** Proposals for Celery async rebuild tasks, Redis single-flight locks, and frontend-release-date injection introduce unnecessary complexity for ~210 URLs.
*   **Rationale:** `CatalogCacheService` and `signals.py` already cache catalog data in Redis and invalidate automatically on product/category changes.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:** Cache rendered XML in Redis (`unigerman:catalog:sitemap:xml`) via `CatalogCacheService.get_or_set` (24h TTL) with invalidation hooked into `signals.py`. Add edge `proxy_cache` in `docker/nginx/nginx.conf`.
*   ***Proposed Edit:***
    *   Location: `## Technical Context` & `## Design Notes`
    *   Change: Document `CatalogCacheService` reuse and edge Nginx proxy caching.

---

### M3: Proposed Priority Celery Queues & Scheduled Sweeps [`egm-design`, `egm-inventive-catalyst`] - Severity: Major
*   **Affected Scope:** [Lines 13, 46, 98](specs/010-contact-legal-seo/plan.md#L13-L98)
*   **Discrepancy Description:** Recommendations to split Celery queues into priority tiers and run periodic reconciliation sweeps for contact mail.
*   **Rationale:** Single worker Compose setup and 3 req/10 min/IP rate limit make priority queues and scheduled sweeps disproportionate and over-engineered.
*   ***AI Suggestion:*** CONTEST / PROPOSE FIX
*   ***Justification:** CONTEST the addition of separate queues and Beat sweeps as premature optimization (per Stage 8 Skeptical Architect). PROPOSE FIX to retain the robust single-queue `@shared_task(max_retries=3, retry_backoff=True)` and log final failures to `unigerman.inquiries.tasks`, leaving leads as `new` in PostgreSQL for staff Admin visibility.
*   ***Proposed Edit:***
    *   Location: `## Design Notes`
    *   Change: Document the single-queue retry policy and `ApplicationErrorLog` integration.

---

### M4: Rate Limiting: Trusted IP Extraction & Fail-Open Semantics [`egm-design`, `egm-zoom-out`] - Severity: Major
*   **Affected Scope:** [Lines 13, 23, 93](specs/010-contact-legal-seo/plan.md#L13-L93)
*   **Discrepancy Description:** Client IP resolution order and Redis failure semantics are omitted. Naive `REMOTE_ADDR` collapses all traffic onto Nginx; blind `X-Forwarded-For` allows spoofing.
*   **Rationale:** Security risk (bypass or self-DoS) and availability risk if Redis is down.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:** Resolve client IP via trusted `X-Real-IP` set by edge Nginx. Implement atomic Redis `INCR` + `EXPIRE` with fail-open error handling (log warning and permit request) and return `Retry-After` on HTTP 429. Invalid and honeypot submissions also count toward the limit.
*   ***Proposed Edit:***
    *   Location: `## Design Notes`
    *   Change: Detail trusted `X-Real-IP` extraction, atomic counting, fail-open behavior, and `Retry-After` header.

---

### M5: Phone Validation Regex & Error Envelopes [`egm-design`, `egm-codebase-details`] - Severity: Major
*   **Affected Scope:** [Line 94](specs/010-contact-legal-seo/plan.md#L94), [contracts/contact-api.json](specs/010-contact-legal-seo/contracts/contact-api.json#L9)
*   **Discrepancy Description:** Regex in `contact-api.json` rejects standard E.164 Egyptian phone numbers (`+2010XXXXXXXX`), and custom error envelope `{ "fields": ... }` diverges from codebase.
*   **Rationale:** Rejection of valid Egyptian mobile numbers violates spec SC-002.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:** Reuse `backend/orders/infrastructure/serializers.py` `EGYPTIAN_PHONE_REGEX` (`^(?:\+20|0)?1[0125]\d{8}$`), which accepts both `+201...` and `01...` with valid carrier prefixes `[0125]`. Use standard DRF serializer error envelope.
*   ***Proposed Edit:***
    *   Location: `## Design Notes` (and `contracts/contact-api.json`)
    *   Change: Standardize phone validation on `EGYPTIAN_PHONE_REGEX` and normalize to `01XXXXXXXXX`.

---

### M6: Clarify Uninstalled `React Hook Form` Dependency [`egm-zoom-out`] - Severity: Major
*   **Affected Scope:** [Lines 11, 21, 44](specs/010-contact-legal-seo/plan.md#L11-L44)
*   **Discrepancy Description:** `plan.md` lists `React Hook Form` as an existing primary dependency, but `frontend/package.json` does not include it.
*   **Rationale:** Constitution Principle II §4 states forms use React Hook Form with Zod, but the package must be explicitly installed.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:** Explicitly document adding `react-hook-form` and `@hookform/resolvers` to `frontend/package.json` in the file boundary and installation instructions.
*   ***Proposed Edit:***
    *   Location: `## Technical Context` & `## Project Structure`
    *   Change: List `frontend/package.json` under modified files and document the dependency addition.

---

### M7: Client-Side Head Updates & Expanded Playwright Test Plan [`egm-design`, `egm-codebase-details`] - Severity: Major
*   **Affected Scope:** [Lines 25, 99](specs/010-contact-legal-seo/plan.md#L25-L99)
*   **Discrepancy Description:** `ProductDetailPage.tsx` currently does not update title or meta description, and Playwright checklist omits product metadata, 375px RTL layout, honeypot, and 429 tests.
*   **Rationale:** SEO and mobile verification gates must be enforceable.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:** Specify client-side metadata updates in `ProductDetailPage.tsx` and new contact/legal pages. Expand Playwright release checks.
*   ***Proposed Edit:***
    *   Location: `## Design Notes` & `## Technical Context`
    *   Change: Document client-side head updates and complete Playwright verification checklist.

---

### M8: Incremental Engineering Phases & Test Runner Rules [`egm-implementation-readiness`, `egm-codebase-details`] - Severity: Major
*   **Affected Scope:** [Lines 25, 102-106](specs/010-contact-legal-seo/plan.md#L25-L106)
*   **Discrepancy Description:** Lines 102–106 only list slash-command status, omitting engineering implementation phases and test runner directory rules (`backend/pyproject.toml` tests path and `vitest.config.ts` path rules).
*   **Rationale:** Implementers need structured, incremental build phases and knowledge of test runner directory matching.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:** Replace generator status with a 5-phase engineering implementation plan and test suite guidelines.
*   ***Proposed Edit:***
    *   Location: `## Implementation Phases`
    *   Change: Detail Phase 1 (Catalog Port & Shared Models), Phase 2 (Backend Inquiries & Tasks), Phase 3 (Edge Sitemap & Robots), Phase 4 (Frontend Pages & Validation), Phase 5 (Verification & Release Gates).

---

### M9: Approved Branch Data, Legal Copy Assets, & Navigation Links [`egm-implementation-readiness`, `egm-codebase-details`] - Severity: Major
*   **Affected Scope:** [Lines 80-84, 90-99](specs/010-contact-legal-seo/plan.md#L80-L99)
*   **Discrepancy Description:** Specific branch addresses, phone numbers, map URLs, and legal text are missing, as well as navigation entries in `Header.tsx` and `Footer.tsx`.
*   **Rationale:** Developers cannot complete UI pages without approved content and navigation entrypoints.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:** Document the approved branch details, legal text requirements, category dropdown query (`useCatalog`), and navigation wiring in `Header.tsx` / `Footer.tsx`.
*   ***Proposed Edit:***
    *   Location: `## Design Notes` & `### Source Code`
    *   Change: Detail branch data structure, legal copy structure in `locales/{en,ar}/translation.json`, and navigation link updates.

---

### N1–N3: Style, Formatting, and Table Indexes [`egm-style`, `egm-structural`, `egm-design`] - Severity: Nit
*   **Affected Scope:** Lines 3–5, 33, 90, 96, 102
*   **Discrepancy Description:** Inconsistent heading capitalization, duplicate links, lack of DB composite indexes.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:** Standardize on Title Case, eliminate redundant spec links and command noise, and add composite indexes `(status, created_at DESC)` and `(branch_id, status, created_at DESC)`.
*   ***Proposed Edit:***
    *   Location: Throughout `plan.md`.
