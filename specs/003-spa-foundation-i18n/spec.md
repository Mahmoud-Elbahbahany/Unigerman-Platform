# Feature Specification: React 19 Client SPA Foundation, Tailwind CSS & Arabic RTL Localization

**Feature Branch**: `003-spa-foundation-i18n`

**Created**: 2026-11-26

**Status**: Implemented

**Input**: User description: "Docs/Specify-prompts/Specify-03-react-spa-foundation-and-localization.md"

## Clarifications

### Session 2026-11-26

- Q: When the catalog first loads, how should the app obtain every service before the category pills filter them in memory? → A: Preload all 100 standardized services in a single batch query (`page_size=100`) into memory first, then filter that full set on the client with no further requests.
- Q: When someone opens the site at `/`, which language should the app open? → A: `/` always opens `/en/`; the browser language is ignored.
- Q: Which tests must run before every merge, and which stay a manual check before release? → A: Vitest on every change; Playwright is a manual pre-release check only.
- Q: How should an Egyptian pound amount appear in English and in Arabic? → A: Western digits in both languages; label `EGP` in English and `ج.م` in Arabic.
- Q: When the visitor switches language, what should stay the same on screen? → A: Keep the current page and the selected category pill.
- Q: Which English words are allowed to remain visible in Arabic mode? → A: Interface chrome must be Arabic; API product and category text may stay as provided.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Flawless Direct Product Slug Navigation & Hydration Resilience (Priority: P1)

As an Egyptian student clicking a Facebook or Google Ad link to a specific study service, I want the product page to load immediately without ever showing a false "Product Not Found" error so that I can immediately review course details and pricing without disruption.

**Why this priority**: Eliminates the critical legacy SvelteKit hydration race condition on direct `/products/<slug>` routes that caused false 404 blinks, destroyed paid ad conversion, and harmed Google search indexing (`BR-009`, `RSK-003`, `KPI-003`). Direct marketing links are the primary acquisition channel for Egyptian applicants.

**Independent Test**: Load `/en/products/studienkolleg-t-kurs-prep/` directly in a fresh incognito browser tab. Verify that the product data loads cleanly via TanStack Query, rendering the accessible skeleton loader followed by the complete product view with zero 404 blinks, hydration errors, or layout jumping.

**Acceptance Scenarios**:

1. **Given** a direct URL navigation to `/en/products/:slug` or `/ar/products/:slug`, **When** the page loads, **Then** TanStack Query fetches the product details from `/api/v1/products/:slug/`, showing an accessible skeleton loader followed by verified product details in < 1.2s First Contentful Paint.
2. **Given** an active product detail view, **When** rendered, **Then** it displays the localized title, description, category badge, and the API price using Western digits with the label `EGP` in English or `ج.م` in Arabic, without floating-point math, along with the product image or an accessible placeholder.
3. **Given** an unknown or non-existent product slug, **When** navigated to directly, **Then** the UI displays an informative "Service Not Found" error state with an accessible link back to the catalog, avoiding blank screens or uncaught runtime exceptions.
4. **Given** network disconnection, timeout, or backend 502/503 during fetch, **When** the request fails, **Then** an error message ("We couldn't connect to UniGerman servers. Please check your connection.") is displayed with a functional "Try Again" retry button.

---

### User Story 2 - Arabic RTL Bidirectional Localization & Layout Mirroring (Priority: P1)

As an Egyptian parent or student browsing in Arabic, I want the layout, typography, navigation, and interface text to mirror right-to-left, with Arabic interface chrome, so that I can understand the service terms clearly and trust the platform. Product and category wording still comes from the catalog API.

**Why this priority**: Core market requirement for Egyptian domestic users (`BR-001`, `FR-004`, Constitution Principle VI). Parents (such as Dr. Mona) and students (such as Karim) require Arabic interface chrome. Untranslated English chrome (`RSK-005`) destroys institutional credibility.

**Independent Test**: Open a product page in `/en/` with a category pill selected on the catalog, then switch to Arabic. Verify that the same product slug and the same category pill remain, the URL prefix becomes `/ar/`, `document.documentElement.dir` becomes `rtl`, `document.documentElement.lang` becomes `ar`, Arabic typography (Cairo/Almarai) applies, navigation mirrors, and every interface chrome string (navigation, buttons, status, and errors) is Arabic. Product and category text from the API may remain as provided, including German academic terms.

**Acceptance Scenarios**:

1. **Given** the user is on a product page or a filtered catalog, **When** they click the language switch to "العربية", **Then** the same path and selected category pill remain, only the prefix changes to `/ar/`, the HTML document direction updates to `rtl`, `lang` updates to `ar`, and the layout mirrors.
2. **Given** Arabic mode (`/ar/`), **When** viewing navigation, footer, buttons, empty/error/loading messages, and other interface chrome, **Then** those strings are Arabic. Product titles, descriptions, and category names from the API stay as the API sent them.
3. **Given** viewport width tested at 375px in both LTR and RTL modes, **When** scrolling vertically, **Then** there is strictly zero horizontal scrollbar or element overflow (0px horizontal overflow).
4. **Given** any visitor, including one whose browser language is Arabic, French, or German, **When** they open `/`, **Then** the app opens English at `/en/` and does not read the browser language.

