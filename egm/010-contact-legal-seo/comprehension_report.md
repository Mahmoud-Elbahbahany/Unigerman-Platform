# Comprehension Test Report

- **Target File**: `specs/010-contact-legal-seo/plan.md`
- **Scope**: Full file (Lines 1–106)
- **Reviewer**: `egm-comprehension` (Naive Reader)
- **Date**: 2026-11-28

---

## Paraphrase

### What this proposes
This plan proposes adding bilingual (English and Arabic) contact and three legal pages (refund, privacy, and terms) to the React SPA, alongside a new `inquiries` bounded-context module (`domain`, `application`, `infrastructure`) in the existing Django monolith. Valid contact inquiries submitted with a CSRF token are checked against a honeypot field (`companyWebsite`) and a Redis rate limit (3 posts per 10 minutes per client address), normalized, persisted in PostgreSQL, and emailed asynchronously after commit via Celery to the target branch's mailbox using the existing SMTP path. Staff will update inquiry statuses (`new → contacted → closed`) only in Django Admin with deletion disabled. Finally, the plan exposes a static `robots.txt` from frontend Nginx and a Redis-cached `sitemap.xml` built from the catalog application interface and proxied from the public origin, while keeping product titles and meta descriptions client-rendered.

### How the existing system works, per this document
Per this document, the existing system uses a two-server layout: a frontend Nginx server serving a React 19 TypeScript SPA (using React Router, `react-i18next` locale JSON dictionaries, TanStack Query, and Tailwind CSS) and a backend running six Compose services built on a modular Django 6.1.3 / DRF monolith with PostgreSQL, Redis, Celery, and a free-tier transactional SMTP adapter over TLS. The codebase already includes `backend/orders/` following a clean-architecture split, a `backend/catalog/application/` port for listing published category and product slugs, and an existing `ProductDetailPage.tsx` in the SPA. It also already has an allowlisted staff path for Django Admin and a PostgreSQL application-error log.

---

## Findings

### Finding 1: Direct Contradiction on Category URLs in `sitemap.xml`
- **Severity**: 🟡 Major
- **Affected Scope**: `Technical Context` (Scale/Scope, L35) vs. `Design notes` (L97)
- **Discrepancy Description & Rationale**: Line 35 states that the site map includes `100 services × 2 languages in the site map, plus published category URLs, partnerships, contact, and legal URLs.` However, line 97 explicitly states: `Category filters are not separate public pages. The map lists /en and /ar for the catalog index and does not add /categories/<slug>.` These two statements directly contradict each other on whether published category URLs belong in `sitemap.xml`.

### Finding 2: Missing Backend Module Ownership, Endpoint, & Invalidation for `sitemap.xml`
- **Severity**: 🟡 Major
- **Affected Scope**: `Summary` (L15), `Technical Context` (L23, L27, L31), `Project Structure -> Source Code` (L70–86)
- **Discrepancy Description & Rationale**: The plan states that `sitemap.xml` is built from `backend/catalog/application/`, cached in a Redis key, and proxied by frontend Nginx, yet `Source Code` (L72–86) does not show where the `sitemap.xml` generator, HTTP endpoint, or Redis caching logic lives in `backend/` (it only lists `backend/inquiries/` and the existing `backend/catalog/application/` port). The plan also omits what backend path Nginx proxies `/sitemap.xml` to and when/how the Redis cache key is populated, expired, or invalidated when catalog data changes.

### Finding 3: Undefined Systems Referenced Without Paths, Definitions, or Links
- **Severity**: 🟡 Major
- **Affected Scope**: `Summary` (L13), `Technical Context` (L21, L27), `Constitution Check` (L45–46), `Project Structure` (L88), `Design notes` (L98)
- **Discrepancy Description & Rationale**: Several existing project-specific systems and patterns are referenced without paths, definitions, or links to documentation:
  - `the existing transactional SMTP path` / `the existing SMTP adapter` (L13, L21) and its `free tier` limit (L46).
  - `the existing PostgreSQL application-error log` (L98), with no module path, model/table name, or usage contract.
  - `the current six` Backend Compose services (L27) and `the allowlisted staff path` (L45).
  - `backend/orders/` (L88), cited as the structural reference for `backend/inquiries/` without a link or architecture doc reference.
  A fresh reader has no way to locate or integrate with these existing components from this document.

