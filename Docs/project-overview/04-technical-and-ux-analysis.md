# 04 — Technical Architecture, UX Findings & Audit Observations

This document provides a comprehensive technical audit of `https://unigerman.education/`, analyzing its frontend framework, backend integrations, e-commerce mechanics, UX patterns, and observed anomalies.

---

## 1. Technical Stack Architecture

```text
┌─────────────────────────────────────────────────────────────┐
│                    Client Browser (Chrome)                  │
│                                                             │
│   SvelteKit Client Router & Stores (UnoCSS + Cairo Font)    │
│   ├── Client-side i18n & RTL Switcher (EN ↔ AR)             │
│   ├── Scroll-triggered Animations (.reveal / ScrollReveal)   │
│   └── In-Memory / Local Storage Shopping Cart               │
└──────────────┬──────────────────────────────┬───────────────┘
               │                              │
       REST / Batch RPC APIs             Media Assets
               │                              │
               ▼                              ▼
┌──────────────────────────────┐ ┌────────────────────────────┐
│      SvelteKit Backend       │ │    PocketBase CMS / DB     │
│   - /api/get_products        │ │   - /pb/api/files/products │
│   - /api/refresh             │ │     /<recordId>/<filename> │
│   - Auth & Order Processing  │ │                            │
└──────────────────────────────┘ └────────────────────────────┘
```

### 1.1 Frontend Framework & Build System
- **Framework:** **SvelteKit** (v1 / v2 modern deployment).
  - Detected via client-side bundles: `/_app/immutable/entry/app.*.js` and `/_app/immutable/nodes/...`.
  - Employs single-page application (SPA) client-side navigation with prefetching.
- **Styling & CSS Engine:** **UnoCSS** (Scoped global CSS: `unocss-svelte-scoped-global.*.css`).
  - Zero-runtime utility classes enabling instant directional mirroring (LTR ↔ RTL) upon toggling Arabic.
- **Typography:** **Google Fonts — Cairo** (weights: `300`, `400`, `600`, `700`).
  - Excellent support for Arabic typography while maintaining high legibility for Latin text.
- **Animation System:** `ScrollReveal.css` and custom Svelte `.reveal` observer directives.

### 1.2 Backend, APIs & Asset Storage
- **Catalog & Media Storage:** **PocketBase**.
  - Product media URLs follow the standard PocketBase pattern:  
    `/pb/api/files/products/<recordId>/<filename>`
- **API Contracts:** Batch RPC endpoints:
  - `GET /api/get_products?batch=1&input=%7B%7D`: Loads all 100 products, descriptions, prices, categories, and slugs in one compressed JSON payload.
  - `POST /api/refresh?batch=1`: Handles JWT session refresh and authentication validation.

---

## 2. In-Depth UX & Behavioral Audit Findings

### 2.1 Services Page Scroll-Reveal Behavior (`/services`)
- **Initial Observation:** Section `04 — Agricultural Investment Services` (`#agriculture`) appeared empty in DOM dumps when inspected without scrolling.
- **Root Cause Verified:** Sections `02` through `05` are wrapped in Svelte `.reveal` intersection-observer directives. Their internal content is dynamically injected or made visible only when scrolled into the active viewport.
- **Verified Content:** Once scrolled, Section `04` contains full text across both desktop and mobile viewports:
  - Heading: `04 — Agricultural Investment Services`
  - Offerings: *Buying Agricultural Land*, *Land Reclamation*, and *Agricultural Project Management*.
- **Recommendation:** Ensure initial SSR markup includes static fallback content or minimum container dimensions to prevent layout shifts (CLS) as content animates into view.

### 2.2 SvelteKit SSR Hydration Failure on Direct Product URLs
- **Observation:** Direct browser navigation (`page.goto`) to certain product URLs (e.g., `/products/academic-cv-creation` or `/products/german-proficiency-assessment`) returned HTTP 200 with page title `Product Not Found | UniGerman` and a blank `"Not Found"` container. However, navigating to the exact same page by clicking the card from `/products` loaded properly.
- **Root Cause:** A race condition or client-only lookup in the SvelteKit `load()` function where the product store has not yet completed `/api/get_products` before rendering the slug route.
- **Impact:** Critical SEO and user-acquisition issue. External links from Google, social media, or marketing campaigns can show a false "Not Found" error to incoming visitors.
- **Recommendation:** Implement robust SvelteKit server-side loading in `+page.server.ts` or `+page.ts` that queries PocketBase on the server and returns the product data directly in SSR HTML.

