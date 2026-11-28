# Implementation Plan: Contact, Legal Compliance, and Search Discovery

**Branch**: `010-contact-legal-seo` | **Date**: 2026-11-28 | **Spec**: [spec.md](spec.md)

---

## Problem Statement

UniGerman requires a publicly accessible, bilingual presence for contact and regulatory compliance across its operations in Egypt:
1. **Branch Visibility & Inquiries**: Prospective students and parents need official branch details (consultation hours, addresses, phone numbers, map links) for both physical branches (Maadi and New Cairo) and a direct inquiry form to request consultations.
2. **Legal Compliance**: Operations must comply with Egyptian Consumer Protection Law (Law 181/2018) for service cancellations and refunds, provide transparent personal data processing and cross-border transfer disclosures, and clearly establish terms under Egyptian law and Cairo courts jurisdiction.
3. **Search Engine Discovery**: Catalog services, legal documents, and branch profiles must be indexable by search engines via an edge-cached `sitemap.xml` and crawlable per `robots.txt` without exposing sensitive staff administrative entrypoints.

---

## Goals & Non-Goals

### Goals
- Deliver bilingual `/contact`, `/refund-policy`, `/privacy-policy`, and `/terms` routes in English and Arabic with complete RTL layout mirroring.
- Persist consultation inquiries in PostgreSQL and asynchronously dispatch notification emails to branch mailboxes over transactional SMTP via Celery without blocking HTTP responses.
- Enforce spam and abuse protection on the public inquiry endpoint using CSRF token validation, a honeypot field, and a 3-request/10-minute/IP rate limit.
- Provide staff management of inquiries exclusively via Django Admin (`StaffOTPAdminSite`) with restricted lifecycle transitions (`new → contacted → closed`) and permanent deletion disabled.
- Expose an edge-cached `sitemap.xml` (covering static bilingual routes, partnerships, and ~100 published catalog products) and static `robots.txt`.
- Support dynamic client-side `<title>` and `<meta name="description">` updates in the SPA for product detail and contact/legal pages.

### Non-Goals
- **No Embedded Maps**: External links opening Google/Apple Maps in native apps are used instead of heavy, third-party iframe embeds.
- **No Inquiry Deletion**: Deletion is prohibited for visitors and staff; all inquiry records are preserved as immutable audit records.
- **No Staff Inbox in the SPA**: Staff workflows are isolated to Django Admin; no staff portal or messaging interface is added to the React client.
- **No Dedicated Category Sitemap Routes**: Catalog category filtering is handled via client-side state on `/catalog`; separate `/categories/<slug>` URLs are not published or listed in `sitemap.xml`.
- **No Runtime Server-Side Rendering (SSR)**: The existing two-server architecture (static SPA + JSON API) is maintained without introducing Node.js or Python HTML SSR runtimes.
- **No Marketing Pixels or Chat Widgets**: Third-party trackers and third-party chat scripts are strictly out of scope.

---

## Technical Context

**Language/Version**: TypeScript strict on React 19.3.1; Python 3.15.2, Django 6.1.3, Django REST Framework.

**Primary Dependencies**:
- *Frontend*: React Router, `react-i18next`, TanStack Query, Tailwind CSS, `react-hook-form`, `@hookform/resolvers`, Zod.
- *Backend*: Django ORM, Celery, Redis, existing transactional SMTP adapter over TLS.

**Storage**:
- PostgreSQL: table `inquiries_inquiry` with composite indexes for admin filtering.
- Redis: key `unigerman:catalog:sitemap:xml` (24h TTL) managed by `CatalogCacheService`, and rate-limit keys `unigerman:inquiries:ratelimit:<ip>`.
- Environment Variables: `INQUIRY_EMAIL_NEW_CAIRO`, `INQUIRY_EMAIL_MAADI`, `SITE_URL`.
- Static Copy: `frontend/src/locales/{en,ar}/translation.json`.

