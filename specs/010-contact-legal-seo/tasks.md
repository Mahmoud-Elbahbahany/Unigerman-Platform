---
description: "Task list for contact, legal pages, and search discovery"
---

# Tasks: Contact, Legal Compliance, and Search Discovery

**Input**: Design documents from `/specs/010-contact-legal-seo/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Included. Spec FR-013 and the project TDD rule require failing tests before implementation.

**Organization**: Tasks are grouped by user story so each story can be implemented and tested on its own.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story label (US1, US2, US3)
- Setup and foundational tasks have no story label

## Path Conventions

- Backend module: `backend/inquiries/`
- Catalog port: `backend/catalog/application/`
- SPA: `frontend/src/`
- Public edge: `frontend/nginx.conf`

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Register the inquiries module on the existing monolith

- [X] T001 Create the `backend/inquiries` package with `domain/`, `application/`, `infrastructure/`, `tests/`, and `apps.py`
- [X] T002 Register the inquiries app, read `INQUIRY_EMAIL_NEW_CAIRO` and `INQUIRY_EMAIL_MAADI` from the environment, and include inquiry URLs in `backend/config/settings.py` and `backend/config/urls.py`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Shared reads the contact form and the site map both need

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T003 [P] Add a catalog application port that lists published category slugs and active product slugs with `created_at` in `backend/catalog/application/public_listings.py` without exposing catalog models
- [X] T004 [P] Add a Redis counter of 3 requests per 10 minutes per client address in `backend/inquiries/infrastructure/rate_limit.py`

**Checkpoint**: Foundation ready — user story implementation can now begin

---

## Phase 3: User Story 1 - Parent requests a Maadi consultation (Priority: P1) 🎯 MVP

**Goal**: Visitors see both branches and submit a validated inquiry that is stored and then mailed to that branch

**Independent Test**: On `/ar/contact` and `/en/contact`, submit a valid Maadi inquiry and a valid New Cairo inquiry. Each row is `new`, confirmation appears within one second, and only that branch is notified. Honeypot and the fourth request in ten minutes do not create rows.

### Tests for User Story 1

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [X] T005 [P] [US1] Add failing pytest coverage for `contracts/contact-api.json` (201 in under one second with mail deferred, honeypot 201 with no row, 400, 429, enqueue only after commit) in `backend/inquiries/tests/test_contact_api.py`
- [X] T006 [P] [US1] Add a failing Vitest schema test for name, email, phone, branch, service interest, and message in `frontend/src/pages/contact/contactSchema.test.ts`

### Implementation for User Story 1

- [X] T007 [P] [US1] Add the inquiry domain type in `backend/inquiries/domain/inquiry.py` for `Inquiry.branch_id`, `Inquiry.name`, `Inquiry.email`, `Inquiry.phone`, `Inquiry.service_interest`, `Inquiry.message`, and `Inquiry.status` as defined in `data-model.md`
- [X] T008 [P] [US1] Add New Cairo (Capital Mall, Saturday–Thursday 10:00–19:00) and Maadi (El Laselky) copy plus map links in `frontend/src/locales/en/translation.json`
- [X] T009 [P] [US1] Add the Arabic branch copy for the same two profiles in `frontend/src/locales/ar/translation.json`
- [X] T010 [US1] Add the Django model and migration in `backend/inquiries/infrastructure/models.py` for `Inquiry.id`, `Inquiry.branch_id`, `Inquiry.name`, `Inquiry.email`, `Inquiry.phone`, `Inquiry.service_interest`, `Inquiry.message`, `Inquiry.status`, and `Inquiry.created_at` as defined in `data-model.md`
- [X] T011 [US1] Implement submit-inquiry in `backend/inquiries/application/submit_inquiry.py` (normalize `+20` phones to the stored `Inquiry.phone` form, check `Inquiry.service_interest` through the catalog port, reject illegal `Inquiry.status` values)
- [X] T012 [US1] Implement `POST /api/v1/contact/` in `backend/inquiries/infrastructure/api.py` per `contracts/contact-api.json`, including CSRF, field errors, the honeypot `companyWebsite` (not a stored field; see `data-model.md`), and the rate limiter
- [X] T013 [US1] Enqueue `dispatch_inquiry_notification` on commit in `backend/inquiries/infrastructure/tasks.py`, retry up to three times, leave `Inquiry.status` at `new` when mail fails, and after the last failure write an `ApplicationErrorLog` row via `backend/common/logging.py` with inquiry id and branch only
- [X] T014 [US1] Register Django Admin for inquiries in `backend/inquiries/infrastructure/admin.py` so `Inquiry.status` follows only `new → contacted → closed` from `data-model.md`, with delete disabled
- [X] T015 [US1] Build the contact page (loading, error, success, 44px targets, 375px width, no embedded map) in `frontend/src/pages/contact/ContactPage.tsx` and register `contact` under `/:lang` in `frontend/src/routes/index.tsx`

**Checkpoint**: User Story 1 works without the legal pages or the site map

---

## Phase 4: User Story 2 - Applicant reads consumer protections (Priority: P1)

**Goal**: Refund, privacy, and terms are published in English and Arabic with the required legal statements

**Independent Test**: Open the six legal routes and confirm the 14-day Law 181/2018 window, four non-refundable milestones, cross-border sharing, Egyptian law and Cairo courts, and the visa-date disclaimer. Arabic is right-to-left.

### Tests for User Story 2

- [X] T016 [P] [US2] Add a failing Vitest assertion that both dictionaries contain the required legal statements in `frontend/src/pages/legal/legalCopy.test.ts`

### Implementation for User Story 2

- [X] T017 [P] [US2] Write English refund, privacy, and terms strings in `frontend/src/locales/en/translation.json`
- [X] T018 [P] [US2] Write Arabic refund, privacy, and terms strings in `frontend/src/locales/ar/translation.json`
- [X] T019 [US2] Add the three legal pages in `frontend/src/pages/legal/` and routes `refund-policy`, `privacy-policy`, and `terms` under `/:lang` in `frontend/src/routes/index.tsx` per `contracts/public-routes.md`

**Checkpoint**: User Stories 1 and 2 both work on their own

---

## Phase 5: User Story 3 - Search engines discover the catalog (Priority: P2)

**Goal**: The public origin serves crawl rules and a prepared site map covering the catalog in both languages

**Independent Test**: `GET /robots.txt` and `GET /sitemap.xml` return 200. The map lists 100 product slugs in `/en/` and `/ar/` with `lastmod`, catalog index (`/en`, `/ar`), partnerships, contact, and the six legal URLs. Disallowed paths are `/api/` and profile/account routes. The secret staff admin prefix is explicitly excluded from `robots.txt`.

### Tests for User Story 3

- [X] T020 [P] [US3] Add a failing pytest for site-map coverage and `lastmod` in `backend/inquiries/tests/test_sitemap.py` using the rules in `data-model.md`

### Implementation for User Story 3

- [X] T021 [US3] Build the XML document in `backend/inquiries/application/build_sitemap.py` and cache it in `backend/inquiries/infrastructure/sitemap_cache.py`. Include `/en/products/<slug>` and `/ar/products/<slug>` for each active product, `/en` and `/ar` for the catalog index, and the static partnership, contact, and legal paths from `data-model.md`. Do not emit `/categories/<slug>`
- [X] T022 [US3] Serve the prepared document at the backend sitemap route wired from `backend/config/urls.py` through `backend/inquiries/infrastructure/sitemap_view.py`
- [X] T023 [US3] Serve `robots.txt` and proxy `/sitemap.xml` to the backend in `frontend/nginx.conf` per `contracts/public-routes.md`
- [X] T024 [US3] Set the document title and meta description from the active-language catalog fields in `frontend/src/pages/ProductDetailPage.tsx`

**Checkpoint**: All three stories work independently

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Release checks that cross stories

- [X] T025 [P] Add the Playwright release pass for contact, the three legal pages, `/sitemap.xml`, and `/robots.txt` in `frontend/tests/e2e/contact-legal-seo.spec.ts`
- [X] T026 Walk through `specs/010-contact-legal-seo/quickstart.md` and fix gaps found in the files from T012, T015, T019, and T023

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies
- **Foundational (Phase 2)**: Depends on Setup — blocks all stories
- **User Stories (Phases 3–5)**: Depend on Foundational. US2 does not depend on US1 behavior. US3 should run after US2 if the site map must list the legal routes; the builder can list those static paths before the pages exist
- **Polish**: Depends on the stories being present

### User Story Dependencies

- **User Story 1 (P1)**: After Foundational. No dependency on US2 or US3
- **User Story 2 (P1)**: After Foundational. Edits the same locale files as US1, so do not edit those files in parallel with T008/T009
- **User Story 3 (P2)**: After Foundational. Uses the catalog port from T003. Legal URLs are static strings and do not require US2 code

### Within Each User Story

- Tests are written and fail before implementation
- Domain and copy before persistence and HTTP
- Persistence before the use case, the use case before the endpoint, the endpoint before mail and admin
- Story checkpoint before the next story

### Parallel Opportunities

- T003 and T004
- T005 and T006
- T007, T008, and T009 after tests exist
- T016, T017, and T018
- T020 can be written while US2 implementation proceeds, in a different file
- T025 can be drafted alongside later story work but passes only when the pages exist

---

## Parallel Example: User Story 1

```bash
# Tests together:
Task: "T005 backend/inquiries/tests/test_contact_api.py"
Task: "T006 frontend/src/pages/contact/contactSchema.test.ts"

