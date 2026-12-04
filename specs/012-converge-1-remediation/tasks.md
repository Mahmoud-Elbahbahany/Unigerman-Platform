---

description: "Actionable, dependency-ordered task list for Converge 1 Stability, Security & UX Remediation"
---

# Tasks: Converge 1 Stability, Security & UX Remediation

**Input**: Design documents from `/specs/012-converge-1-remediation/`
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/remediation-api.md`, `quickstart.md`

**Organization**: Tasks are grouped by user story (`US1`–`US4`) to enable independent implementation and testing of each remediation slice.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (`US1`, `US2`, `US3`, `US4`)
- Exact repository-relative file paths are included in every task description.

---

## Phase 1: Setup (Baseline Verification)

**Purpose**: Verify baseline test suites and environment before applying remediation edits

- [X] T001 Run backend baseline checks (`ruff check .` and `pytest`) in `backend/`
- [X] T002 [P] Run frontend baseline checks (`npm run lint`, `npx tsc --noEmit`, `npm run test`) in `frontend/`

---

## Phase 2: Foundational (Shared i18n Keys & Accessibility Primitives)

**Purpose**: Establish shared EN/AR translation keys and accessible loading primitives used across multiple user stories

**⚠️ CRITICAL**: Complete before starting frontend user stories (`US2`, `US3`, `US4`)

- [X] T003 [P] Add missing EN/AR validation, offline error, General Inquiry fallback, Arabic title/badge/footer, and accessible label keys in `frontend/src/locales/en/translation.json` and `frontend/src/locales/ar/translation.json`, plus register a lightweight global Zod v4 fallback error map in `frontend/src/components/` (or shared validation helper)
- [X] T004 [P] Add accessible `role="status"` and localized `aria-label` to `<Suspense>` loading spinner fallback in `frontend/src/routes/index.tsx` (or shared loading component under `frontend/src/components/`)

**Checkpoint**: Shared EN/AR localization keys and accessible loading fallback are ready.

---

## Phase 3: User Story 1 - Verified Document Vault Access & Storage Quotas (Priority: P1) 🎯 MVP

**Goal**: Block unverified students from uploading documents (`403 Forbidden`) and enforce per-student Document Vault quotas (5 MB/file, 20 files, 50 MB total).

**Independent Test**: Attempt upload as an unverified student (`403 Forbidden`); verify email and test uploads at and above 5 MB, 20 files, and 50 MB total (`400 Bad Request` when exceeded), plus quota recovery after deleting a document.

### Implementation for User Story 1

- [X] T005 [US1] Enforce `is_email_verified` gate (`data-model.md` `Student Account.is_email_verified`), per-student row locking (`select_for_update()` via `lock_student_for_upload(student_id)` inside `transaction.atomic()` in `backend/authentication/infrastructure/repositories.py`), and per-student file count/storage/file-size quotas (`data-model.md` `Student Document.file_size`, `Student Document.file_bytes`, `Student Document.mime_type`) in `backend/authentication/application/document_use_cases.py`
- [X] T006 [US1] Map unverified-email domain error to `403 Forbidden` and quota/size errors to `400 Bad Request` per `contracts/remediation-api.md` in `backend/authentication/infrastructure/views.py` (`DocumentListCreateView`)
- [X] T007 [P] [US1] Add unit and API tests covering unverified `403`, 5 MB boundary, 20-file limit, 50 MB total cap, concurrent overlapping upload serialization, and quota recovery on delete in `backend/tests/`

**Checkpoint**: User Story 1 (P0 security remediation) is independently complete and verifiable.

---

## Phase 4: User Story 2 - Localized, Accessible Forms & Authentication UX (Priority: P1)

**Goal**: Eliminate raw Zod v4/regex errors, add `"General Inquiry"` fallback on `/contact`, add field-level empty-submit validation + `full_name` + `confirm_password` + 12-char password hint on `/register`, and achieve WCAG 2.1 AA form/heading compliance.

**Independent Test**: Submit empty and invalid inputs on `/contact`, `/login`, `/register`, and `/partnerships` in `/en` and `/ar`; simulate `/api/v1/categories/` failure on `/contact`; verify localized messages, persisted `full_name`, WCAG form associations, and `<h1>` on empty `/checkout`.

### Implementation for User Story 2

- [X] T008 [P] [US2] Add `full_name` (`CharField(max_length=150, blank=True, default="")`) to `backend/authentication/infrastructure/models.py` with a Django migration in `backend/authentication/migrations/`, and require/persist trimmed `2–150` char `full_name` (`data-model.md` `Student Account.full_name`, `Student Account.password`) in `backend/authentication/application/use_cases.py` and `backend/authentication/infrastructure/serializers.py`
- [X] T009 [P] [US2] Normalize `null`, `""`, or `"general-inquiry"` to `"general-inquiry"` (`data-model.md` `Contact Inquiry.service_interest`) without requiring a catalog category ID in `backend/inquiries/application/submit_inquiry.py` and `backend/inquiries/infrastructure/api.py`
- [X] T010 [P] [US2] Replace raw Zod v4/regex errors (`data-model.md` `Contact Inquiry.phone`) with localized EN/AR keys, add `"General Inquiry"` fallback (`data-model.md` `Contact Inquiry.service_interest`) when `/api/v1/categories/` fails, render `?sector=<slug>` as display-only context (excluded from API payload), and add explicit `id`/`htmlFor`, `name`, `aria-invalid`, and `aria-describedby` in `frontend/src/pages/contact/ContactPage.tsx`
- [X] T011 [P] [US2] Replace generic invalid-credentials error on empty submit with localized field-level Zod validation and WCAG `id`/`htmlFor`/`name`/`aria-invalid`/`aria-describedby` attributes in `frontend/src/pages/auth/LoginPage.tsx`
- [X] T012 [P] [US2] Add required `full_name`, `confirm_password`, visible 12-character password guidance (`data-model.md` `Student Account.full_name`, `Student Account.password`), localized field-level errors, and WCAG attributes in `frontend/src/pages/auth/RegisterPage.tsx`
- [X] T013 [P] [US2] Replace raw Zod validation strings with localized EN/AR keys and add WCAG `id`/`htmlFor`/`name`/`aria-invalid`/`aria-describedby` attributes in `frontend/src/pages/PartnershipsPage.tsx`
- [X] T014 [P] [US2] Add a primary `<h1>` heading to the empty cart/checkout state in `frontend/src/pages/CheckoutPage.tsx`
- [X] T015 [P] [US2] Add backend tests for `full_name` registration and Contact `"General Inquiry"` fallback in `backend/tests/` and frontend form validation/a11y tests in `frontend/src/`

**Checkpoint**: User Story 2 is independently complete and verifiable across EN and AR.

---

## Phase 5: User Story 3 - Reliable Routing, Resilient Error States & Bilingual Visual Polish (Priority: P2)

**Goal**: Redirect `/:lang/catalog` → `/:lang/courses`, fix `/not-found` catalog link, fix desktop/mobile hero overlaps, eliminate `/ar` English leakage with `dir="ltr"` German/IPA isolation, and replace raw HTTP 500 copy on `/courses`.

**Independent Test**: Navigate to `/en/catalog`, `/ar/catalog`, and a 404 route; inspect `/en` and `/ar` at `1280×800` and `375×812` across Home and offline `/courses`; verify zero overlap, zero horizontal scroll, and complete Arabic localization.

### Implementation for User Story 3

- [X] T016 [P] [US3] Add `/:lang/catalog` → `/:lang/courses` redirect route (explicitly dropping `location.search`) in `frontend/src/routes/index.tsx` and update `"Back to Services Catalog"` link to `/:lang/courses` in `frontend/src/pages/NotFoundPage.tsx`
- [X] T017 [P] [US3] Fix desktop (`1280×800`) hero subtitle clipping and mobile `/ar` (`375×812`) floating Vocabulary card overlap, plus add `dir="ltr"` isolation on German/IPA text and localize `"Max 10"` in `frontend/src/pages/HomePage.tsx` (and its hero components)
- [X] T018 [P] [US3] Localize `/ar` document `<title>`, footer street addresses, and navigation/language `aria-label`s in `frontend/src/components/` (Header/Navbar, Footer, and language/SEO head helper)
- [X] T019 [P] [US3] Replace raw `"API request failed with status 500"` copy with localized offline error banner + retry action and suppress contradictory package counts on error in `frontend/src/pages/CatalogPage.tsx`

**Checkpoint**: User Story 3 is independently complete and verifiable across desktop and mobile in LTR and RTL.

---

## Phase 6: User Story 4 - Content Polish, Mobile Drawer UX & Operational Hygiene (Priority: P3)

**Goal**: Fix `/partnerships` double step numbers, `/services` imagery and non-education CTAs, mobile drawer icon & duplicate toggle, canonicalize account routes with `openapi.yaml`, standardize `ADMIN_URL_PATH`, and delete dead backend modules.

**Independent Test**: Inspect `/partnerships`, `/services`, and mobile drawer at `375×812`; verify 1:1 `openapi.yaml` route parity, unified `secure-admin-portal/` default, and absence of dead modules.

### Implementation for User Story 4

- [X] T020 [US4] Remove duplicate step numbering (`1.`–`8.`) in `frontend/src/pages/PartnershipsPage.tsx` (depends on T013)
- [X] T021 [P] [US4] Update non-education sector imagery and route non-education CTAs to `/:lang/contact` with sector context (keeping `"Explore Courses"` for education sectors only) in `frontend/src/pages/ServicesPage.tsx`
- [X] T022 [P] [US4] Remove duplicate `"العربية"` toggle in the mobile navigation drawer and toggle the hamburger icon to a close (`X`) icon when open in `frontend/src/components/` (Navbar/Header component)
- [X] T023 [P] [US4] Remove drifting profile alias routes (`/profile/request-email-change/`, `/profile/confirm-email-change/`, `/profile/delete-account/`) in `backend/authentication/infrastructure/urls.py`, update any frontend/test callers to canonical routes, and verify 1:1 parity with `Docs/analysis/openapi.yaml`
- [X] T024 [P] [US4] Standardize `ADMIN_URL_PATH` default to `secure-admin-portal/` across `backend/config/settings.py`, `.env.example`, `docker/nginx/nginx.conf.template`, and `Docs/Launch-Sys.md`
- [X] T025 [P] [US4] Delete unused dead modules `backend/catalog/infrastructure/pagination.py` and `backend/inquiries/infrastructure/sitemap_view.py` after verifying zero active imports

**Checkpoint**: User Story 4 is independently complete and verifiable.

---

## Phase 7: Polish & Cross-Cutting Verification

**Purpose**: Run full automated quality gates and `quickstart.md` visual/RTL/a11y verification across all stories

- [X] T026 Run full backend quality gate (`ruff check .` and `pytest`) in `backend/`
- [X] T027 [P] Run full frontend quality gate (`npm run lint`, `npx tsc --noEmit`, `npm run test`) in `frontend/`
- [X] T028 Execute `specs/012-converge-1-remediation/quickstart.md` validation checklist (config grep + live browser check at `1280×800` and `375×812` in `/en` and `/ar`)

---

## Dependencies & Execution Order

### Phase Dependencies
- **Phase 1 (Setup)**: No dependencies — start immediately.
- **Phase 2 (Foundational)**: Depends on Phase 1 — blocks frontend stories (`US2`, `US3`, `US4`).
- **Phase 3 (`US1` — P1 MVP)**: Backend-only; can start immediately after Phase 1 in parallel with Phase 2.
- **Phase 4 (`US2` — P1)**, **Phase 5 (`US3` — P2)**, **Phase 6 (`US4` — P3)**: Depend on Phase 2; can proceed in parallel across different files (note: `T013` and `T020` both touch `PartnershipsPage.tsx`, so run `T020` after `T013`).
- **Phase 7 (Polish)**: Depends on Phases 3–6 completion.

### Parallel Opportunities
- **US1**: `T005` → `T006`, with `T007` in parallel once contract is set.
- **US2**: Backend (`T008`, `T009`) and frontend pages (`T010`, `T011`, `T012`, `T013`, `T014`) touch distinct files and can run in parallel.
- **US3**: `T016`, `T017`, `T018`, `T019` touch distinct files and can run in parallel.
- **US4**: `T021`, `T022`, `T023`, `T024`, `T025` touch distinct files and can run in parallel.

### Parallel Example: User Story 2
```bash
# Backend + Frontend form fixes in parallel:
Task: "T008 [US2] Require and persist full_name in backend/authentication/..."
Task: "T009 [US2] Accept General Inquiry fallback in backend/inquiries/infrastructure/api.py"
Task: "T010 [US2] Localize ContactPage validation + General Inquiry fallback"
Task: "T011 [US2] Fix LoginPage empty-submit validation + WCAG attributes"
Task: "T012 [US2] Add full_name, confirm_password, 12-char hint to RegisterPage"
Task: "T014 [US2] Add <h1> to empty CheckoutPage"
```

---

## Implementation Strategy

1. **MVP First (`US1`)**: Complete Phase 1 + Phase 3 (`T005`–`T007`) to immediately close the P0 Document Vault security and quota vulnerability.
2. **Core UX & A11y (`US2`)**: Complete Phase 2 + Phase 4 (`T008`–`T015`) to fix all P1 form validation, auth UX, and WCAG 2.1 AA defects.
3. **Bilingual & Visual Polish (`US3` + `US4`)**: Complete Phases 5–6 (`T016`–`T025`) to resolve routing, RTL/mobile overlaps, content polish, and API/config/dead-code hygiene.
4. **Final Gate**: Run Phase 7 (`T026`–`T028`) to confirm zero regressions and 100% `quickstart.md` compliance.

---

## Phase 8: Convergence

- [X] T029 Localize the home link `aria-label` (`"UniGerman Egypt Home"`) for EN/AR in `frontend/src/components/layout/Header.tsx` per FR-009 (partial)

---

## Phase 9: Convergence

- [X] T030 Move inline `isRtl` validation error strings in `frontend/src/pages/auth/RegisterPage.tsx` and `frontend/src/pages/auth/LoginPage.tsx` into `frontend/src/locales/en/translation.json` and `frontend/src/locales/ar/translation.json` and resolve via `t(...)` per FR-003, FR-005 (partial)
- [X] T031 Replace hardcoded `'send failed'` root error string in `frontend/src/pages/contact/ContactPage.tsx` with `t('contactPage.form.error')` per FR-003 (partial)
