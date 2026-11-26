# Technical Research & Architecture Decisions: React 19 Client SPA Foundation & Arabic RTL Localization

**Feature**: `003-spa-foundation-i18n`  
**Date**: 2026-11-26  
**Status**: Completed  
**Spec Reference**: [spec.md](spec.md)

---

## 1. Executive Summary & Research Context

The UniGerman Platform is modernizing its user-facing discovery portal by replacing the legacy SvelteKit SSR implementation with a decoupled **React 19.3.1 + Vite** Single-Page Application (SPA) served statically via Nginx (`CMP-001`, `CMP-008`). The legacy system suffered from two critical defects:
1. **Hydration Race Conditions (`BR-009`, `RSK-003`, `KPI-003`)**: Direct deep-link visits to `/products/<slug>` frequently flashed false 404 "Product Not Found" errors, terminating ad campaign conversion and degrading Google search indexing.
2. **Translation Leakage (`RSK-005`, Principle VI)**: English interface strings leaked into Arabic views, eroding Egyptian applicant and parent confidence.

This research establishes the architectural decisions, component contracts, and performance boundaries required to deliver a high-velocity, resilient client foundation that satisfies Constitution Principles I, II, and VI.

---

## 2. Research Decisions & Trade-Off Analysis

### Decision 1: React 19.3.1 Client SPA Architecture & Build Tooling
- **Chosen Approach**: Standalone React 19.3.1 + `react-dom` 19.3.1 Single-Page Application (SPA) scaffolded with Vite and TypeScript in strict mode, hosted in a dedicated `frontend/` root directory.
- **Rationale**:
  - Eliminates server-side rendering (SSR) hydration mismatches entirely. The browser receives static HTML, loads pre-bundled JavaScript, and initializes client-side routing and data fetching deterministically.
  - Native integration with Vite provides sub-second Hot Module Replacement (HMR) and optimized Rollup tree-shaking, keeping gzipped JavaScript bundle size well under the 250 KB ceiling (`NFR-001`, `SC-001`).
  - Completely satisfies Constitution Principle II: strict physical/logical separation of frontend and backend servers.
- **Alternatives Considered**:
  - *Next.js 15 Client Components*: Rejected due to unnecessary Node.js server overhead, bundle bloat, and persistent risk of SSR/hydration edge cases.
  - *SvelteKit Static Adapter*: Rejected per `ADR-002`; the project standardized on React 19.3.1 + TypeScript across all client services.

---

### Decision 2: Bidirectional Localization & RTL Layout Engine
- **Chosen Approach**: `react-i18next` combined with `i18next`, synchronizing with React Router path prefixes (`/en/` and `/ar/`), dynamically applying `dir="rtl"` and `lang="ar"` to the `<html>` root, with Tailwind CSS logical properties.
- **Typography & Font Hierarchy**:
  - Arabic typography uses **Cairo** (primary display & headings) and **Almarai** (body copy) with system fallback fonts.
  - English typography uses **Inter** with system sans-serif fallbacks.
  - In compliance with Constitution Principle II and strict platform CSP (`default-src 'self'`), all font packages (`@fontsource/cairo`, `@fontsource/almarai`, `@fontsource/inter`) are self-hosted and bundled locally via `src/index.css`, eliminating external CDN roundtrips and preventing layout shifts (CLS < 0.05).
- **RTL Layout Strategy**:
  - Use Tailwind CSS logical properties (e.g., `ms-`, `me-`, `ps-`, `pe-`, `text-start`, `text-end`, `start-0`, `end-0`) rather than directional physical margins (`ml-`, `mr-`).
  - Dynamic `dir` attribute on `document.documentElement` (`ltr` vs. `rtl`) ensures native flexbox and grid mirroring without redundant CSS classes.
- **Automated i18n Verification Audit (`RSK-005`, `SC-008`)**:
  - An automated Vitest test suite (`tests/unit/i18n-audit.test.ts`) parses translation resource files (`locales/en/translation.json` and `locales/ar/translation.json`).
  - Validates key parity (every key in English must exist in Arabic and vice-versa).
  - Enforces that no Arabic value contains untranslated English placeholder words for interface chrome. Product catalog and category text returned from the DRF backend API is explicitly permitted.