### Finding 4: Ambiguous Modification Scope for `ProductDetailPage.tsx`
- **Severity**: 🟡 Major
- **Affected Scope**: `Project Structure -> Source Code` (L81), `Design notes` (L99)
- **Discrepancy Description & Rationale**: Line 81 lists `existing ProductDetailPage.tsx` as part of the source layout alongside new pages (`ContactPage.tsx`, legal pages), and line 99 notes `Product title and meta description stay client-rendered from catalog fields. No server-side HTML renderer.` It is unclear whether `ProductDetailPage.tsx` requires modifications in this feature (e.g., to add or fix title/meta tags) or is only mentioned to clarify that SSR is out of scope, and no mechanism for client-side metadata updates is described.

### Finding 5: Undefined CSRF Acquisition for Public Visitors and Undefined `partnerships` Route
- **Severity**: 🟡 Major
- **Affected Scope**: `Summary` (L11), `Technical Context` (L35), `Constitution Check` (L45)
- **Discrepancy Description & Rationale**:
  - Line 11 specifies submitting the inquiry form `with the CSRF token` and line 45 notes `Contact is public and CSRF-protected`, but the plan does not explain or link how an unauthenticated visitor in the React SPA obtains a valid CSRF token from Django prior to `POST /api/v1/contact/`.
  - Line 35 lists `partnerships` as one of the URLs included in the site map, but `partnerships` is never mentioned anywhere else in `plan.md`, leaving a fresh reader uncertain whether it is an existing route or an unstated deliverable.

### Finding 6: Misleading Mail Failure Transition & Log Qualifier Inconsistency
- **Severity**: 🟢 Nit
- **Affected Scope**: `Summary` (L13), `Constitution Check` (L47), `Design notes` (L95, L98)
- **Discrepancy Description & Rationale**:
  - Lines 95 and 98 state that mail failure leaves `Inquiry.status` as `new`. Because line 13 specifies that staff change status only in Django Admin (`new → contacted → closed`), mail *success* also leaves `status=new`. Singling out failure as leaving `status=new` could mislead a reader into assuming success transitions the status.
  - Line 47 states logs must not include the message body `beyond what staff already see in Admin`, whereas line 98 states the log records `the inquiry id and branch only, not the message body or mailbox secrets`. The qualifier in line 47 is ambiguous and weakens the clearer rule in line 98.

### Finding 7: Inconsistent Terminology and Context Assumptions
- **Severity**: 🟢 Nit
- **Affected Scope**: `Summary` (L11), `Technical Context` (L23, L33, L35), `Project Structure` (L67, L82), `Design notes` (L94–95), `Phase status` (L106)
- **Discrepancy Description & Rationale**:
  - Translation files are referred to inconsistently as `the existing dictionaries` (L11), `` `frontend` locale JSON `` (L23), and `frontend/src/locales/{en,ar}/` (L82).
  - `Two branches` (L35) and branch mailbox environment variables (L23, L95) are mentioned without naming the branch identifiers or environment variable names (or linking to `quickstart.md` / `data-model.md` for them).
  - Phone normalization (`+20` to `01XXXXXXXXX`, L33 and L94) does not mention formatting characters (spaces/hyphens/`0020`) or whether non-`+20` numbers are rejected, and does not link to `contracts/contact-api.json` where line 92 does.
  - Lines 67 and 106 refer to `this command` without explaining the `/speckit-*` workflow context to a reader unfamiliar with the tooling.