**Testing Strategy & Directory Rules**:
- *Backend (pytest)*: Tests must reside under `backend/tests/` to match `pyproject.toml` `testpaths = ["tests"]` (e.g., `backend/tests/inquiries/`). Covers serializer validation, Egyptian phone regex, honeypot fake-success, rate-limit counting (including honeypot/invalid POSTs), `transaction.on_commit` task enqueue, and admin transition guards.
- *Frontend (Vitest)*: Tests must reside under `frontend/tests/` to match `vitest.config.ts` (e.g., `frontend/tests/unit/contact/`). Covers form schema validation, loading/error states, and legal page rendering.
- *Internationalization Audit*: Verify `frontend/tests/unit/i18n-audit.test.ts` passes; ensure Arabic locale JSON contains no unapproved Latin strings.
- *End-to-End (Playwright)*: Release gate verifying contact form submission, legal routes, `/sitemap.xml`, `/robots.txt`, dynamic head metadata in `ProductDetailPage.tsx`, 375px RTL layout, honeypot behavior, and HTTP 429 throttling.

**Target Platform & Network Topology**:
- Public Edge Gateway: `docker/nginx/nginx.conf` (`unigerman_nginx`) terminates TLS, serves the SPA (`frontend_static`), proxies `/api/` to `django_backend`, and proxies `/sitemap.xml` with `proxy_cache`.
- Static Server: `frontend/nginx.conf` serves compiled Vite assets and `frontend/public/robots.txt`.
- Backend Monolith: Django / Gunicorn, Celery worker, PostgreSQL, and Redis across Compose services.

**Scale & Scope**: Two branches, three legal documents, 100 catalog services × 2 languages in the site map, plus catalog index (`/en`, `/ar`), partnerships, contact, and legal URLs.

---

## Constitution Check

| Principle | Result | Notes |
|---|---|---|
| I. PostgreSQL, money, files | Pass | Inquiries are stored strictly in PostgreSQL via Django ORM. Redis is used solely for the Celery broker, `CatalogCacheService` XML caching, and ephemeral rate-limit counters. No payment processing and no file uploads. |
| II. Two servers, API only | Pass | The SPA interacts with the backend strictly via `POST /api/v1/contact/` JSON endpoint. Edge Nginx proxies `/sitemap.xml` to Django. Form inputs are validated with React Hook Form and Zod on the client, and validated again via DRF serializers. |
| III. Auth and staff isolation | Pass | Contact inquiry submission is public and protected by Django CSRF. Inquiry status transitions and viewing exist only in `StaffOTPAdminSite` on the allowlisted staff URL path. No staff inbox exists in the SPA. |
| IV. Payments and async mail | Pass | No payments code. Inquiry notifications are dispatched asynchronously via Celery after commit over transactional SMTP (up to 3 retries with backoff). HTTP responses do not wait on SMTP delivery. |
| V. Secrets, logs, topology | Pass | Branch mailboxes and SMTP settings are read from the environment. Logs and stored errors record only inquiry ID and branch, strictly excluding message bodies and secrets. Final retry failures log to `unigerman.inquiries.tasks` into `ApplicationErrorLog`. |
| VI. Bilingual RTL and states | Pass | English and Arabic ship simultaneously. Arabic features complete RTL mirroring (`dir="rtl"`). Contact form implements `empty`, `loading`, `success`, and `error` states. Touch targets adhere to ≥ 44px. |
| VII. Modular monolith | Pass | `backend/inquiries` is a clean bounded context. It calls the catalog application interface for category validation and active listings without importing catalog models. Domain code does not import Django, DRF, or Celery. |

---

## Proposed Architecture