# Then, different files:
Task: "T007 backend/inquiries/domain/inquiry.py"
Task: "T008 frontend/src/locales/en/translation.json"
Task: "T009 frontend/src/locales/ar/translation.json"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1 and Phase 2
2. Complete Phase 3
3. Stop and run the User Story 1 independent test
4. Demo branch contact and inquiry routing before legal pages or SEO

### Incremental Delivery

1. Setup + Foundational
2. User Story 1 → contact MVP
3. User Story 2 → legal compliance (also P1)
4. User Story 3 → site map and crawl rules
5. Polish → Playwright and quickstart

### Parallel Team Strategy

1. Finish Setup and Foundational together
2. Then: one person on User Story 1 (backend plus contact page), one on User Story 2 (legal copy) after T008/T009 land, one on the site-map tests and builder
3. Do not assign two people to `frontend/src/locales/en/translation.json` or `frontend/src/locales/ar/translation.json` at the same time

---

## Notes

- `[P]` tasks use different files and do not depend on unfinished work
- Constrained inquiry fields are cited against `data-model.md` in T007, T010, T011, and T014
- Commit after each task or logical group
- Avoid editing `frontend/src/routes/index.tsx` from US1 and US2 at the same time
- Remediation 2026-11-28: T005 times the 201; T013 writes `ApplicationErrorLog` after the last mail failure; T015 and T019 use `frontend/src/routes/index.tsx`; T021 lists `/en` and `/ar` instead of category slugs; T024 names `ProductDetailPage.tsx`

