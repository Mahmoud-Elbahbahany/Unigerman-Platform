# Tasks: React 19 Client SPA Foundation, Tailwind CSS & Arabic RTL Localization

**Input**: Design documents from `specs/003-spa-foundation-i18n/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`)  
**Prerequisites**: `plan.md` (complete), `spec.md` (complete), `research.md` (complete), `data-model.md` (complete), `contracts/` (complete)

## Format: `- [ ] [ID] [P?] [Story?] Description with file path`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Maps task to user story from `spec.md` (`[US1]`, `[US2]`, `[US3]`)
- Every task includes an explicit, actionable description and target file path

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Frontend project initialization, build tooling, TypeScript strict configuration, and test infrastructure.

- [X] T001 Initialize React 19.3.1 + Vite SPA project scaffolding with TypeScript strict mode and locked dependencies (react-router-dom ^6.28.0, tailwindcss ^3.4.17 with @tailwindcss/forms, @tanstack/react-query ^5.62.0, react-i18next ^15.2.0, clsx ^2.1.1, tailwind-merge ^2.6.0, @fontsource/*) in frontend/package.json
- [X] T002 [P] Configure TypeScript compiler options with strict mode, ES2022 target, and path aliases (`@/*`) in `frontend/tsconfig.json` and `frontend/tsconfig.node.json`
- [X] T003 [P] Configure Tailwind CSS with RTL logical properties and primary color tokens in `frontend/tailwind.config.ts` and `frontend/postcss.config.js`
- [X] T004 [P] Configure Vite build tool with `@vitejs/plugin-react`, `/api` development proxy forwarding to `http://localhost:8000`, and vendor chunking in `frontend/vite.config.ts`
- [X] T005 [P] Setup HTML entry point with Cairo, Almarai, and Inter font preloads and viewport meta tags in `frontend/index.html` and global styles in `frontend/src/index.css`
- [X] T006 [P] Configure Vitest test runner, React Testing Library, and DOM matchers in `frontend/vitest.config.ts` and `frontend/tests/setup.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core TypeScript data models, API client, i18n configuration, screen state machine components, and routing foundation that MUST be complete before ANY user story can proceed.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T007 [P] Define core TypeScript domain interfaces citing `data-model.md` (`Category.id`, `Category.nameEn`, `Category.nameAr`, `Category.sortOrder`, `Product.id`, `Product.slug`, `Product.categoryId`, `Product.titleEn`, `Product.titleAr`, `Product.descriptionEn`, `Product.descriptionAr`, `Product.priceEgp`, `Product.hasImage`, `Product.isActive`, `Product.createdAt`, `LocaleConfig.code`, `LocaleConfig.direction`, `PaginatedResponse`, `AsyncState`) in `frontend/src/types/catalog.ts` and `frontend/src/types/i18n.ts`
- [X] T008 [P] Implement exact string-based currency formatting utility citing `data-model.md §4` (`formatEgpPrice`) with Western digits and `EGP`/`ج.م` suffixes without JavaScript floating-point arithmetic in `frontend/src/utils/currency.ts`
- [X] T009 [P] Implement classname utility (`clsx` + `tailwind-merge`) in `frontend/src/utils/cn.ts`
- [X] T010 [P] Implement native fetch API client with base URL `/api/v1` and `credentials: 'include'` per `contracts/api-client-contract.json` in `frontend/src/api/client.ts`
- [X] T011 [P] Configure TanStack Query `QueryClient` singleton with 5-minute stale time and query key factory in `frontend/src/api/queryKeys.ts`
- [X] T012 Configure `i18next` instance with dynamic document layout synchronization (`dir="rtl"` vs. `dir="ltr"` and `lang="ar"` vs. `lang="en"`) in `frontend/src/i18n/index.ts`
- [X] T013 [P] Create synchronized English and Arabic translation dictionaries per `contracts/i18n-dictionary-schema.json` in `frontend/src/locales/en/translation.json` and `frontend/src/locales/ar/translation.json`
- [X] T014 Implement reusable screen state components (`AsyncStateBoundary`, `SkeletonCard` with reduced-motion support, `ErrorCard` with retry action, `EmptyState` with CTA, and `Button` with pending spinner and min-44px touch targets) in `frontend/src/components/common/AsyncStateBoundary.tsx`, `frontend/src/components/common/SkeletonCard.tsx`, `frontend/src/components/common/ErrorCard.tsx`, `frontend/src/components/common/EmptyState.tsx`, and `frontend/src/components/common/Button.tsx`
- [X] T015 Configure React Router tree with `/:lang` route prefix, root `/` redirect to `/en`, legacy `/products/:slug` redirect to `/en/products/:slug`, and catch-all 404 per `contracts/client-routes.json` in `frontend/src/routes/index.tsx`, bootstrapping providers in `frontend/src/main.tsx` and `frontend/src/App.tsx`

**Checkpoint**: Foundation ready — user story implementation can now begin in parallel.

---

## Phase 3: User Story 1 - Flawless Direct Product Slug Navigation & Hydration Resilience (Priority: P1) 🎯 MVP

**Goal**: Enable direct deep-link navigation to `/en/products/:slug` and `/ar/products/:slug` that resolves immediately via React Router, renders an accessible skeleton loader, fetches data via TanStack Query, and displays complete syllabus without 404 blinks or SSR glitches.

**Independent Test**: Directly load `/en/products/studienkolleg-t-kurs-prep` in a fresh incognito browser tab. Verify skeleton loader renders followed by verified product details in < 1.2s with zero 404 blinks. Direct navigation to an unknown slug displays dedicated "Service Not Found" card with link back to catalog. Network disconnection displays error card with functional "Try Again" button.

### Tests for User Story 1

- [X] T016 [P] [US1] Create unit and component tests for product detail fetching, skeleton loading, 404 error boundary, and retry actions in `frontend/tests/components/ProductDetailPage.test.tsx`

### Implementation for User Story 1

- [X] T017 [P] [US1] Implement `getProductDetail` API call function citing `contracts/api-client-contract.json` in `frontend/src/api/catalog.ts`
- [X] T018 [US1] Implement `useProductDetail` hook with TanStack Query (5-minute stale time, retry: 2) in `frontend/src/hooks/useProductDetail.ts`
- [X] T019 [US1] Implement localized `ProductDetailPage` with accessible skeleton loader, localized syllabus, exact EGP string pricing, and fallback for missing images in `frontend/src/pages/ProductDetailPage.tsx`
- [X] T020 [US1] Implement dedicated localized `NotFoundPage` with CTA returning to catalog in `frontend/src/pages/NotFoundPage.tsx`

**Checkpoint**: User Story 1 is fully functional and testable independently as the standalone MVP.

---

## Phase 4: User Story 2 - Arabic RTL Bidirectional Localization & Layout Mirroring (Priority: P1)

**Goal**: Deliver seamless bidirectional layout mirroring (`dir="rtl"`), Cairo/Almarai Arabic typography, persistent in-app language switcher preserving route path and query state, and zero English chrome leakage.

**Independent Test**: Navigate to `/en/products/:slug` and toggle the language switcher to Arabic. Verify URL updates to `/ar/products/:slug`, `<html>` has `dir="rtl"` and `lang="ar"`, Cairo font applies to headings, cards mirror right-to-left, and 100% of interface chrome is in fluent Arabic with Western digits and `ج.م` currency label.

### Tests for User Story 2

- [X] T021 [P] [US2] Implement automated i18n key parity and Arabic chrome purity audit test suite in `frontend/tests/unit/i18n-audit.test.ts`
- [X] T022 [P] [US2] Implement unit tests for exact EGP currency formatting with Western digits and localized suffix (`EGP`/`ج.م`) in `frontend/tests/unit/currency.test.ts`

### Implementation for User Story 2

- [X] T023 [US2] Implement `useLanguage` hook managing locale switching, URL language prefix synchronization, and document direction toggling in `frontend/src/hooks/useLanguage.ts`
- [X] T024 [P] [US2] Implement accessible `LanguageSwitcher` button meeting min-44px touch target bounds in `frontend/src/components/layout/LanguageSwitcher.tsx`
- [X] T025 [US2] Implement localized `Header` and `Footer` layout components with EGP monetary notice in `frontend/src/components/layout/Header.tsx` and `frontend/src/components/layout/Footer.tsx`

**Checkpoint**: User Stories 1 AND 2 are both fully functional and testable independently.

---

## Phase 5: User Story 3 - Instant Client-Side Category Filtering & Mandatory Screen States (Priority: P2)

**Goal**: Preload full catalog data into memory on mount, provide 11 category pills with instant client-side single-select filtering (< 20ms), toggle reset, and partial failure resilience.

**Independent Test**: Navigate to catalog home; click "Visa & Bureaucracy" category pill. Verify product grid updates in client memory in < 20ms without network roundtrips. Click active pill again; verify all 100 products return. Verify loading skeleton, empty state, and partial failure image fallback.

### Tests for User Story 3

- [X] T026 [P] [US3] Create unit and component tests for CategoryPills single-select toggle, filter reset, and keyboard navigation in `frontend/tests/components/CategoryPills.test.tsx`
- [X] T027 [P] [US3] Create component tests for `ProductCard` and `ProductGrid` with fallback SVG image in `frontend/tests/components/ProductCard.test.tsx`

### Implementation for User Story 3

- [X] T028 [P] [US3] Implement `getCategories` and `getProducts` API call functions citing `contracts/api-client-contract.json` in `frontend/src/api/catalog.ts`
- [X] T029 [US3] Implement `useCatalog` hook with TanStack Query preloading products (`page_size=100`) and categories in `frontend/src/hooks/useCatalog.ts`
- [X] T030 [P] [US3] Implement accessible `CategoryPills` horizontal scroll/wrap component with min-44px touch targets in `frontend/src/components/catalog/CategoryPills.tsx`
- [X] T031 [P] [US3] Implement accessible `ProductCard` with price formatting, category badge, and SVG image fallback in `frontend/src/components/catalog/ProductCard.tsx`
- [X] T032 [US3] Implement `ProductGrid` with partial-failure resilience and empty state handling in `frontend/src/components/catalog/ProductGrid.tsx`
- [X] T033 [US3] Implement `CatalogPage` integrating category pills, product grid, and mandatory screen states in `frontend/src/pages/CatalogPage.tsx`

**Checkpoint**: All three user stories are now independently functional and complete.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Static web server containerization, pre-release E2E verification, and performance/accessibility audits.

- [X] T034 [P] Configure multi-stage Docker build and Nginx static SPA web server with `try_files $uri $uri/ /index.html`, register `frontend` container in `docker-compose.yml`, and configure root `docker/nginx/nginx.conf` ingress routing in `frontend/Dockerfile`, `frontend/nginx.conf`, `docker-compose.yml`, and `docker/nginx/nginx.conf`
- [X] T035 [P] Implement Playwright E2E verification test suite for direct slug navigation, RTL mirroring, and 375px mobile viewport overflow in `frontend/tests/e2e/direct-slug.spec.ts` and `frontend/tests/e2e/mobile-375px.spec.ts`
- [X] T036 Execute full Vitest test suite (`npm run test:run`) and i18n audit (`npm run test:i18n`) to verify 100% pass rate
- [X] T037 Execute quickstart validation guide scenarios against running development server per `specs/003-spa-foundation-i18n/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies

```mermaid
flowchart TD
    Setup["Phase 1: Setup"] --> Foundational["Phase 2: Foundational<br/>(BLOCKS all stories)"]
    Foundational --> US1["Phase 3: User Story 1 (P1)<br/>Direct Slug Navigation 🎯 MVP"]
    Foundational --> US2["Phase 4: User Story 2 (P1)<br/>Arabic RTL Localization"]
    Foundational --> US3["Phase 5: User Story 3 (P2)<br/>Category Filtering & States"]
    
    US1 --> Polish["Phase 6: Polish & E2E Verification"]
    US2 --> Polish
    US3 --> Polish
```

- **Phase 1 (Setup)**: Can start immediately.
- **Phase 2 (Foundational)**: Depends on Phase 1 completion — **BLOCKS all user stories**.
- **Phase 3 (User Story 1)**: Can start after Phase 2 — MVP priority.
- **Phase 4 (User Story 2)**: Can start after Phase 2 — Integrates layout mirroring and i18n.
- **Phase 5 (User Story 3)**: Can start after Phase 2 — Integrates catalog browsing and filtering.
- **Phase 6 (Polish)**: Depends on completion of desired user stories.

### Parallel Opportunities

- **Phase 1**: T002, T003, T004, T005, T006 can run in parallel.
- **Phase 2**: T007, T008, T009, T010, T011, T013 can run in parallel.
- **User Stories**: Once Phase 2 completes, US1, US2, and US3 can proceed in parallel across independent files.
- **Phase 6**: T034 and T035 can run in parallel.

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup (T001–T006).
2. Complete Phase 2: Foundational (T007–T015).
3. Complete Phase 3: User Story 1 (T016–T020).
4. **VALIDATE**: Test direct slug loading (`/en/products/studienkolleg-t-kurs-prep`) with zero 404 blinks.
5. Deliver MVP.

### Incremental Feature Additions

1. Add User Story 2 (T021–T025): Arabic RTL layout mirroring, Cairo font, and language switcher.
2. Add User Story 3 (T026–T033): Catalog grid with 11 category pills, instant filtering (< 20ms), and screen states.
3. Complete Polish & Verification (T034–T037): Nginx static container, Playwright E2E suite, and quickstart scenarios.


---

## Phase 7: Convergence

- [X] T038 Create dedicated unit test suite for AsyncStateBoundary verifying 4-state lifecycle transitions (loading skeleton, error retry, empty state, and success) in `frontend/tests/components/AsyncStateBoundary.test.tsx` per plan: Project Structure § Source Code (Line 255) (missing)
- [X] T039 Implement shared test render helper utility with QueryClient, MemoryRouter, and I18nextProvider in `frontend/tests/test-utils.tsx` per plan: Project Structure § Source Code (Line 248) (missing)
- [X] T040 Create dedicated Playwright E2E test suite for RTL layout direction, Cairo typography, and mirroring audit in `frontend/tests/e2e/rtl-mirroring.spec.ts` per plan: Project Structure § Source Code (Line 259) (missing)