### End-to-End Inquiry & Notification Flow
```text
[Visitor SPA]
    │  1. App Mount: GET /api/v1/auth/csrf/ (CsrfCookieView sets csrftoken cookie)
    │  2. User Submits Form: POST /api/v1/contact/ (with X-CSRFToken & credentials: 'include')
    ▼
[Edge Gateway: docker/nginx/nginx.conf]
    │  3. Sets X-Real-IP $remote_addr, proxies to Django upstream
    ▼
[Backend DRF: backend/inquiries/infrastructure/views.py]
    │  4. Rate Limit Check: Redis INCR unigerman:inquiries:ratelimit:<ip> (Fail-open on error)
    │     -> If > 3 requests in 10 min -> Return HTTP 429 with Retry-After header
    │  5. Validate payload casing & Egyptian phone regex ^(?:\+20|0)?1[0125]\d{8}$
    │  6. Honeypot check:
    │     -> If companyWebsite non-empty -> Return HTTP 201 {"status": "received"} (no-op)
    │  7. Persist Inquiry Entity to PostgreSQL (status = 'new')
    │  8. Return HTTP 201 {"status": "received"}
    │
    └── transaction.on_commit()
            │
            ▼
        [Celery Queue: default]
            │  9. Task: dispatch_inquiry_notification(inquiry_id)
            │ 10. Send email to branch mailbox via Transactional SMTP (TLS)
            │     -> Retries up to 3 times on failure
            │     -> On final exhaustion: Log ERROR to unigerman.inquiries.tasks
            │        (Persisted in ApplicationErrorLog; Inquiry status stays 'new')
            ▼
        [Branch Mailbox (Maadi / New Cairo)]
```

### Search Engine Discovery Flow (`sitemap.xml` & `robots.txt`)
```text
[Search Crawler / Bot]
    │
    ├── GET /robots.txt
    │     ▼
    │   [Edge Nginx -> frontend_static]
    │     Returns frontend/public/robots.txt (Disallows /api/ and /:lang/account/)
    │     (Omits secret staff admin path to prevent reconnaissance leaks)
    │
    └── GET /sitemap.xml
          ▼
        [Edge Nginx: docker/nginx/nginx.conf]
          │ Checks proxy_cache sitemap_zone (with proxy_cache_lock on)
          │ -> Hit: Returns cached XML immediately
          │ -> Miss: Proxies to django_backend: /api/v1/sitemap.xml
          ▼
        [Django Catalog View: backend/catalog/infrastructure/views.py]
          │ Queries CatalogCacheService.get_or_set("unigerman:catalog:sitemap:xml")
          │ -> Hit: Returns Redis cached XML document
          │ -> Miss: Calls catalog/application/public_listings.py
          │          Constructs XML with static routes, partnerships, & product URLs
          │          Caches in Redis (24h TTL) and returns 200 XML
          │ (Purged automatically via signals.py on Product/Category changes)
```

---

## Alternatives Considered

1. **Synchronous Email Dispatch vs. Celery Asynchronous Notification**:
   - *Considered*: Sending notification email directly within the DRF view before returning the HTTP response.
   - *Rejected*: Violates Constitution Principle IV and spec SC-002 (response latency under 1 second). SMTP network timeouts would hang client requests and degrade conversion rates.

2. **Priority Celery Queues & Scheduled Sweeps vs. Single-Queue with Retry Backoff**:
   - *Considered*: Splitting Celery into separate `auth_payments` and `inquiries` queues, adding an SMTP circuit breaker, and running periodic reconciliation sweeps.
   - *Rejected*: Disproportionate operational complexity for a low-volume endpoint (capped at 3 req/10 min/IP) serving 2 branches. All inquiries are safely committed to PostgreSQL before enqueue, remaining visible to staff as `status=new` in Django Admin.

3. **Build-Time Static HTML Prerendering vs. Client-Side Head Tag Updates**:
   - *Considered*: Pre-rendering localized static HTML shells during the Vite build.
   - *Rejected*: Introduces complex per-route `try_files` configuration in Nginx, custom Vite build plugins, and diverges from existing catalog routes (`CatalogPage.tsx`). Updating head tags client-side and providing static baseline tags in `index.html` satisfies SEO requirements without adding build-time fragility.

