# Implementation Readiness Test Report

- **Target File**: `specs/010-contact-legal-seo/plan.md`
- **Scope**: Detailed Range (Lines 53–106)
- **Reviewers**: `egm-implementation-readiness` (Pragmatic Tech Lead), `egm-codebase-details` (Codebase Details Auditor), `egm-style` (Technical Copy Editor)
- **Standard**: Implementation Readiness Standard (`resources/document_standards/implementation-readiness-standard.md`)
- **Date**: 2026-11-28

---

## Part 1: Pragmatic Tech Lead Findings (`egm-implementation-readiness`)

### Finding 1.1: Missing Exact File Allowlist (Target Scope & File Boundary Violation)
- **Severity**: 🔴 Blocker
- **Affected Scope**: `plan.md` lines 70–88 (`### Source Code (repository root)`)
- **Finding & Guidance**: The plan fails the Target Scope & File Boundary requirement. It lists general directories (`domain/`, `application/`, `infrastructure/`, `backend/catalog/application/`) rather than exact repository-relative file paths. Existing backend files requiring modification (`settings.py`, `urls.py`, `common/logging.py`) are omitted. In the frontend, placeholders like `"legal pages"` are used instead of exact component paths (`frontend/src/pages/contact/ContactPage.tsx`, `frontend/src/pages/legal/RefundPage.tsx`, etc.), and `frontend nginx config` is not an exact path.
- **Guidance**: Replace the directory tree with a strict, complete create/modify/delete file allowlist.

### Finding 1.2: Contradictory Requirements on Sitemap Category URLs (Zero-Decision Rule Violation)
- **Severity**: 🔴 Blocker
- **Affected Scope**: `plan.md` (L35, L97), `spec.md` (FR-010), `data-model.md` (L58)
- **Finding & Guidance**: Line 35 states the sitemap includes "published category URLs" and `spec.md` FR-010 mandates category pages in both languages. Conversely, line 97 states: *"Category filters are not separate public pages. The map lists /en and /ar for the catalog index and does not add /categories/<slug>."* An implementer does not know whether to emit query-filtered URLs or only `/en` and `/ar`.
- **Guidance**: Reconcile line 35, FR-010, and line 97 with one authoritative URL emission rule.

### Finding 1.3: Missing Editorial Assets & Frontend Category Fetching Specification
- **Severity**: 🔴 Blocker
- **Affected Scope**: `plan.md` (L81–82, L90–99), `data-model.md` (L36–51), `spec.md` (FR-001, FR-007–009)
- **Finding & Guidance**:
  - `data-model.md` states "Approved consultation hours, address, phones, and map URL", yet neither `plan.md` nor sibling docs supply actual street addresses, phone numbers, Maadi hours, Google Maps URLs, or authoritative legal copy.
  - The plan does not specify which query/endpoint (`GET /api/v1/categories/`) populates the category dropdown in `ContactPage.tsx` or how slugs map to translated labels.
- **Guidance**: Document the category API endpoint / hook and provide or link approved copy assets.

### Finding 1.4: Underspecified Backend/Edge Routing & Sitemap Generation
- **Severity**: 🔴 Blocker
- **Affected Scope**: `plan.md` (L85, L97), `contracts/public-routes.md` (L12–14), `research.md` (L5–13)
- **Finding & Guidance**: Multiple unmade design choices:
  - Exact backend URL path that `urls.py` mounts and Nginx `proxy_pass` targets for `/sitemap.xml` is missing.
  - `robots.txt` exact disallow paths and mechanism (static file vs Nginx block) are unspecified.
  - Redis cache key name, TTL, and cache warming/invalidation triggers are missing.
- **Guidance**: Define the exact backend URL path, Redis cache key/TTL/signals, and origin env vars.

### Finding 1.5: API Contract & Validation Mismatches (Casing, Error Envelope, CSRF, Phone Format)
- **Severity**: 🟡 Major
- **Affected Scope**: `plan.md` (L92–94), `contracts/contact-api.json`, `data-model.md` (L7–18)
- **Finding & Guidance**:
  - `contracts/contact-api.json` specifies camelCase payload and a custom `{ "fields": ... }` 400 envelope, while DRF default is snake_case and `{ "details": ... }`.
  - CSRF cookie pre-fetch flow for unauthenticated visitors is omitted.
  - Reverse proxy IP extraction order (`X-Real-IP` vs `X-Forwarded-For`), rate-limit ordering relative to honeypot, and Egyptian phone regex (`+201...` vs `+2001...`) are unspecified or contradictory.
