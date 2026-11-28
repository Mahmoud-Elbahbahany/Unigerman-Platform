# Initial Zoom Out Review Report

- **Target File**: `specs/010-contact-legal-seo/plan.md`
- **Scope**: Full file (Lines 1–106)
- **Reviewers**: `egm-zoom-out` (Skeptical Architect), `egm-inventive-catalyst` (Inventive Catalyst)
- **Date**: 2026-11-28

---

## Part 1: Skeptical Architect Findings (`egm-zoom-out`)

### Finding 1.1: Architectural Mismatch & Missing Module Ownership for `sitemap.xml` and `robots.txt`
- **Severity**: 🟡 Major
- **Affected Scope**: `## Summary` (L15), `## Technical Context` (L27), `## Project Structure` (L72–86)
- **Simplicity Rationale**: `plan.md` states: `"Frontend Nginx serves the SPA and robots.txt and proxies /sitemap.xml."` In the actual deployment layout (`docker-compose.yml` L2–35, `docker/nginx/nginx.conf` L46–248, `frontend/nginx.conf` L1–44), `frontend/nginx.conf` is an internal static SPA server with no backend upstream. Public origin routing (`/api/`, `/secure-admin-portal/`, `/`) lives in the edge gateway `docker/nginx/nginx.conf`. Furthermore, `plan.md` never specifies which backend module owns `sitemap.xml` generation or what backend route `/sitemap.xml` proxies to. `robots.txt` belongs in `frontend/public/robots.txt` (standard Vite static asset), and `/sitemap.xml` should route through `docker/nginx/nginx.conf` to an explicitly owned endpoint in `catalog` or `common`.

### Finding 1.2: Proposing Uninstalled Dependency (`React Hook Form`) Over Existing Codebase Patterns
- **Severity**: 🟡 Major
- **Affected Scope**: `## Summary` (L11), `## Technical Context` (L21), `## Constitution Check` (L44)
- **Simplicity Rationale**: `plan.md` lists `React Hook Form` under existing `Primary Dependencies` and prescribes it for the contact form. However, `frontend/package.json` does not include `react-hook-form` or `@hookform/resolvers`. Existing forms (`frontend/src/components/checkout/CheckoutWizard.tsx` and `frontend/src/features/partnerships/InquiryForm.tsx`) use plain React controlled state + `zod.safeParse()`, paired with `frontend/src/api/client.ts` (`apiClient`, handling `X-CSRFToken` and `credentials: 'include'`) and existing phone validation (`egyptianPhoneRegex`). Adding `react-hook-form` solely for a 6-field form diverges from the rest of the frontend unless intentionally adopted project-wide.

### Finding 1.3: Reinventing Redis Caching & Introducing Stale-Date Build Mechanism for `sitemap.xml`
- **Severity**: 🟡 Major
- **Affected Scope**: `## Summary` (L15), `## Technical Context` (L23, L31), `## Design notes` (L97)
- **Simplicity Rationale**: `plan.md` introduces a standalone `"prepared site-map document"` key in Redis requiring `"the frontend release date supplied when the prepared copy is built"` (per `research.md`). However, `backend/catalog/infrastructure/cache.py` (`CatalogCacheService`) already caches all active products and categories in Redis with automatic signal-based invalidation (`signals.py`). Creating a separate prepared document lifecycle with an unspecified build/refresh trigger and release-date injection adds unnecessary complexity. Reusing `CatalogCacheService` to cache the rendered XML and invalidating via signals achieves crawler protection without bespoke cache-warming mechanics.

### Finding 1.4: Assuming a Repository-Free `catalog/application/` Port That Does Not Exist
- **Severity**: 🟡 Major
- **Affected Scope**: `## Constitution Check` (L49), `## Project Structure` (L78)
- **Simplicity Rationale**: `plan.md` describes `backend/catalog/application/` as an `"existing port used to list published category and product slugs"` and claims `inquiries` `"calls the catalog application interface for category slugs and does not import catalog models."` In reality, `backend/catalog/application/__init__.py` is empty and `backend/catalog/application/use_cases.py` requires instantiating and injecting `catalog.infrastructure.repositories` (and bypasses `CatalogCacheService`). An explicit, clean application facade/service in `catalog/application/` must be authored rather than assuming an existing port.

### Finding 1.5: Reinventing Redis Rate Limiting & Client-IP Extraction
- **Severity**: 🟡 Major
- **Affected Scope**: `## Technical Context` (L23), `## Design notes` (L93)
- **Simplicity Rationale**: `plan.md` specifies a bespoke Redis rate-limit counter without reusing existing rate-limiting implementations: `backend/authentication/infrastructure/rate_limiters.py` already implements Redis `INCR` + `EXPIRE` fixed-window counters with fail-open handling, and `backend/orders/infrastructure/views.py` implements IP throttling via DRF `AnonRateThrottle`. Client IP extraction is already duplicated across multiple apps (`orders`, `authentication`, `catalog`). Reusing or extracting a shared throttle/rate-limiter and IP helper in `common/` avoids a redundant implementation.

