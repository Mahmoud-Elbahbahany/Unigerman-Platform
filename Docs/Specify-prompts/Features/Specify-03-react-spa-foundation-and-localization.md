# Feature Specification Prompt: React 19 Client SPA Foundation, Tailwind CSS & Arabic RTL Localization

> **Prompt File:** `Docs/Specify-prompts/Specify-03-react-spa-foundation-and-localization.md`  
> **Execution Order:** Step 03 of 10  
> **Suggested Branch Name:** `003-spa-foundation-i18n`  
> **Target Feature Directory:** `specs/003-spa-foundation-i18n`  
> **Prerequisites:** Step 02 (`specs/002-catalog-engine`)  
> **Primary Components:** `CMP-001` (React 19 Client SPA), `CMP-008` (Nginx Static SPA Host)  
> **Primary Requirements & References:** `BR-001`, `BR-009`, `FR-002`, `FR-003`, `FR-004`, `NFR-001`, `NFR-002`, `RSK-003`, `RSK-005`, `KPI-003`, `KPI-005`, Constitution Principles II, VI

---

## Speckit execution contract

Pass this entire file as the only argument to one `/speckit-specify` invocation. Do not invoke `/speckit-specify` again from inside this file.

- `SPECIFY_FEATURE_DIRECTORY` is the **Target Feature Directory** in the header above. Create `spec.md` only there.
- `GIT_BRANCH_NAME` is the **Suggested Branch Name** in the header above.
- Fill `.specify/templates/spec-template.md` in order: user stories (priority, why, independent test, Given/When/Then), edge cases, functional requirements, key entities, success criteria, assumptions.
- Keep the constitution and the analysis bindings in this file. They are decided requirements, not optional implementation notes.
- Emit `[NEEDS CLARIFICATION: ...]` only for the items listed under **Open clarifications** below. If that list says none, emit zero markers and do not stop to ask.

### Open clarifications

- None. Do not add clarification markers.

---

## Feature Description & Context ($ARGUMENTS)

### 1. Business Context & Strategic Purpose
The previous legacy system suffered from critical SvelteKit SSR hydration race conditions where direct visits to `/products/<slug>` frequently displayed false 404 "Product Not Found" errors, destroying paid ad traffic and Google search indexing. Furthermore, English translation leakage in Arabic views damaged student and parent trust. The modernized frontend must be a decoupled **React 19.3.1 + Vite SPA** served statically via Nginx. It must offer seamless client routing, TanStack Query caching, and native bidirectional English/Arabic RTL mirroring designed mobile-first for Egyptian mobile users (tested at 375px width).

### 2. Detailed Scope
- **In Scope:**
  - React 19.3.1 + `react-dom` 19.3.1 scaffolding using Vite with TypeScript in strict mode.
  - Mobile-first Tailwind CSS design system tested at 375px viewport with strictly zero horizontal scroll and touch targets >= 44 CSS pixels.
  - Localization with `react-i18next`:
    - Synchronized English (`en`) and Arabic (`ar`) translation resource files covering all UI components, buttons, navigation links, and error states.
    - Bidirectional layout flipping: `dir="rtl"` dynamically applied to `<html>` with Arabic typography (Cairo/Almarai) and mirrored flex/grid structures.
    - Persistent in-app language switcher, synchronizing with the URL path prefix (`/en/...` and `/ar/...`). Default language: English.
  - TanStack Query (v5) integration:
    - Global query client configuration with sensible stale time (e.g. 5 minutes) and cache time.
    - Mandatory 4 screen states for every data-fetching view: *loading* (accessible skeleton loader), *empty* (helpful illustration and action), *error* (plain explanatory message with a retry button), and *success* (rendered content).
    - Handling of *pending* states on actionable buttons and *partial failure* without crashing the full screen.
  - Product Catalog View and Instant Category Filtering:
    - 11 category pills allowing single-select instant client-side filtering (< 20ms).
    - Direct slug routing (`/products/:slug`) prefetching data without race conditions or false 404 screens.
- **Analysis binding (must survive into spec.md):**
  - Sources: `BRD.md` §6 personas and §6.3 journey, `RSK-003`, `RSK-005`, `BR-009`, `ADR-002`, `NFR-001`, `NFR-002`.
  - Primary actors: Karim (mobile-first student) and Dr. Mona (parent on a laptop or phone). The legacy failure was a SvelteKit hydration 404 on `/products/<slug>` and Arabic strings leaking English or literal translations such as `إنشاء النظام`.
  - `BR-009` is satisfied by this SPA plus the Specify-02 API: a direct visit to `/en/products/<slug>` and `/ar/products/<slug>` returns HTTP 200 and shows the product after TanStack Query settles, with loading, empty, error, and success states. Do not reintroduce SvelteKit SSR. The `RSK-003` mitigation in the BRD (SvelteKit `+page.server.ts`) is superseded by `ADR-002`.
  - `RSK-005`: an i18n audit must fail the build if an Arabic screen still shows an untranslated catalog or chrome string.
  - Targets: FCP under 1.2s, gzipped JS under 250 KB, zero horizontal scroll at 375px, and the same at 768px and 1280px.
- **Out of Scope:**
  - Shopping cart quantity and checkout actions (handled in Step 04 and Step 07).
  - Student authentication forms (handled in Step 05).

---

## User Scenarios & Acceptance Criteria

### User Story 1 — Flawless Direct Product Slug Navigation (Priority: P1)
As an Egyptian student clicking a Facebook or Google Ad link to a specific study service, I want the product page to load immediately without ever showing a false "Product Not Found" error.