### 2.3 Default Pre-Populated Cart Item
- **Observation:** On a completely fresh browser session with no prior cookies or local storage, navigating to `/create-order` or viewing the header cart badge revealed that **1 item** was already in the cart: *German Proficiency Assessment* (`EGP 650.00`).
- **Impact:** Unexpected friction for users who intended to purchase a different service. If a user clicks `Enroll Now` on another course, their cart total immediately includes the unintended EGP 650.00 item.
- **Recommendation:** Initialize empty browser sessions with an empty cart (`items = []`), only adding products when the user explicitly triggers `Enroll Now`.

### 2.4 Cart & Checkout Management Deficiencies (`/create-order`)
- **Observation:**
  - On `/create-order`, the Order Summary shows line items with `Qty: 1` as static text.
  - There are **no removal buttons** (no trash icon / "Remove" link) and **no quantity adjustment controls** on the checkout page itself. (Quantity steppers only exist on the individual `/products/<slug>` pages).
  - Pre-checked consent checkbox: *"I agree to the Terms and Refund Policy"* is checked by default upon arrival.
- **Recommendation:**
  1. Add an inline `Remove` button next to each line item in the Order Summary.
  2. Set the Terms & Refund Policy checkbox to unchecked by default, ensuring affirmative user consent.

### 2.5 Localization Quirks & Mixed-Language Leakage
- **Footer Translation Error:** In Arabic mode, the footer link for *"Create Order"* is translated as **`إنشاء النظام`** ("Create System") instead of `إنشاء طلب`.
- **English Strings in Arabic Mode:**
  - Homepage Success Story author names (`Ahmed Hassan`, `Sarah Mohamed`) and professional roles (`Doctor`, `Engineer`, `Student`) remain in English.
  - `/partnerships` University 8-step roadmap keeps English prefixes (`Step 1:`, `Step 2:`, etc.).
  - `/create-order` retains `SSL Encrypted` and `Qty: 1`.
  - `/contact` retains English subheadings (`Email`, `Phone`, `Address`) and English address text for both Cairo branches.
- **Recommendation:** Audit the i18n dictionary to ensure complete translation coverage across all components.

### 2.6 Missing SEO & User Recovery Assets
- **Missing `/forgot-password`:** The `/login` page provides a link to `/register`, but no recovery option for forgotten passwords. Visiting `/forgot-password` yields a 404 error page.
- **Missing `/robots.txt` & `/sitemap.xml`:** Both return 404 error pages, preventing search engine crawlers from indexing the 100+ valuable service and course pages.
- **No Payment Gateway UI:** On `/create-order`, clicking `Pay Now` does not present recognizable Egyptian payment gateways (e.g., Paymob, Fawry, Vodafone Cash, or credit card inputs).

---

## 3. High-Level User Journey Diagram

```mermaid
flowchart TD
    A["Landing Page (/)"] --> B["Explore Courses (/products)"]
    A --> C["Services (/services#study)"]
    A --> D["Partnerships Program (/partnerships)"]
    A --> E["Contact Us (/contact)"]

    B --> F["Product Detail (/products/:slug)"]
    F --> G["Click 'Enroll Now' (Reveals Quantity Stepper)"]
    G --> H["Checkout (/create-order)"]

    H --> I["Step 1: Student Information"]
    I --> J["Step 2: Billing Address"]
    J --> K["Consent & 'Pay Now'"]

    D --> L["Switch Schools / Universities Tabs"]
    L --> M["Review 8-Step German Faculty Blueprint"]
    M --> E

    A --> N["Student Login (/login)"]
    N --> O["Protected Student Profile (/profile)"]
```

---

## 4. Key Strengths of the Platform

1. **Transparent E-Commerce Pricing:** Packaging 100 discrete educational relocation services into transparent, self-contained products with upfront EGP pricing sets UniGerman apart from traditional agencies that obscure costs behind lengthy sales calls.
2. **Authoritative Institutional Standing:** Serving as the official partner of MCI in Egypt and providing an 8-step blueprint for founding German Faculties provides unmatched academic credibility.
3. **Responsive Dual-Language Design:** UnoCSS enables instant, smooth transitions between English LTR and Arabic RTL layouts utilizing the Cairo typeface for optimal readability.