### Finding 1.6: Logger Configuration Already Handles PostgreSQL Error Persistence
- **Severity**: 🟢 Nit
- **Affected Scope**: `## Design notes` (L98)
- **Simplicity Rationale**: `backend/config/settings.py` already routes any `unigerman.*` logger `ERROR` record directly to `common.logging.PostgreSQLLogHandler` (with sensitive key scrubbing). The inquiry task only needs an `ERROR` log on final failure (`MaxRetriesExceededError`)—no custom error-log persistence code is needed.

### Finding 1.7: Altitude Drops & Underspecified SEO Head Tags
- **Severity**: 🟢 Nit
- **Affected Scope**: `## Design notes` (L92, L94, L95, L99)
- **Simplicity Rationale**: Lines 92–95 repeat contract and schema details, while line 99 omits how `ProductDetailPage.tsx` will update head tags (native React 19 metadata hoisting vs effect).

### Finding 1.8: Unaddressed Existing Public Route `/:lang/services`
- **Severity**: 🟢 Nit
- **Affected Scope**: `## Technical Context` (L35), `## Design notes` (L97)
- **Simplicity Rationale**: `frontend/src/routes/index.tsx` publishes `/:lang/services` (`ServicesPage.tsx`), which is neither listed in Scale/Scope nor explicitly addressed in Design notes.

---

## Part 2: Inventive Catalyst Findings (`egm-inventive-catalyst`)

### Finding 2.1: False Compromise on Edge Proxying for `/sitemap.xml`
- **Severity**: 🟡 Major
- **Affected Scope**: `Summary` (L15), `Technical Context` (L27, L31), `Constitution Check` (L44)
- **False Compromise**: Accepts routing every `/sitemap.xml` crawler request through Frontend Nginx -> Backend Nginx -> Django/Gunicorn to read a prepared XML string from Redis, treating Principle II as requiring live WSGI application hops for static-like documents. Under crawler bursts, this couples crawler traffic directly to the transactional Gunicorn worker pool.
- **Proposed Resolution**: **Extraction / Taking Out** + **Beforehand Cushioning** — Terminate crawler bursts at the Nginx edge by enabling `proxy_cache` with `proxy_cache_lock` and `proxy_cache_use_stale updating` on the Nginx `/sitemap.xml` proxy location.
- **Secondary Liabilities**: Adds Nginx `proxy_cache` zone configuration and header management, plus a bounded TTL propagation window.

### Finding 2.2: Sitemap Cache Lifecycle & Freshness Contradiction
- **Severity**: 🟡 Major
- **Affected Scope**: `Summary` (L15), `Technical Context` (L23, L31), `Design notes` (L97)
- **False Compromise**: Treats caching `sitemap.xml` in a single Redis key as resolving freshness vs DB protection without resolving the invalidation contradiction: lazy request-time population risks cold-cache stampedes, while manual build leaves catalog updates stale.
- **Proposed Resolution**: **Preliminary Action** + **Beforehand Cushioning** — Pre-compute and refresh the Redis sitemap document asynchronously via a Celery task triggered by catalog publish/update events (via the catalog interface) and release metadata updates, guarded by a Redis single-flight lock and stale-while-revalidate serving.
- **Secondary Liabilities**: Requires wiring catalog mutation hooks to an async rebuild task and managing lock/stale keys in Redis.

### Finding 2.3: Post-Commit Inquiry Notification Recovery Surrender
- **Severity**: 🟡 Major
- **Affected Scope**: `Summary` (L13), `Design notes` (L95, L98)
- **False Compromise**: Treats sub-second visitor confirmation and free-tier SMTP limits as incompatible with active delivery recovery once three Celery retries fail—surrendering to passive PostgreSQL error logging and leaving `Inquiry.status` as `new`. Overloading business status `new` as the recovery path makes unnotified leads indistinguishable from notified `new` leads in Django Admin.
- **Proposed Resolution**: **Self-Service** + **Blessing in Disguise** — Separate delivery tracking (`notification_status`: `pending` / `sent` / `failed`) from the visitor lifecycle status (`new → contacted → closed`), and pair exhausted-retry error records with a periodic Celery reconciliation sweep plus an explicit Admin re-dispatch action.
- **Secondary Liabilities**: Introduces additional schema state and migration in `backend/inquiries`, periodic Celery Beat sweep overhead, and idempotency guards.

### Finding 2.4: Client-Rendered SEO Metadata False Compromise
- **Severity**: 🟢 Nit
- **Affected Scope**: `Summary` (L11), `Design notes` (L99)
- **False Compromise**: Conflates prohibition of runtime SSR with build-time static HTML generation—accepting client-JS-only `<title>` and `<meta name="description">` rendering across public routes, even for static bilingual routes (`/:lang/contact`, `/:lang/refund-policy`, etc.) whose text ships in `locales/{en,ar}` at build time.
- **Proposed Resolution**: **Preliminary Action** — Pre-render static HTML shells during Vite build for known static localized routes.
- **Secondary Liabilities**: Adds static-route prerendering configuration to frontend build and per-route `try_files` handling in Nginx.