- **Alternatives Considered**:
  - *Custom React Context Localization*: Rejected because `react-i18next` provides mature namespace separation, interpolation, pluralization, and zero-re-render language switching.
  - *CSS Subdomain Isolation (`ar.unigerman.education`)*: Rejected per Constitution Principle II; active language must appear as a path prefix (`/en/` and `/ar/`) on the same domain.

---

### Decision 3: Routing Architecture & False 404 Prevention (`BR-009`)
- **Chosen Approach**: React Router v7 (or v6 in library mode) with root path prefixing:
  - Root route `/` strictly redirects to `/en/` (ignoring browser language per clarification).
  - Language subtrees: `/:lang/` (`/en/` and `/ar/`).
  - Routes:
    - `/:lang`: Catalog Home & Category Filter View.
    - `/:lang/products/:slug`: Product Detail View.
    - `/:lang/not-found`: Dedicated 404 View.
    - `*`: Catch-all redirect to `/:lang/not-found`.
- **Slug Hydration Resilience**:
  - When a visitor deep-links directly to `/en/products/studienkolleg-t-kurs-prep`, Nginx statically serves `index.html` via `try_files $uri $uri/ /index.html;`.
  - The React SPA mounts, resolves the route in client memory, and immediately triggers the TanStack Query hook with an accessible skeleton loader.
  - The API call executes against `/api/v1/products/:slug/`. The UI transitions directly from *loading skeleton* to *success state* without any intermediate 404 flicker.
- **Language Switcher State Preservation**:
  - When the user toggles the language switcher, the current pathname is parsed, swapping `/en/` with `/ar/` (or vice-versa), while preserving the slug and any active category query parameters (`?category=...`).
- **Alternatives Considered**:
  - *Browser Language Sniffing (`navigator.language`)*: Evaluated and explicitly rejected per Clarification Session 2026-11-26. Root URL `/` deterministically opens `/en/` for all visitors to maintain predictable entry semantics.

---

### Decision 4: Server State, Caching & Mandatory Screen States (Principle VI)
- **Chosen Approach**: TanStack Query v5 (`@tanstack/react-query`) with an opinionated `QueryClient`:
  - `staleTime`: 5 minutes (300,000 ms) for catalog products and categories.
  - `gcTime` (garbage collection): 10 minutes (600,000 ms).
  - `refetchOnWindowFocus`: false (prevents unnecessary re-fetches for public static data).
  - `retry`: 2 with exponential backoff for transient network errors.
- **Mandatory 4 Screen States Pattern**:
  - Every view consuming remote data must implement an explicit state machine:
    1. **Loading State**: Accessible skeleton components matching target card/detail geometry with animated pulse (disabled when `prefers-reduced-motion` is active).
    2. **Empty State**: Friendly contextual illustration with clear Arabic/English guidance and a primary CTA ("Show All Services" / "عرض جميع الخدمات").
    3. **Error State**: Resilient card showing a clear connection message ("We couldn't connect to UniGerman servers. Please check your connection.") and an accessible "Retry" button linked to `refetch()`.
    4. **Success State**: Verified rendered components with complete accessibility markup.
  - **Pending State**: Interactive buttons show inline spinners and disable pointer events while mutations or transitions execute.
  - **Partial Failure**: Single product cards that fail image loading or data hydration fall back to default SVG icons without crashing the surrounding grid.
- **Alternatives Considered**:
  - *Redux Toolkit / Zustand*: Rejected because server state caching, pagination, deduplication, and background invalidation are natively solved by TanStack Query without boilerplate reducers.

---

### Decision 5: Catalog Preloading & Client-Side Filtering
- **Chosen Approach**: Single-fetch in-memory preloading for catalog exploration:
  - On catalog mount, the application invokes `GET /api/v1/products/?page_size=100` and `GET /api/v1/categories/`.
  - Since the standardized platform offering consists of exactly 100 products across 11 categories (~50 KB JSON payload), fetching the full set in a single request (or sequentially across pages of 20) allows instant (< 20ms) client-side category filtering in memory.
  - The 11 category pills operate as single-select toggles in React component state. Clicking an active pill resets the filter to show all 100 items.
  - If the initial catalog request encounters an API error, the screen displays the error card with retry instead of rendering an incomplete or partial catalog.
- **Alternatives Considered**:
  - *Server-Side Filtering via Network Requests on Every Pill Click*: Rejected because network roundtrips on mobile 3G/4G connections add 150-400ms latency, whereas in-memory filtering responds in < 5ms with 0 network overhead.