4. **Emitting Category URLs in `sitemap.xml` vs. Catalog Index Only**:
   - *Considered*: Listing `/en/categories/<slug>` and `/ar/categories/<slug>` in `sitemap.xml`.
   - *Rejected*: In the React SPA, category filtering is executed as client-side state on `/catalog` (`/en/services`, `/ar/services`). Dedicated category landing pages do not exist; listing them in `sitemap.xml` would cause crawler 404s.

5. **Separate Custom Rate Limiter vs. Fail-Open Redis Counter with Trusted `X-Real-IP`**:
   - *Considered*: Relying on raw `REMOTE_ADDR` or custom multi-tier token buckets.
   - *Rejected*: `REMOTE_ADDR` collapses all client traffic onto the internal Nginx IP. An atomic Redis fixed-window counter reading trusted `X-Real-IP` from Nginx with fail-open fallback provides simple, robust abuse prevention.

---

## Risks & Mitigations

| Risk | Severity | Mitigation Strategy |
|---|---|---|
| **Reverse Proxy IP Spoofing** | High | Edge Nginx explicitly sets `X-Real-IP $remote_addr` and strips untrusted client headers. The rate limiter inspects only the validated `X-Real-IP`. |
| **Shared NAT / CGNAT Collisions** | Medium | The rate limit is set to 3 submissions per 10 minutes per IP. On HTTP 429, a `Retry-After: 600` header is returned with a clear Arabic/English localized message. Legitimate users are not permanently locked out. |
| **Free-Tier SMTP Quota Exhaustion** | Medium | Public contact endpoint is rate limited (3/10 min) and honeypot rejects bots silently without enqueueing email tasks. Unauthenticated users cannot trigger unbounded mail traffic. |
| **Redis Outage / Downtime** | Medium | Rate limiter implements fail-open semantics: if Redis is unreachable, a warning is logged, and valid requests are allowed through to PostgreSQL. `sitemap_view` falls back to querying the application port directly if cache retrieval fails. |
| **Staff Admin Path Reconnaissance** | High | Public `robots.txt` explicitly omits the secret `ADMIN_URL_PATH`. Edge Nginx restricts admin access to allowlisted staff egress IPs, and Django emits `X-Robots-Tag: noindex, nofollow` on all admin responses. |
| **Non-JS Crawler Metadata Indexing** | Low | Baseline site-wide title and description are baked into static `frontend/index.html`. Dynamic metadata is hoisted client-side for modern search crawlers. |
| **Cross-Server Release Date Drift** | Low | Static pages in `sitemap.xml` use a reliable build-time timestamp or the latest catalog modification date rather than requiring dynamic cross-server build metadata coordination. |

---

## Project Structure

### Documentation Allowlist
```text
specs/010-contact-legal-seo/
├── plan.md
├── spec.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── contact-api.json
│   └── public-routes.md
└── tasks.md
```

### Source Code Allowlist