**Independent Test:**
Load `/en/products/studienkolleg-t-kurs-prep/` directly in a fresh incognito browser tab. Verify that the product data loads cleanly via TanStack Query, rendering the skeleton loader followed by the complete product view with zero 404 blinks.

**Acceptance Scenarios:**
1. **Given** a direct URL navigation to `/en/products/:slug`, **When** the page loads, **Then** TanStack Query fetches the product details from `/api/v1/products/:slug/`, showing a skeleton loader followed by the verified product details in < 1.2s.
2. **Given** a non-existent slug, **When** navigated to, **Then** the UI displays an informative "Service Not Found" error state with a link back to the catalog.
3. **Given** network disconnection during fetch, **When** the request fails, **Then** an error message is displayed with a functional "Try Again" button.

---

### User Story 2 — Arabic RTL Bidirectional Localization (Priority: P1)
As an Egyptian parent browsing in Arabic, I want the entire website layout, navigation, and text to mirror right-to-left naturally with zero English leakage, so that I can understand the service terms clearly.

**Independent Test:**
Click the language switch from English to Arabic. Verify that `document.documentElement.dir` updates to `rtl`, Arabic fonts load, navigation bars mirror, cards align right-to-left, and all strings are rendered in fluent Arabic.

**Acceptance Scenarios:**
1. **Given** the user is on any page, **When** they click "العربية", **Then** the URL updates to `/ar/...`, the HTML document direction updates to `rtl`, and all UI elements mirror seamlessly.
2. **Given** Arabic mode, **When** viewing catalog cards and category pills, **Then** 100% of visible labels, categories, and buttons are in Arabic without English leakage.
3. **Given** viewport width tested at 375px in both LTR and RTL modes, **When** scrolling vertically, **Then** there is zero horizontal scrollbar or element overflow.

---

### User Story 3 — Instant Client-Side Category Filtering (Priority: P2)
As a prospective student exploring study options, I want to filter the 100 services by category pills instantly so that I can isolate language courses or visa packages without waiting for full page reloads.

**Independent Test:**
Navigate to the catalog. Click the "Visa & Bureaucracy" category pill. Verify that the product grid updates in client memory in < 20ms, displaying only relevant items. Toggle the pill off and verify all 100 products reappear.

**Acceptance Scenarios:**
1. **Given** the catalog grid with all products loaded, **When** the user clicks a category pill, **Then** the view filters the products instantly without triggering network requests.
2. **Given** an active category filter, **When** the user clicks the active pill again, **Then** the filter resets and all products are displayed.
3. **Given** a category with zero matching products, **When** selected, **Then** an informative *empty* state is shown with a "Show All Services" CTA.

---

## Requirements & Business Rules

### Functional & Technical Requirements
- **FR-002:** React SPA renders catalog using TanStack Query, providing explicit *loading*, *empty*, *error*, and *success* states for every screen.
- **FR-003:** Catalog UI provides single-select category filtering across 11 pills, resetting to all products when active pill is toggled.
- **FR-004:** Comprehensive dual-language localization (EN/AR RTL) using `react-i18next` and Tailwind CSS, mobile-first at 375px with zero horizontal scroll.
- **BR-009:** Eliminate hydration race conditions on direct `/products/<slug>` routes.
- **NFR-001 (Performance):** First Contentful Paint (FCP) < 1.2s; Gzipped initial JavaScript bundle < 250 KB.
- **NFR-002 (Mobile-First):** Responsive layout with zero horizontal overflow at 375px width.
- **KPI-003:** SPA direct URL loading error rate reduced to 0.00%.
- **KPI-005:** Mobile Lighthouse performance score >= 90.
- **NFR-005:** Vitest covers component and localization units. Playwright covers 375px overflow, `/en/` and `/ar/` routing, and the four TanStack Query screen states. Both run in the Specify-01 CI gate.

### Constitutional Constraints (Constitution v1.6.0)
- **Principle II:** Standalone React 19.3.1 + Vite SPA in TypeScript strict mode. Node.js 26.13.1 LTS ("Lithium"). Same-site through Nginx (`/` for SPA, `/api/` for DRF). React Router with `/en/` and `/ar/` language prefixes. When API is down, show error state with retry.
- **Principle VI:** Bilingual English and Arabic shipped together in v1 via `react-i18next`. RTL bidirectional layout mirroring. Mobile-first at 375px. Mandatory 4 screen states plus pending and partial failure. Touch targets >= 44 CSS pixels. Respect `prefers-reduced-motion`.

---

## Edge Cases & Error Handling
1. **API Outage / 502 Bad Gateway:** If Nginx or Django fails to respond, TanStack Query catches the error and displays a user-friendly error card ("We couldn't connect to UniGerman servers. Please check your connection.") with an accessible "Retry" button.
2. **Unsupported Browser Locale:** If a visitor arrives with a non-EN/AR browser locale (e.g. French), the application safely defaults to English (`en`).
3. **Long Text Overflow:** Product titles or German academic terms exceeding 3 lines must wrap cleanly without breaking card grid alignment or clipping text.

---

## Success Criteria & Measurable Outcomes
- **SC-001:** Initial gzipped JavaScript bundle size stays under 250 KB.
- **SC-002:** Mobile Lighthouse Performance and Accessibility scores both exceed 90.
- **SC-003:** 100 consecutive direct URL loads of `/en/products/:slug` yield 0 hydration errors (100% success rate).
- **SC-004:** Viewport audits at 375px, 768px, and 1280px confirm 0px horizontal scroll overflow in both English and Arabic RTL.