## Phase 7: Convergence

- [X] T027 Use `react-hook-form` on `frontend/src/pages/contact/ContactPage.tsx` per plan: form library (partial)
- [X] T028 Split legal routes into `RefundPage.tsx`, `PrivacyPage.tsx`, and `TermsPage.tsx` per plan: legal pages (partial)
- [X] T029 Serve `frontend/public/robots.txt` without the staff prefix and cache `/sitemap.xml` in `docker/nginx/nginx.conf` per FR-011 (contradicts)
- [X] T030 Serve the site map from `backend/catalog/infrastructure/sitemap_view.py` via `CatalogCacheService` per plan: sitemap ownership (partial)
- [X] T031 Add `Inquiry.updated_at` and the two composite indexes per data-model.md (missing)
- [X] T032 Lock inquiry admin add and non-status edits in `backend/inquiries/infrastructure/admin.py` per FR-003 (partial)
- [X] T033 Accept `+201…` Egyptian mobiles and return `Retry-After: 600` with Redis fail-open per FR-002 and FR-006 (contradicts)
- [X] T034 Call the product-page title effect before any early return in `frontend/src/pages/ProductDetailPage.tsx` per plan: metadata (contradicts)
- [X] T035 Remove Latin leakage from Arabic contact and legal strings so `npm run test:i18n` passes per plan: i18n gate (partial)

## Phase 8: Convergence

- [X] T036 Add site-map coverage in `backend/inquiries/tests/test_sitemap.py` per tasks T020 (missing)
- [X] T037 Assert `/sitemap.xml` and `/robots.txt` in `frontend/tests/e2e/contact-legal-seo.spec.ts` per tasks T025 (partial)