#### Backend Files
- **Create**:
  - `backend/inquiries/__init__.py`
  - `backend/inquiries/apps.py`
  - `backend/inquiries/models.py` (Root export for migration autodiscovery)
  - `backend/inquiries/admin.py` (Registers on `staff_admin_site`)
  - `backend/inquiries/tasks.py` (Root export for Celery autodiscovery)
  - `backend/inquiries/domain/__init__.py`
  - `backend/inquiries/domain/entities.py` (`InquiryEntity`, `InquiryStatus`)
  - `backend/inquiries/domain/services.py` (Status transition validation)
  - `backend/inquiries/application/__init__.py`
  - `backend/inquiries/application/use_cases.py` (`CreateInquiryUseCase`)
  - `backend/inquiries/infrastructure/__init__.py`
  - `backend/inquiries/infrastructure/repositories.py` (`DjangoInquiryRepository`)
  - `backend/inquiries/infrastructure/serializers.py` (`InquirySerializer`, camelCase mapping)
  - `backend/inquiries/infrastructure/views.py` (`ContactInquiryView`, CSRF-protected)
  - `backend/inquiries/infrastructure/urls.py` (Mounts `POST /`)
  - `backend/inquiries/infrastructure/rate_limit.py` (Redis fail-open counter)
  - `backend/inquiries/infrastructure/tasks.py` (`dispatch_inquiry_notification`)
  - `backend/inquiries/migrations/0001_initial.py` (Inquiry table with composite indexes)
  - `backend/catalog/application/public_listings.py` (Public catalog listings facade)
  - `backend/catalog/infrastructure/sitemap_view.py` (`SitemapXmlView`)
  - `backend/tests/inquiries/test_validation.py`
  - `backend/tests/inquiries/test_rate_limit.py`
  - `backend/tests/inquiries/test_tasks.py`
  - `backend/tests/inquiries/test_admin.py`
- **Modify**:
  - `backend/config/settings.py` (Add `inquiries.apps.InquiriesConfig`, branch mailbox envs)
  - `backend/config/urls.py` (Mount `/api/v1/contact/` and `/api/v1/sitemap.xml`)
  - `backend/catalog/infrastructure/signals.py` (Hook sitemap cache purge to catalog changes)
  - `backend/catalog/infrastructure/cache.py` (Add `SITEMAP_CACHE_KEY`)

#### Frontend Files
- **Create**:
  - `frontend/src/pages/contact/ContactPage.tsx`
  - `frontend/src/pages/legal/RefundPage.tsx`
  - `frontend/src/pages/legal/PrivacyPage.tsx`
  - `frontend/src/pages/legal/TermsPage.tsx`
  - `frontend/public/robots.txt`
  - `frontend/tests/unit/contact/ContactPage.test.tsx`
  - `frontend/tests/unit/legal/LegalPages.test.tsx`
- **Modify**:
  - `frontend/package.json` (Add `react-hook-form`, `@hookform/resolvers`)
  - `frontend/src/routes/index.tsx` (Register `/contact`, `/refund-policy`, `/privacy-policy`, `/terms`)
  - `frontend/src/components/layout/Header.tsx` (Add Contact nav link)
  - `frontend/src/components/layout/Footer.tsx` (Add Contact and Legal links)
  - `frontend/src/pages/ProductDetailPage.tsx` (Client-side title & meta description updates)
  - `frontend/src/locales/en/translation.json` (Branch data, legal text, form labels)
  - `frontend/src/locales/ar/translation.json` (Arabic branch data, legal text, form labels)

#### Edge / Infrastructure Files
- **Modify**:
  - `docker/nginx/nginx.conf` (Add `/sitemap.xml` proxy location with `proxy_cache sitemap_zone`)

---

## Detailed Design Notes

### 1. Inquiries Bounded Context & Data Layer
- **Model**: `Inquiry` in `backend/inquiries/models.py`.
  - Fields: `id` (UUID), `name` (varchar 120), `email` (EmailField), `phone` (varchar 15), `branch_id` (varchar 20, choices: `new-cairo`, `maadi`), `service_interest` (varchar 100), `message` (TextField), `status` (varchar 20, default `new`), `created_at` (DateTimeField, auto_now_add), `updated_at` (DateTimeField, auto_now).
  - Composite Indexes: `models.Index(fields=['status', '-created_at'])` and `models.Index(fields=['branch_id', 'status', '-created_at'])`.
- **Validation**:
  - Phone: `re.compile(r"^(?:\+20|0)?1[0125]\d{8}$")`. Normalized to `01XXXXXXXXX` before persistence.
  - Message: Trimmed before length check (20–2000 characters).
  - Service Interest: Validated against published catalog category slugs via `backend/catalog/application/public_listings.py`.