---

### Decision 6: Monetary Value Display & Formatting (Principle I)
- **Chosen Approach**: Dedicated client formatting utility `formatEgpPrice(priceEgp: string, lang: 'en' | 'ar'): string`:
  - Receives exact decimal strings directly from the DRF backend (e.g., `"450.00"`, `"32800.00"`).
  - Splits the string into integer and fractional parts via string manipulation and regular expressions (regex thousands separator: `\B(?=(\d{3})+(?!\d))`).
  - Does NOT convert values into JavaScript IEEE 754 floating-point numbers (`Number(val)` or `parseFloat(val)`).
  - Uses Western Arabic numerals (`0-9`) in both English and Arabic views per Clarification Session 2026-11-26.
  - Appends localized currency suffix: `EGP` in English, `ج.م` in Arabic.
- **Alternatives Considered**:
  - *Intl.NumberFormat with float input*: Rejected because large or precise monetary numbers risk floating-point rounding errors.

---

### Decision 7: Mobile-First Responsive Design & Touch Target Governance
- **Chosen Approach**: Mobile-first Tailwind CSS design system with strict viewport verification:
  - Base layout tested at 375px mobile viewport width (iPhone SE standard).
  - Zero horizontal scrollbar or overflow (`overflow-x-hidden` on app wrapper, strict `max-w-full`).
  - Touch targets for all buttons, category pills, and navigation links measure at least 44 CSS pixels (`min-h-[44px] min-w-[44px]`).
  - Media queries scale up gracefully to 768px (tablet) and 1280px (desktop).
  - Accessibility: visible focus rings (`focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:outline-none`), ARIA labels on icon buttons, and CSS `@media (prefers-reduced-motion: reduce)` rules disabling keyframe transitions.

---

## 3. Technology Stack & Runtime Compatibility

| Layer | Technology | Version | Purpose / Constraint |
|---|---|---|---|
| **Runtime** | Node.js | 26.13.1 LTS ("Lithium") | Build & local test environment per Constitution Stack |
| **Framework** | React & React DOM | 19.3.1 | Core UI foundation (`CMP-001`) |
| **Build Tool** | Vite | 6.x | ESBuild bundler & dev server |
| **Language** | TypeScript | 5.7+ | Strict mode enabled (`strict: true`, `noImplicitAny: true`) |
| **Styling** | Tailwind CSS | 3.4.17 | Mobile-first CSS utility framework with RTL logical properties |
| **Routing** | React Router | 6.28.0 | Declarative client routing with `/en/` and `/ar/` prefixes |
| **Server State** | TanStack Query | 5.60+ | Cache-aside data fetching, refetching, and state machine |
| **Localization** | `react-i18next` & `i18next` | 15.x / 24.x | Bilingual translations with dynamic RTL `dir` toggling |
| **Icons** | Lucide React | Latest | Accessible SVG icons with ARIA labels |
| **Testing** | Vitest & React Testing Library | Latest | Component, hook, and i18n audit unit testing |
| **E2E Testing** | Playwright | Latest | Viewport (375px), RTL, and direct slug routing verification |
| **Web Host** | Nginx | 1.25+ Alpine | Static SPA web server (`CMP-008`) with `try_files` |

---

## 4. Risks & Mitigations

| Risk ID | Risk Description | Impact | Mitigation Strategy |
|---|---|---|---|
| **RSK-003** | Legacy hydration 404 race conditions | High | Discard SSR entirely; use static React 19 Vite SPA where client router renders skeleton while TanStack Query fetches data asynchronously. |
| **RSK-005** | Translation leakage in Arabic views | High | Automated i18n audit in Vitest test suite checking key parity and ensuring 0 English tokens exist in Arabic chrome dictionaries. |
| **NFR-001** | Bundle size exceeding 250 KB gzipped | Medium | Vite tree-shaking, vendor chunk splitting (React, TanStack Query, i18next), and dynamic import for non-critical views. |
| **NFR-002** | Horizontal scroll at 375px mobile viewport | Medium | Mobile-first Tailwind styling with logical padding/margins and strict overflow clamping tested in Vitest/Playwright. |
| **BRL-003** | Floating-point rounding in currency display | High | String-based price formatting utility avoiding `Number()` or `parseFloat()` coercion. |