---

### User Story 3 - Instant Client-Side Category Filtering & Mandatory Screen States (Priority: P2)

As a prospective student exploring study options, I want to filter educational services by category pills instantly with explicit visual states so that I can isolate language courses or visa packages without waiting for full page reloads or encountering unresponsive screens.

**Why this priority**: Maximizes catalog exploration speed and mobile usability across 100 standardized services across 11 categories (`FR-002`, `FR-003`). Instant client-side filtering (< 20ms) keeps mobile users engaged.

**Independent Test**: Open the catalog and verify that all 100 standardized services preload in memory (`page_size=100`). Click the "Visa & Bureaucracy" category pill. Verify that the grid filters that in-memory set in < 20ms with no further catalog requests. Toggle the active pill off and verify every loaded service reappears. Verify loading, empty, error with retry, and success.

**Acceptance Scenarios**:

1. **Given** the catalog has preloaded the full active catalog (100 services) into memory, **When** the user clicks a category pill, **Then** the view filters that full set in client memory (< 20ms) without triggering further catalog requests.
2. **Given** an active category filter, **When** the user clicks the active pill again, **Then** the filter resets to show all products.
3. **Given** a category filter that results in zero matching products, **When** selected, **Then** an informative *empty* state is shown with a clear explanation and a "Show All Services" button.
4. **Given** any screen fetching data, **When** data is in transit, **Then** an accessible skeleton loader is displayed with minimum touch targets >= 44 CSS pixels and no layout shift.
5. **Given** an actionable button, **When** clicked, **Then** a pending state is reflected with disabled input and a progress indicator without freezing the interface.
6. **Given** a single catalog card failing to render or missing an image, When displayed in the grid, **Then** the rest of the grid renders successfully (partial failure resilience) with a placeholder image without crashing the full screen.

---

### Edge Cases

- **Backend API Outage / 502 Bad Gateway / Network Disconnection**: If Nginx or the backend DRF API fails to respond or is offline, TanStack Query catches the error and displays a user-friendly error card ("We couldn't connect to UniGerman servers. Please check your connection.") with an accessible "Retry" action rather than throwing unhandled client exceptions or blanking the page.
- **Root and browser language**: Opening `/` always resolves to `/en/`. The browser language, including Arabic, is ignored.
- **Catalog page failure**: If any page of the catalog list fails, the catalog shows the connection error with retry and does not filter a partial set.
- **Unsupported Browser Locale Fallback**: A French or German browser locale on `/` still opens English (`/en/`).
- **Direct Deep-Link Navigation to Non-Existent or Inactive Slug**: A direct URL request to `/en/products/invalid-slug` catches the API 404 response and displays a dedicated "Service Not Found" state with an accessible link back to the catalog.
- **Long Text & German Academic Term Overflow**: Long product titles and German compound nouns (e.g., `Studienkolleg-Schwerpunktkurs`, `Aufenthaltserlaubnis`) must wrap cleanly or use word-break rules without breaking card grid alignment or causing horizontal scrolling at 375px.
- **Rapid Category Pill Toggling / Race Conditions**: Purely synchronous client-side filtering on cached TanStack Query data prevents asynchronous race conditions during rapid user clicks.
- **Missing or Broken Product Image**: Product cards gracefully render an accessible SVG placeholder/fallback with appropriate alt text when `hasImage: false` or image streaming fails.
- **Reduced Motion Preference**: UI transitions, skeleton animations, and visual shifts strictly honor `prefers-reduced-motion: reduce` by replacing animations with instant state transitions.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST provide a modern, decoupled React 19.3.1 + `react-dom` Single-Page Application (SPA) built with Vite and TypeScript in strict mode, served statically via Nginx (`CMP-001`, `CMP-008`) conforming to Constitution Principle II.
- **FR-002**: System MUST implement dual-language localization (English and Arabic RTL) using `react-i18next` for interface chrome: buttons, navigation, status, empty, error, and loading strings. Product and category text from the catalog API is shown as returned, including German academic terms.
- **FR-003**: System MUST dynamically toggle the document layout direction (`dir="rtl"` vs. `dir="ltr"` on `<html>`), language attribute (`lang="ar"` vs. `lang="en"`), and mirror flex/grid structures with Cairo/Almarai Arabic typography when switching languages.
- **FR-004**: System MUST provide an in-app language switcher that changes only the URL language prefix (`/en/...` or `/ar/...`), keeps the current path and the selected category pill, and MUST open `/` at `/en/` without reading the browser language.
- **FR-005**: System MUST provide client-side routing via React Router with language-prefixed routes, ensuring direct navigation to `/products/:slug` fetches data via TanStack Query with zero hydration race conditions and zero false 404 blinks (`BR-009`).
- **FR-006**: System MUST integrate TanStack Query (v5) configured with a 5-minute stale time and cache retention for catalog and category datasets.
- **FR-007**: System MUST implement mandatory 4 screen states for every data-fetching view: *loading* (accessible skeleton loader), *empty* (helpful illustration and action), *error* (plain explanatory message with a retry button), and *success* (rendered content) per Constitution Principle VI.
- **FR-008**: System MUST implement *pending* state on actionable controls (disabled + progress feedback) and *partial failure* resilience preventing single-item failures from crashing entire screens.
- **FR-009**: System MUST preload the full catalog of educational services into memory on initial catalog discovery visit (single batch query `page_size=100`). Category pills then single-select filter that full set in < 20ms with no further catalog requests, and toggling the active pill shows the full loaded set again. A network failure MUST show the catalog error state with retry instead of a partial catalog.
- **FR-010**: System MUST display monetary amounts from the API decimal string with Western digits in both languages and MUST NOT use JavaScript floating-point arithmetic. The currency label is `EGP` in English and `ج.م` in Arabic.
- **FR-011**: System MUST enforce a mobile-first responsive design system using Tailwind CSS tested at 375px, 768px, and 1280px viewports with strictly zero horizontal scroll (0px overflow) per `NFR-002`.
- **FR-012**: System MUST enforce a minimum touch target size of 44 CSS pixels for all interactive buttons, links, and category pills per Constitution Principle VI.
- **FR-013**: System MUST comply with accessibility standards including visible focus rings, ARIA labels for icon-only buttons, visible labels for form inputs, and adherence to `prefers-reduced-motion`.
- **FR-014**: System MUST include an automated i18n audit that fails when Arabic mode shows untranslated English interface chrome (`RSK-005`). The audit MUST allow product and category strings returned by the API.
- **FR-015**: System MUST run Vitest unit tests for components and localization on every change. Playwright coverage of direct slug routing, RTL mirroring, 375px overflow, and the four screen states is a manual check before release and is not a required automated merge job.