### 2. Django Admin Enforcement (`StaffOTPAdminSite`)
- Registered on `backend.authentication.infrastructure.admin_site.staff_admin_site`.
- `has_delete_permission`: Returns `False` (deletion disabled).
- `has_add_permission`: Returns `False` (staff cannot create inquiries manually).
- `get_readonly_fields`: All fields except `status` are read-only. When `status == 'closed'`, `status` also becomes read-only.
- Status Transitions: `new → contacted → closed`. Transition validation enforced in `ModelForm.clean()`, presenting user-friendly admin errors.

### 3. Honeypot & Abuse Protection
- **Honeypot**: Field `companyWebsite` in request payload. If non-empty, view immediately returns HTTP 201 `{"status": "received"}` without database persistence or task enqueue.
- **Rate Limit**: 3 `POST` requests per 10 minutes per client IP.
  - Client IP extracted from `request.META.get('HTTP_X_REAL_IP') or request.META.get('REMOTE_ADDR')`.
  - Stored in Redis: key `unigerman:inquiries:ratelimit:<ip>`, atomic `INCR` + `EXPIRE 600`.
  - Exceeding limit returns HTTP 429 with `Retry-After: 600` and localized error detail.
  - Invalid submissions and honeypot hits count toward the rate limit.
  - Redis connection failure triggers fail-open behavior (logs warning to `unigerman.inquiries.rate_limit` and allows submission).

### 4. Celery Task & Error Logging
- Task `dispatch_inquiry_notification(inquiry_id)` enqueued inside `transaction.on_commit()`.
- Reads branch mailbox from environment (`INQUIRY_EMAIL_NEW_CAIRO`, `INQUIRY_EMAIL_MAADI`).
- Reuses existing transactional SMTP adapter over TLS.
- Decorated with `@shared_task(max_retries=3, retry_backoff=True)`.
- On final failure (`MaxRetriesExceededError`), logs an `ERROR` using `logging.getLogger("unigerman.inquiries.tasks")`. This is automatically captured by `common.logging.PostgreSQLLogHandler` into `ApplicationErrorLog`. `Inquiry.status` remains `new`.

### 5. Sitemap & Crawl Configuration
- Edge Nginx (`docker/nginx/nginx.conf`) declares:
  ```nginx
  location = /sitemap.xml {
      proxy_cache sitemap_zone;
      proxy_cache_lock on;
      proxy_cache_valid 200 1h;
      proxy_pass http://django_backend/api/v1/sitemap.xml;
  }
  ```
- Backend view `SitemapXmlView` checks Redis key `unigerman:catalog:sitemap:xml` via `CatalogCacheService`.
- On cache miss, it calls `backend/catalog/application/public_listings.py` to retrieve active products and categories. Builds XML including:
  - Static bilingual routes: `/:lang`, `/:lang/services`, `/:lang/partnerships`, `/:lang/contact`, `/:lang/refund-policy`, `/:lang/privacy-policy`, `/:lang/terms`.
  - Active products: `/:lang/products/<slug>` with `created_at` as `lastmod`.
  - Excludes `/categories/<slug>`.
- Cache invalidation hooked into `backend/catalog/infrastructure/signals.py` (`purge_catalog_cache_on_change`).
- `robots.txt` placed at `frontend/public/robots.txt`:
  ```text
  User-agent: *
  Allow: /
  Disallow: /api/
  Disallow: /en/account/
  Disallow: /ar/account/

  Sitemap: https://unigerman.com/sitemap.xml
  ```

### 6. Frontend Forms, Locales, & SEO
- `ContactPage.tsx` implemented with `react-hook-form` and `@hookform/resolvers/zod`.
- Uses `apiClient` which automatically includes CSRF token from `document.cookie` (pre-fetched by `AuthProvider` on app mount via `GET /api/v1/auth/csrf/`).
- Category dropdown queries `GET /api/v1/categories/` using TanStack Query.
- Approved branch copy (hours, street address, map URLs) and legal copy stored in `frontend/src/locales/{en,ar}/translation.json`.
- `ProductDetailPage.tsx` updates `document.title` and `<meta name="description">` client-side using product title and truncated summary.