- **Guidance**: Specify camelCase serializer mapping, custom 400 formatter, CSRF bootstrap call, trusted `X-Real-IP` extraction, and unified phone regex.

### Finding 1.6: Underspecified Catalog Application Port, Env Vars, and Celery Retry Policy
- **Severity**: 🟡 Major
- **Affected Scope**: `plan.md` (L78, L95–96, L98), `data-model.md` (L24–30)
- **Finding & Guidance**: Interface function signatures for `backend/catalog/application/` are missing, env var names for branch mailboxes are not listed in `plan.md`, and Celery retry backoff parameters are omitted.
- **Guidance**: Document exact port interface signatures, mailbox env vars, and task retry settings.

### Finding 1.7: Underspecified Client-Side Product Metadata Updates
- **Severity**: 🟡 Major
- **Affected Scope**: `plan.md` (L99)
- **Finding & Guidance**: Line 99 notes client-rendered metadata but omits which catalog fields populate `<title>` and `<meta name="description">`, truncation rules, and the update mechanism.
- **Guidance**: Specify title/description templates and React 19 head-update mechanism.

### Finding 1.8: Missing Phasing & Checkpoints and Concrete Test Plan
- **Severity**: 🟡 Major
- **Affected Scope**: `plan.md` (L25, L102–106)
- **Finding & Guidance**: `plan.md` lacks implementation phases with buildable/testable checkpoints, and lacks a test plan enumerating unit, integration, and E2E test cases.
- **Guidance**: Partition work into incremental engineering phases with verification gates and add a concrete test plan.

---

## Part 2: Codebase Details Auditor Findings (`egm-codebase-details`)

### Finding 2.1: Contradicts Code — `backend/catalog/application/` Port Does Not Exist
- **Severity**: 🔴 Blocker
- **Affected Scope**: `plan.md` (L78); `backend/catalog/application/__init__.py`, `use_cases.py` (L10–47)
- **Finding & Guidance**: Line 78 cites `backend/catalog/application/` as an `# existing port used to list published category and product slugs`. In the codebase, `__init__.py` is empty, no `ports.py` or `public_listings.py` exists, and existing use cases only return full dataclasses. Describing this port as current state contradicts the code.
- **Guidance**: Acknowledge that the public listings port must be created in `catalog/application/` with an explicit interface.

### Finding 2.2: Contradicts Code — Edge Reverse Proxy Topology & Sitemap Proxying
- **Severity**: 🔴 Blocker
- **Affected Scope**: `plan.md` (L85, L97); `docker-compose.yml` (L2–60); `docker/nginx/nginx.conf` (L46–54, 104–156); `frontend/nginx.conf` (L1–44)
- **Finding & Guidance**: Line 85 assigns `/sitemap.xml` proxying to `frontend nginx config`. In reality, `unigerman_nginx` (`docker/nginx/nginx.conf`) is the edge reverse proxy; `frontend/nginx.conf` has no upstream to Django. Proxying `/sitemap.xml` through `frontend/nginx.conf` contradicts deployment topology.
- **Guidance**: Route `/sitemap.xml` through `docker/nginx/nginx.conf` to `django_backend`, and serve `robots.txt` from `frontend/public/robots.txt`.

### Finding 2.3: Silent Failure Traps in Custom `StaffOTPAdminSite` & Celery Auto-Discovery
- **Severity**: 🔴 Blocker
- **Affected Scope**: `plan.md` (L73–76, L88, L95–98); `backend/config/urls.py` (L17); `backend/config/celery.py` (L18); `backend/config/settings.py` (L220–256)
- **Finding & Guidance**:
  - The project uses `staff_admin_site` mounted at `settings.ADMIN_URL_PATH`, not default `django.contrib.admin.site`. Registering `Inquiry` on the default site will omit it from `/secure-admin-portal/`.
  - Celery uses `app.autodiscover_tasks()`, which scans `<app>/tasks.py`. Placing tasks only in `inquiries/infrastructure/tasks.py` without root `inquiries/tasks.py` will prevent discovery.
  - `PostgreSQLLogHandler` only captures `"django"`, `"django.request"`, and `"unigerman"` loggers. Using `logging.getLogger(__name__)` (`inquiries.*`) bypasses PostgreSQL error logging completely.
