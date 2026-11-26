# Implementation Plan: React 19 Client SPA Foundation, Tailwind CSS & Arabic RTL Localization

**Branch**: `003-spa-foundation-i18n` | **Date**: 2026-11-26 | **Spec**: [spec.md](spec.md)

---

## Summary

Scaffold and build the decoupled **React 19.3.1 + Vite** Single-Page Application (SPA) in TypeScript strict mode in `frontend/`, served statically via Nginx ([CMP-001](spec.md#requirements), [CMP-008](spec.md#requirements)). Deliver client-side routing via React Router with language prefixing (`/en/` and `/ar/`), eliminating the legacy SvelteKit SSR hydration race conditions on direct `/products/<slug>` deep links ([BR-009](spec.md#requirements), [RSK-003](spec.md#requirements), [KPI-003](spec.md#requirements)). Integrate TanStack Query v5 with an explicit 4-screen state machine (*loading*, *empty*, *error*, *success*) plus button pending states and partial failure resilience. Provide bidirectional localization via `react-i18next` with dynamic `dir="rtl"` layout mirroring, Cairo/Almarai Arabic typography, Western numeral currency formatting with `EGP` / `ج.م`, and in-memory category filtering (< 20ms) across 11 category pills, optimized mobile-first at 375px with 0px horizontal overflow ([NFR-002](spec.md#requirements)).

---

## Problem Statement

The legacy platform implementation exhibited two primary failure modes:
1. **Hydration Race Conditions on Direct Product Routes ([BR-009](spec.md#requirements), [RSK-003](spec.md#requirements), [KPI-003](spec.md#requirements))**: Direct visits to `/products/<slug>` frequently resulted in transient 404 "Product Not Found" blinks due to SvelteKit SSR hydration timing anomalies, misclassifying direct route visits for incoming ad and search crawler traffic.
2. **Translation Leakage & RTL Inconsistencies ([RSK-005](spec.md#requirements), Principle VI)**: English interface strings leaked into Arabic views, and physical directional margins broke right-to-left layout symmetry for Egyptian users.

To eliminate these defects, the platform requires:
1. Architectural decoupling into a client-only React 19.3.1 SPA with static Nginx hosting, ensuring client-side route parsing and skeleton UI states render deterministically in memory prior to asynchronous data hydration, preventing intermediate 404 blinks.
2. Resilient data fetching with TanStack Query guaranteeing visible, accessible skeleton loaders and structured error cards with retry actions.
3. Native bidirectional layout flipping with zero untranslated English interface strings in Arabic mode, backed by an automated test audit.
4. Mobile-first responsive optimization ensuring zero horizontal scroll at 375px, 768px, and 1280px; touch targets >= 44 CSS pixels.

---

## Goals & Non-Goals

### Goals
- **React 19.3.1 + Vite Foundation**: Scaffolding with TypeScript strict mode, Tailwind CSS with logical properties, and Node.js 26.13.1 LTS / npm compatibility.
- **Hydration Race Condition Elimination**: Static client-side routing with React Router resolving `/en/products/:slug` and `/ar/products/:slug` directly without 404 blinks.
- **Declarative Legacy Route Redirection**: Declarative React Router redirects forwarding legacy unprefixed `/products/:slug` to `/en/products/:slug` (preserving slug) and `/products` to `/en/`.
- **Bilingual Bidirectional Localization**: `react-i18next` integration dynamically applying `dir="rtl"` vs. `dir="ltr"` and `lang="ar"` vs. `lang="en"`, with self-hosted Cairo/Almarai Arabic typography.
- **Deterministic Language Switching**: In-app switcher updating the URL language prefix, preserving current path and active category filter pill, with `/` redirecting to `/en/`.
- **Mandatory 4 Screen States**: Reusable state components for *loading* (skeleton loader), *empty* (illustration + action), *error* (explanatory message + retry action), and *success*, plus button *pending* states and *partial-failure* isolation.
- **Client-Side Category Filtering (< 20ms)**: Single-query preloading (`GET /api/v1/products/?page_size=100`) enabling instant in-memory single-select category filtering across 11 category pills, with all-or-nothing error handling.
- **Exact Monetary Precision Display**: Client utility formatting decimal price strings from Django REST Framework (DRF) with Western digits (0-9) and localized suffix (`EGP` / `ج.م`) without floating-point arithmetic.
- **Mobile-First Responsive Design**: 0px horizontal overflow at 375px, 768px, and 1280px; touch targets >= 44 CSS pixels.
- **Automated Verification**: Vitest unit test suite covering components, state machines, and i18n dictionary parity audit; Playwright pre-release verification.

### Non-Goals
- **Shopping Cart & Local Cart Persistence**: Session/local cart state and line item mutations belong to Step 04 ([specs/004-dynamic-cart](../../specs/004-dynamic-cart)).
- **Student Authentication Forms & Vault**: Login, registration, JWT/session handling, and document upload UI belong to Step 05 ([specs/005-auth-document-vault](../../specs/005-auth-document-vault)).
- **Paymob Checkout Flow**: Order checkout and payment redirect workflows belong to Step 07 ([specs/007-checkout](../../specs/007-checkout)).
- **Server-Side Rendering (SSR)**: SvelteKit or Next.js SSR is strictly excluded per [ADR-002](research.md#adr-002-pure-client-rendered-react-spa-vs-ssr) and Constitution Principle II.
- **Dynamic Edge Crawler Pre-Rendering**: Headless browser prerendering proxies (e.g. Rendertron/Puppeteer) are excluded as speculative YAGNI complexity; standard static OpenGraph tags in `index.html` suffice for social sharing.

---

## Proposed Architecture

```mermaid
flowchart TD
    subgraph Browser ["Client Browser (Mobile 375px / Desktop)"]
        Router["React Router (v6.28)<br/>/:lang (en | ar)<br/>Legacy /products/:slug Redirect"]
        I18n["react-i18next<br/>dir='rtl' | 'ltr'"]
        
        Router --> CatalogView["Catalog Page<br/>(11 Category Pills)"]
        Router --> DetailView["Product Detail Page<br/>(/products/:slug)"]
        
        CatalogView --> QueryClient["TanStack Query (v5)<br/>staleTime: 5m, gcTime: 10m"]
        DetailView --> QueryClient
        
        QueryClient --> StateBoundary["AsyncStateBoundary<br/>- Loading (Skeleton)<br/>- Empty (Illustration + CTA)<br/>- Error (Message + Retry)<br/>- Success (Rendered UI)"]
    end

    subgraph NginxHost ["Frontend Static Host (CMP-008)"]
        Nginx["Nginx Alpine Static Host<br/>try_files $uri $uri/ /index.html<br/>CSP default-src 'self'"]
    end

    subgraph BackendHost ["Backend Host (CMP-002)"]
        DRF["Django REST Framework API<br/>/api/v1/categories/<br/>/api/v1/products/?page_size=100<br/>/api/v1/products/:slug/<br/>/api/v1/products/:slug/image/"]
    end

    Router -.->|Static Asset Requests| Nginx
    QueryClient -->|REST JSON over HTTPS with Credentials| DRF
```

### Ingress & Network Boundary
1. **Frontend Static Container (`CMP-008`)**: Serves compiled static assets (`index.html`, JS/CSS bundles, self-hosted fonts) with Nginx `try_files $uri $uri/ /index.html;`. The container is purely static and performs zero backend API reverse-proxying.
2. **API Base URL Configuration**: In `frontend/src/api/client.ts`, base URL is resolved via:
   ```typescript
   export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';
   ```
   - **Local Development**: Vite development server proxies `/api` to `http://localhost:8000`.
   - **Production**: `VITE_API_BASE_URL` targets the backend domain over HTTPS, executing cross-origin requests with `credentials: 'include'`. Django handles CORS via `django-cors-headers` allowing credentials from the production web domain.

---

## Technical Context

**Language/Version**: TypeScript 5.7+ (strict mode enabled), JavaScript ES2022+  
**Package Manager**: `npm` (with strictly committed `package-lock.json`)  
**Primary Dependencies**:
- `react`: `^19.3.1`, `react-dom`: `^19.3.1`
- `vite`: `^6.0.0`, `@vitejs/plugin-react`: `^4.3.4`
- `react-router-dom`: `^6.28.0` (pinned major)
- `@tanstack/react-query`: `^5.62.0`
- `i18next`: `^24.2.0`, `react-i18next`: `^15.2.0`
- `tailwindcss`: `^3.4.17`, `@tailwindcss/forms`: `^0.5.10`
- `clsx`: `^2.1.1`, `tailwind-merge`: `^2.6.0`, `lucide-react`: `^0.468.0`
- `@fontsource/cairo`: `^5.1.0`, `@fontsource/almarai`: `^5.1.0`, `@fontsource/inter`: `^5.1.0` (self-hosted WOFF2 fonts for CSP compliance)

**Testing Dependencies**:
- `vitest`: `^2.1.8`, `@testing-library/react`: `^16.1.0`, `@testing-library/jest-dom`: `^6.6.3`
- `jsdom`: `^25.0.1` (DOM environment for Vitest)
- `@playwright/test`: `^1.49.1` (pre-release verification gate)

**Storage**: Client in-memory state; persistent URL query parameters; browser cache for static bundles and images  
**Target Platform**: Evergreen mobile and desktop browsers (Chrome, Firefox, Safari, Edge) served via Nginx static container on Linux VPS  
**Project Type**: Standalone Single-Page Application (`frontend/`) communicating strictly via network REST APIs  
**Performance Goals**:
- Initial gzipped JavaScript bundle < 250 KB ([NFR-001](spec.md#requirements), [SC-001](spec.md#requirements)).
- First Contentful Paint (FCP) < 1.2s on mobile connections ([NFR-001](spec.md#requirements), [SC-002](spec.md#requirements)).
- Client-side category filtering updates visible grid in < 20ms ([SC-006](spec.md#requirements)).
- Language switching completes locale and layout direction update in < 100ms without reload ([SC-007](spec.md#requirements)).
- Mobile Lighthouse Performance and Accessibility scores >= 90 ([KPI-005](spec.md#requirements), [SC-004](spec.md#requirements)).

**Constraints**:
- Strict Two-Server Architecture: Frontend contains zero backend application logic and makes no direct database/Redis connections per Constitution Principle II.
- Bilingual RTL layout mirroring: Arabic views dynamically flip layout direction and enforce zero untranslated English interface strings ([RSK-005](spec.md#requirements), Principle VI).
- Exact monetary precision: Display prices using Western digits (0-9) and localized suffix (`EGP` / `ج.م`) without JavaScript floating-point arithmetic per Principle I.
- Mobile-first responsiveness: 0px horizontal scroll at 375px, 768px, and 1280px; touch targets >= 44 CSS pixels.
- Self-hosted fonts: Fonts must be self-hosted locally to comply with Nginx Content Security Policy (`default-src 'self'`).

**Scale/Scope**: 11 category pills, 100 standardized educational services, 2 language locales (EN/AR), 4 mandatory screen states, 1 static Nginx container configuration.

---

## Alternatives Considered

| Dimension | Option Chosen | Alternative Rejected | Rationale & Trade-Off |
|---|---|---|---|
| **Architecture** | Client-Only React 19.3.1 SPA | SvelteKit / Next.js SSR | SvelteKit SSR produced timing anomalies and 404 blinks on deep links. Client SPA guarantees deterministic memory route mounting. Trade-off: crawler link unfurling relies on static OpenGraph tags in `index.html`. Ref: [ADR-002](research.md#adr-002-pure-client-rendered-react-spa-vs-ssr). |
| **Catalog Filtering** | Single-Batch Preload (`page_size=100`) & In-Memory Filter | Multi-Request Pagination Traversal | Preloading 100 items (~50 KB JSON) in 1 request enables sub-20ms instant category toggling. 5 sequential 20-item requests introduce mobile latency inflation and partial array failures. Ref: [Decision 3](research.md#decision-3-instant-in-memory-filtering-vs-server-side-querying). |
| **Layout Mirroring** | `react-i18next` + CSS Logical Properties | Dual Directional CSS Class Sheets | Native CSS logical properties (`margin-inline-start`, `padding-inline-end`) eliminate CSS bundle duplication and support instant zero-reload flips. Ref: [Decision 4](research.md#decision-4-bidirectional-localization-and-font-strategy). |
| **State Management** | TanStack Query v5 + `AsyncStateBoundary` | Redux Toolkit / Zustand | Server-state caching and invalidation is native to TanStack Query. Avoids client store reducer boilerplate while providing exact 4-screen state transitions. Ref: [Decision 2](research.md#decision-2-tanstack-query-v5-and-mandatory-4-screen-states). |

---

## Risks & Mitigations

| Risk Code | Risk Description | Architectural Mitigation | Verification Method |
|---|---|---|---|
| **RSK-003** | Deep-link 404 blinks on direct visits | Static React Router matching with immediate skeleton rendering before TanStack Query fetch resolves. | Automated Playwright test loading `/en/products/:slug` directly in incognito context. |
| **RSK-005** | Untranslated English chrome leakage in Arabic mode | Centralized i18n dictionary schema and automated Vitest key parity/untranslated string audit. | Automated unit test (`tests/unit/i18n-audit.test.ts`) asserting 100% Arabic string purity. |
| **RSK-007** | CSP blocking Google Font CDN | Bundling self-hosted WOFF2 font files via `@fontsource/*` packages served from `'self'`. | Browser network audit verifying zero requests to `fonts.googleapis.com`. |
| **RSK-008** | Legacy route traffic drop on `/products/:slug` | Declarative catch-all redirects in React Router routing `/products/:slug` to `/en/products/:slug`. | E2E route navigation test verifying 301/302 equivalence to localized path. |
| **RSK-009** | Mobile network failure during catalog preloading | All-or-nothing error state: `AsyncStateBoundary` catches query error and displays `ErrorCard` with retry CTA. | Component test simulating HTTP 500 on catalog query verifying no partial grid render. |

---

## Constitution Check

| Constitution Principle | Requirement | Plan Compliance Status | Verification Evidence |
|---|---|---|---|
| **Principle I: Persistence & Currency** | Exact decimal formatting; no floating-point arithmetic on currency | **PASS** | String-based currency formatter `formatEgpPrice` uses regex formatting on backend decimal string; no `Number()` or `parseFloat()` coercion. |
| **Principle II: Two-Server Separation** | Standalone React 19.3.1 + Vite SPA; API-only network boundary; Nginx static host | **PASS** | Dedicated `frontend/` directory; static Nginx server with `try_files /index.html`; communication strictly over `/api/v1/` REST JSON. |
| **Principle III: Security & Transport** | SameSite cookies; `credentials: 'include'`; no tokens in `localStorage` | **PASS** | API client configures `credentials: 'include'`; zero token storage in `localStorage`. |
| **Principle V: Topology & Logging** | Production 2-server topology mirrored in local Docker Compose | **PASS** | Phase 1 declares `frontend` static Nginx Alpine service in `docker-compose.yml` and updates root `docker/nginx/nginx.conf` to route `/` to `frontend` and `/api/` to `django_backend`. |
| **Principle VI: Bilingual RTL & UX** | React 19.3.1, `react-i18next`, RTL mirroring, 375px mobile-first, 4 screen states, touch targets >= 44px | **PASS** | Bilingual EN/AR with self-hosted Cairo/Almarai fonts; dynamic `dir="rtl"`; 4 screen states component; 375px zero-overflow gate; min 44px touch targets. |

---

## Project Structure

### Documentation (`specs/003-spa-foundation-i18n/`)

```text
specs/003-spa-foundation-i18n/
├── spec.md                  # Feature Specification
├── plan.md                  # This Implementation Plan
├── research.md              # Phase 0 Architecture Decisions & Trade-Offs
├── data-model.md            # Phase 1 Domain Models & Screen State Envelopes
├── quickstart.md            # Phase 1 Runnable Validation & E2E Verification Guide
├── contracts/               # Phase 1 Client & API Integration Contracts
│   ├── client-routes.json
│   ├── i18n-dictionary-schema.json
│   └── api-client-contract.json
├── checklists/              # Quality Checklist
│   └── requirements.md
└── tasks.md                 # Phase 2 Work Breakdown (Generated via /speckit-tasks)
```

### Source Code (`frontend/`)

```text
frontend/
├── index.html                   # (Create) HTML entry point with Cairo, Almarai & Inter font preloads and static OG tags
├── package.json                 # (Create) React 19.3.1, Vite, Tailwind v3.4, TanStack Query, i18next, @fontsource
├── package-lock.json            # (Create) Deterministic npm lockfile for reproducible Docker builds
├── tsconfig.json                # (Create) TypeScript strict configuration
├── tsconfig.node.json           # (Create) TypeScript config for Vite tooling
├── vite.config.ts               # (Create) Vite configuration with API proxy and bundle splitting
├── vitest.config.ts             # (Create) Vitest configuration with JSDOM environment and RTL setup
├── tailwind.config.ts           # (Create) Tailwind CSS v3.4 configuration with RTL logical plugins
├── postcss.config.js            # (Create) PostCSS configuration for Tailwind and Autoprefixer
├── Dockerfile                   # (Create) Multi-stage build -> Nginx Alpine static host (CMP-008)
├── nginx.conf                   # (Create) Static SPA Nginx server config with try_files and cache headers
├── src/
│   ├── main.tsx                 # (Create) Application bootstrap with React.StrictMode & providers
│   ├── App.tsx                  # (Create) Root component rendering React Router outlet
│   ├── index.css                # (Create) Global styles, Tailwind directives, font definitions
│   ├── api/
│   │   ├── client.ts            # (Create) Native fetch client with credentials and environment-driven base URL
│   │   ├── catalog.ts           # (Create) getCategories, getProducts (page_size=100), getProductDetail API functions
│   │   └── queryKeys.ts         # (Create) TanStack Query query key factory
│   ├── components/
│   │   ├── layout/
│   │   │   ├── Header.tsx       # (Create) Localized header with navigation & LanguageSwitcher
│   │   │   ├── Footer.tsx       # (Create) Localized footer with EGP monetary notice
│   │   │   └── LanguageSwitcher.tsx # (Create) Bilingual switcher preserving route path & query
│   │   ├── common/
│   │   │   ├── AsyncStateBoundary.tsx # (Create) Universal 4-state wrapper (loading/empty/error/success)
│   │   │   ├── SkeletonCard.tsx # (Create) Accessible skeleton loader with pulse animation
│   │   │   ├── ErrorCard.tsx    # (Create) Connection error presentation with Retry action
│   │   │   ├── EmptyState.tsx   # (Create) Informative empty presentation with CTA action
│   │   │   └── Button.tsx       # (Create) Accessible button with pending spinner and >= 44px bounds
│   │   └── catalog/
│   │       ├── CategoryPills.tsx # (Create) 11 category pills with client-side single-select filter
│   │       ├── ProductCard.tsx   # (Create) Accessible product card with fallback SVG image
│   │       └── ProductGrid.tsx   # (Create) Responsive grid with partial-failure resilience
│   ├── hooks/
│   │   ├── useCatalog.ts        # (Create) TanStack Query hook preloading products (page_size=100) and categories
│   │   ├── useProductDetail.ts  # (Create) TanStack Query hook for single product slug resolution
│   │   └── useLanguage.ts       # (Create) Hook exposing active locale, direction, and switch function
│   ├── i18n/
│   │   └── index.ts             # (Create) i18next configuration and dynamic dir/lang synchronizer
│   ├── locales/
│   │   ├── en/
│   │   │   └── translation.json # (Create) English translation dictionary
│   │   └── ar/
│   │       └── translation.json # (Create) Arabic translation dictionary
│   ├── pages/
│   │   ├── CatalogPage.tsx      # (Create) Main catalog discovery page with category pills
│   │   ├── ProductDetailPage.tsx # (Create) Dedicated product detail page with direct route resolution and async data fetch
│   │   └── NotFoundPage.tsx     # (Create) Localized 404 page with return to catalog CTA
│   ├── routes/
│   │   └── index.tsx            # (Create) React Router tree (/en, /ar, legacy /products/:slug redirect, / redirect)
│   ├── types/
│   │   ├── catalog.ts           # (Create) Category, Product, PaginatedResponse, ViewModels
│   │   └── i18n.ts              # (Create) LocaleConfig, SupportedLanguage, TextDirection
│   └── utils/
│       ├── currency.ts          # (Create) Exact string-based EGP price formatter without float math
│       └── cn.ts                # (Create) Tailwind class merging utility (clsx + twMerge)
└── tests/
    ├── setup.ts                 # (Create) Vitest test setup and jest-dom matchers
    ├── test-utils.tsx           # (Create) Shared test render helper with QueryClient, Router, and I18n providers
    ├── unit/
    │   ├── currency.test.ts     # (Create) Formatting tests for Western digits and EGP/ج.م suffix
    │   └── i18n-audit.test.ts   # (Create) Automated dictionary parity and untranslated string audit (RSK-005)
    ├── components/
    │   ├── CategoryPills.test.tsx # (Create) Single-select toggle and reset behavior tests
    │   ├── ProductCard.test.tsx   # (Create) Rendering, price formatting, and fallback image tests
    │   ├── AsyncStateBoundary.test.tsx # (Create) 4-state lifecycle transition and error retry tests
    │   └── ProductDetailPage.test.tsx  # (Create) Product detail slug resolution, skeleton, and 404 tests
    └── e2e/                     # (Create) Playwright pre-release verification scripts
        ├── direct-slug.spec.ts  # (Create) Direct deep-link navigation and zero-404 verification
        ├── rtl-mirroring.spec.ts # (Create) Layout direction, Cairo font, and mirroring audit
        └── mobile-375px.spec.ts # (Create) Horizontal scroll (0px) and touch target audit
```

---

## Implementation Phases & Stability Checkpoints

### Phase 1: Setup & Toolchain
- **Goal**: Initialize standalone Vite SPA, TypeScript strict configuration, Tailwind v3.4 with logical properties, Vitest test runner with JSDOM, and Docker static host.
- **Key Tasks**: `T001`–`T006`, `T034`.
- **Stability Checkpoint**:
  - `npm run build` succeeds producing static output in `frontend/dist/`.
  - `npm run test:run` executes `tests/setup.ts` cleanly with 0 failures.
  - `docker-compose.yml` updated with `frontend` service; `docker/nginx/nginx.conf` updated to route web traffic to `frontend` and API traffic to `django_backend`.

### Phase 2: Foundational Data Models, Localization & Routing
- **Goal**: Core domain interfaces, exact string currency formatting, native fetch client with credentials, TanStack Query singleton, `react-i18next` with RTL synchronization, 4-state UI components, and React Router tree.
- **Key Tasks**: `T007`–`T015`.
- **Stability Checkpoint**:
  - Currency formatter passes all unit tests for Western numerals and EGP/ج.م suffixes.
  - Root route `/` redirects to `/en/`; legacy `/products/:slug` redirects to `/en/products/:slug`.
  - `i18n-audit.test.ts` passes with 100% key parity between English and Arabic dictionaries.

### Phase 3: User Story 1 - Direct Product Slug Navigation (MVP)
- **Goal**: Dedicated product detail page resolving `/en/products/:slug` and `/ar/products/:slug` directly in client memory without 404 blinks, rendering accessible skeleton loader during data hydration.
- **Key Tasks**: `T016`–`T020`.
- **Stability Checkpoint**:
  - Direct navigation to `/en/products/studienkolleg-t-kurs-prep` in fresh tab displays skeleton loader and resolves syllabus in < 1.2s.
  - Invalid slug renders localized `NotFoundPage` with return-to-catalog CTA.
  - Network disconnection displays `ErrorCard` with working retry action.

### Phase 4: User Story 2 - Arabic RTL Bidirectional Localization
- **Goal**: Bidirectional layout mirroring (`dir="rtl"`), Cairo/Almarai Arabic typography, persistent language switcher preserving route and query state, and zero untranslated English strings.
- **Key Tasks**: `T021`–`T025`.
- **Stability Checkpoint**:
  - Language switcher toggles between `/en/...` and `/ar/...` preserving active path and category filter pill.
  - `<html>` element toggles `dir="rtl"` and `lang="ar"` dynamically.
  - Visual layout mirrors right-to-left without horizontal overflow at 375px.

### Phase 5: User Story 3 - Catalog Discovery & In-Memory Category Filtering
- **Goal**: Preload full 100-product catalog (`GET /api/v1/products/?page_size=100`), render 11 category pills, and execute in-memory filtering in < 20ms with all-or-nothing error resilience.
- **Key Tasks**: `T026`–`T033`.
- **Stability Checkpoint**:
  - Clicking any category pill updates visible grid in client memory in < 20ms without network roundtrips.
  - Clicking active pill resets filter and displays full 100-product catalog.
  - Preload failure isolates screen to `ErrorCard` with retry CTA.

### Phase 6: Polish & Verification Gates
- **Goal**: Final Docker container build, Playwright E2E verification suite, and quickstart scenario audit.
- **Key Tasks**: `T034`–`T037`.
- **Stability Checkpoint**:
  - `npm run test:run` and `npm run test:i18n` report 100% pass rate.
  - Playwright specs (`direct-slug.spec.ts`, `rtl-mirroring.spec.ts`, `mobile-375px.spec.ts`) pass across mobile (375px) and desktop viewports.
  - Quickstart validation guide scenarios verified.

---

## Complexity Tracking

| Area | Decision | Justification |
|---|---|---|
| Caching | Client-side in-memory filtering via single batch query | Avoids 150-400ms network roundtrips on mobile 3G/4G connections for 100 standardized items (~50 KB JSON). |
| State | TanStack Query v5 + `AsyncStateBoundary` | Handles server caching, refetching, and background invalidation without dedicated client store reducers. |
| Localization | `react-i18next` + CSS logical properties | Eliminates directional CSS duplication and enables runtime locale switching without full page reloads. |
| Crawler Strategy | Static OpenGraph tags in `index.html` (No edge pre-rendering) | Upholds static SPA hosting and rejects headless browser edge proxies as speculative YAGNI complexity. |
| Ingress | Pure static Nginx container with environment-driven API URL | Preserves Two-Server separation of concerns and avoids coupling frontend web container to backend API routing. |