### Key Entities *(include if feature involves data)*

- **LocaleConfiguration**: Represents the active language state (`en` or `ar`), defining text direction (`ltr` or `rtl`), HTML `lang` code, display name, and font family hierarchy (Inter for English, Cairo/Almarai for Arabic).
- **CategoryPill**: Represents a client-side filter item corresponding to one of the 11 catalog categories (`id`, `nameEn`, `nameAr`, `sortOrder`, `isActive`).
- **ProductCardView**: Client-side projection of an educational service (`id`, `slug`, localized title, localized description, `priceEgp` decimal string, `hasImage`, `categoryId`, image URL).
- **ScreenState**: Explicit UI state enum governing data views (`loading`, `empty`, `error`, `success`, `pending`, `partialFailure`).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Initial gzipped JavaScript bundle size remains under 250 KB (`NFR-001`).
- **SC-002**: First Contentful Paint (FCP) achieved in under 1.2s on mobile connections (`NFR-001`).
- **SC-003**: 100 consecutive direct URL navigations to `/en/products/:slug` and `/ar/products/:slug` yield 0 hydration errors, 0 blank screens, and 0 false 404 blinks (100% success rate, `BR-009`, `KPI-003`).
- **SC-004**: Mobile Lighthouse Performance and Accessibility scores both exceed 90 (`KPI-005`).
- **SC-005**: Viewport audits at 375px, 768px, and 1280px confirm 0px horizontal scroll overflow in both English LTR and Arabic RTL modes (`NFR-002`).
- **SC-006**: Client-side category filtering updates the visible product grid in under 20 milliseconds without triggering network requests.
- **SC-007**: Language switching between English and Arabic completes with a full bidirectional layout flip in under 100 milliseconds without a page reload, and the current path and selected category pill remain.
- **SC-008**: 100% of interface chrome in Arabic mode passes the automated localization audit with zero untranslated English chrome tokens (`RSK-005`). API product and category text is excluded from that audit.
- **SC-009**: 100% of interactive controls and touch targets measure at least 44 CSS pixels in height and width on touch viewports.
- **SC-010**: Displayed prices use Western digits in both languages, with the label `EGP` in English and `ج.م` in Arabic, matching the API decimal string.

## Assumptions

- The backend catalog API endpoints (`GET /api/v1/products/`, `GET /api/v1/products/{slug}/`, `GET /api/v1/products/{slug}/image/`, `GET /api/v1/categories/`) implemented in Step 02 are operational and adhere to `contracts/catalog-api.json`.
- The frontend and backend run as distinct servers per Constitution Principle II; the frontend is statically hosted via Nginx (`CMP-008`).
- Browser compatibility targets modern evergreen browsers (current and previous major versions of Chrome, Firefox, Safari, and Edge) supporting ES2022+ and CSS flex/grid.
- Root path `/` always opens `/en/`. The browser language is ignored.
- Shopping cart actions, user authentication, and checkout forms are handled in subsequent feature increments (Specify-04, Specify-05, Specify-07).
- Vitest runs on every change. Playwright is a manual pre-release check and is not a required automated merge job. Neither check may depend on a paid subscription.