- **Guidance**: Explicitly document registration on `staff_admin_site`, create root `inquiries/tasks.py`, and name logger `unigerman.inquiries.*`.

### Finding 2.4: Missing Directory Structure Allowlist Details
- **Severity**: 🟡 Major
- **Affected Scope**: `plan.md` lines 70–86
- **Finding & Guidance**: Directory stubs do not indicate `Create` vs `Modify` and omit critical root files (`settings.py`, `urls.py`, `inquiries/apps.py`, `inquiries/models.py`).

### Finding 2.5: CSRF Pre-fetch, Rate-Limiting, Phone Regex, & Uninstalled Dependency
- **Severity**: 🟡 Major
- **Affected Scope**: `plan.md` (L81, L92–95); codebase rate limiters, serializers, and `frontend/package.json`
- **Finding & Guidance**:
  - `CsrfCookieView` must be called on mount to set `csrftoken`.
  - Phone regex in `contact-api.json` rejects standard E.164 Egyptian numbers; reuse `EGYPTIAN_PHONE_REGEX` from `orders/serializers.py`.
  - `react-hook-form` is not in `frontend/package.json`.

### Finding 2.6: Undocumented Test Runner Traps
- **Severity**: 🟡 Major
- **Affected Scope**: `backend/pyproject.toml` (L52); `frontend/vitest.config.ts` (L17–21); `frontend/tests/unit/i18n-audit.test.ts` (L37–63)
- **Finding & Guidance**:
  - `pyproject.toml` sets `testpaths = ["tests"]`; tests under `backend/inquiries/tests/` will be skipped by default `pytest`.
  - `vitest.config.ts` only looks in `tests/`, skipping tests placed in `frontend/src/pages/`.
  - `i18n-audit.test.ts` fails if any Latin `[a-zA-Z]` characters appear in `locales/ar/translation.json` (such as `https://` URLs or English brand names).
- **Guidance**: Document test directory conventions in `plan.md` to prevent test-suite breakages.

### Finding 2.7: Missing Navigation Entrypoints and Head Tag Logic
- **Severity**: 🟡 Major
- **Affected Scope**: `frontend/src/components/layout/Footer.tsx`, `Header.tsx`, `ProductDetailPage.tsx`
- **Finding & Guidance**: Neither `Footer.tsx` nor `Header.tsx` is listed in the source tree to add navigation links to contact and legal pages.

---

## Part 3: Technical Copy Editor Findings (`egm-style`)

### Finding 3.1: Generator Command Leaks and Stale Phase Status (`CALIBRATE` / `DROP`)
- **Severity**: 🟡 Major
- **Affected Scope**: `plan.md` (L67, L102–106)
- **Style Rationale**: Comments like `# /speckit-tasks, not this command` and `Phase 2 tasks are not part of this command` leak authoring workflow commands into an engineering plan. Drop generator chatter.

### Finding 3.2: Uncalibrated Claim on "Existing" Catalog Port (`CALIBRATE`)
- **Severity**: 🟡 Major
- **Affected Scope**: `plan.md` (L78)
- **Style Rationale**: Calling `catalog/application/` an "existing port" misrepresents the codebase. Calibrate to "port to be added in `catalog/application/`".

### Finding 3.3: Imprecise Celery Execution Phrasing (`CALIBRATE`)
- **Severity**: 🟡 Major
- **Affected Scope**: `plan.md` (L95)
- **Style Rationale**: Line 95 says `dispatch_inquiry_notification` runs on `transaction.on_commit`. Calibrate to: "is enqueued on `transaction.on_commit`".

### Finding 3.4: Redundant and Fragmented Mail Failure Rules
- **Severity**: 🟡 Major
- **Affected Scope**: `plan.md` (L95, L98)
- **Style Rationale**: Lines 95 and 98 redundantly repeat that failure leaves `status=new`. Consolidate into a single bullet.

### Finding 3.5: Imprecise Directory Paths in Source Tree
- **Severity**: 🟡 Major
- **Affected Scope**: `plan.md` (L81, L85)
- **Style Rationale**: Use exact filesystem paths instead of prose descriptions (`frontend/nginx.conf` instead of `frontend nginx config`).

### Finding 3.6: Rate-Limiting & Honeypot Phrasing Precision
- **Severity**: 🟢 Nit
- **Affected Scope**: `plan.md` (L92–94)
- **Style Rationale**: Clarify that honeypot submissions enqueue no notification, and use `POST requests` instead of `posts`.