---

## Implementation Phases & Checkpoints

```mermaid
flowchart TD
    P1["Phase 1: Catalog Port & Shared Infrastructure"] --> P2["Phase 2: Inquiries Backend, Admin, & Celery Task"]
    P2 --> P3["Phase 3: Edge Sitemap & Search Crawl Setup"]
    P3 --> P4["Phase 4: Frontend Pages, Form Validation, & Nav Links"]
    P4 --> P5["Phase 5: Release Verification & Playwright E2E"]
```

### Phase 1: Catalog Port & Shared Infrastructure
- [ ] Create `backend/catalog/application/public_listings.py` exposing category slugs and active product listings.
- [ ] Register `SITEMAP_CACHE_KEY` in `backend/catalog/infrastructure/cache.py` and hook invalidation to `signals.py`.
- [ ] Install `react-hook-form` and `@hookform/resolvers` in `frontend/package.json`.
- *Verification Gate*: Run `pytest backend/tests/catalog/` and verify catalog application port returns valid listings.

### Phase 2: Inquiries Backend, Admin, & Celery Task
- [ ] Create `backend/inquiries` package structure with clean-architecture domain, application, and infrastructure layers.
- [ ] Implement `Inquiry` model, migrations, and repository with composite indexes.
- [ ] Implement `ContactInquiryView` with rate limiting, honeypot check, and CSRF protection.
- [ ] Implement `dispatch_inquiry_notification` Celery task with retry backoff and error logging.
- [ ] Register `Inquiry` on `staff_admin_site` with transition guards and delete disabled.
- *Verification Gate*: Run `pytest backend/tests/inquiries/` verifying validation, honeypot fake-success, rate limiting, and admin transitions.

### Phase 3: Edge Sitemap & Search Crawl Setup
- [ ] Implement `SitemapXmlView` in `backend/catalog/infrastructure/sitemap_view.py` and mount at `/api/v1/sitemap.xml`.
- [ ] Configure `docker/nginx/nginx.conf` edge proxy location for `/sitemap.xml` with `proxy_cache`.
- [ ] Create `frontend/public/robots.txt` disallowing `/api/` and account routes while omitting staff admin path.
- *Verification Gate*: Request `/sitemap.xml` and `/robots.txt` via curl/tests and verify valid XML structure and headers.

### Phase 4: Frontend Pages, Form Validation, & Nav Links
- [ ] Add branch copy, legal text, and error strings to `frontend/src/locales/{en,ar}/translation.json`.
- [ ] Implement `ContactPage.tsx` with React Hook Form, Zod schema, and loading/error states.
- [ ] Implement legal pages (`RefundPage.tsx`, `PrivacyPage.tsx`, `TermsPage.tsx`).
- [ ] Register routes in `frontend/src/routes/index.tsx` and add links in `Header.tsx` and `Footer.tsx`.
- [ ] Add dynamic metadata updates to `ProductDetailPage.tsx`.
- *Verification Gate*: Run `npm run test:unit` and `npm run test:i18n` verifying all tests pass with zero Arabic locale lint errors.

### Phase 5: Release Verification & Playwright E2E
- [ ] Execute Playwright test suite covering:
  - Contact form submission with valid inputs -> branch email enqueued, visitor confirmation displayed.
  - Honeypot submission -> HTTP 201 returned without database persistence.
  - Rate-limit enforcement -> 4th request within 10 minutes returns HTTP 429.
  - Legal pages render correctly in both English and Arabic with RTL mirroring.
  - Mobile responsiveness (375px viewport) with ≥ 44px touch targets and zero horizontal overflow.
  - `/sitemap.xml` and `/robots.txt` HTTP status and headers.
- *Verification Gate*: All Playwright tests pass in CI.
