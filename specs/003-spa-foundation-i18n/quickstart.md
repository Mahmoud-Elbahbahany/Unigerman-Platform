# Quickstart Validation Guide: React 19 Client SPA Foundation & Localization

**Feature**: `003-spa-foundation-i18n`  
**Date**: 2026-11-26  
**Status**: Ready for Validation  
**References**: [spec.md](spec.md) | [data-model.md](data-model.md) | [contracts/](contracts/)

---

## 1. Prerequisites & Environment Setup

Ensure the local environment satisfies the runtime requirements specified in the project constitution:
- **Node.js**: `v26.13.1` LTS ("Lithium") (or compatible Node 20+)
- **Package Manager**: `npm` v10+
- **Backend API**: Running via Docker Compose (`docker compose up -d`) on port 8000 or via Nginx gateway on port 80. Database must be seeded with 100 products (`docker compose exec django python manage.py seed_catalog`).

### 1.1 Frontend Scaffolding & Dependency Installation

```bash
# Navigate to repository root
cd "/run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance Projects/unigerman-Platform"

# Navigate to frontend project directory (created in implementation)
cd frontend

# Install dependencies
npm install
```

---

## 2. Running Local Development Server

```bash
# Start Vite development server with proxy forwarding /api to http://localhost:8000
npm run dev
```

The SPA will be available locally at `http://localhost:5173/`.

---

## 3. End-to-End Validation Scenarios

### Scenario 1: Flawless Direct Product Slug Navigation & Hydration Resilience (`BR-009`, `KPI-003`)
1. Open a fresh incognito browser tab.
2. Directly enter the URL: `http://localhost:5173/en/products/studienkolleg-t-kurs-prep`.
3. **Expected Outcome**:
   - The browser loads `index.html` without intermediate server 404 or SSR errors.
   - An accessible skeleton loader is displayed with zero layout shift.
   - TanStack Query fetches the product details from `/api/v1/products/studienkolleg-t-kurs-prep/`.
   - The verified product details, EGP price formatted with Western numerals (`EGP`), and syllabus are displayed in < 1.2s.
   - Zero 404 blinks or hydration error warnings appear in the browser developer console.

### Scenario 2: Bidirectional Arabic RTL Localization & Language Toggle (Principle VI, `RSK-005`)
1. On the product page (`/en/products/studienkolleg-t-kurs-prep`), click the in-app language switcher ("العربية").
2. **Expected Outcome**:
   - The URL immediately updates to `/ar/products/studienkolleg-t-kurs-prep` without full page reload.
   - `document.documentElement.dir` updates to `rtl`.
   - `document.documentElement.lang` updates to `ar`.
   - Self-hosted font **Cairo** applies to headings and **Almarai** applies to body text.
   - Navigation bars, card elements, and flex/grid layouts mirror right-to-left.
   - 100% of interface chrome strings (navigation, footer, buttons, error messages) render in Arabic with zero English tokens.
   - The price displays in Western numerals with the currency label `ج.م`.

### Scenario 3: Instant Client-Side Category Filtering (< 20ms) (`FR-003`, `FR-009`)
1. Navigate to the catalog home view: `http://localhost:5173/en/`.
2. Inspect the Network tab in developer tools.
3. Click the "Visa & Bureaucracy" category pill.
4. **Expected Outcome**:
   - The product grid updates in client memory in < 20ms, displaying only items matching the category.
   - **Zero** additional HTTP requests are triggered in the Network tab.
5. Click the active "Visa & Bureaucracy" pill again.
6. **Expected Outcome**:
   - The filter resets and all 100 products reappear instantly in client memory.

### Scenario 4: Mandatory Screen States & Resilience (Principle VI)
1. **Empty State**: Select a category pill with no matching products (or simulate via test stub).
   - *Expected*: Accessible illustration, descriptive text, and a functional "Show All Services" button.
2. **Error State & Retry**: Simulate backend unavailability (stop Django or toggle offline mode).
   - *Expected*: Error card displays ("We couldn't connect to UniGerman servers. Please check your connection.") with an accessible "Try Again" button.
   - Restore connection and click "Try Again": the view recovers to the *success state*.
3. **Pending State**: Trigger an actionable button.
   - *Expected*: Button displays inline spinner and disables pointer events without page freeze.
4. **Partial Failure**: A product with a broken or missing image (`hasImage: false`).
   - *Expected*: Card renders an accessible default SVG icon without collapsing the surrounding grid.

### Scenario 5: Mobile Viewport 375px Horizontal Scroll Audit (`NFR-002`)
1. In Chrome DevTools, open Device Mode and set viewport to iPhone SE (375px width).
2. Test both `/en/` and `/ar/` views while scrolling vertically from top to bottom.
3. Execute in the DevTools console:
   ```javascript
   document.documentElement.scrollWidth > window.innerWidth
   ```
4. **Expected Outcome**: Evaluates to `false` (0px horizontal overflow). Touch targets for category pills and buttons exceed 44 CSS pixels.

---

## 4. Automated Test Execution

### 4.1 Unit & Component Tests (Vitest)
```bash
# Run Vitest unit tests in watch-free CI mode
npm run test:run

# Run automated i18n key parity & Arabic purity audit
npm run test:i18n
```

### 4.2 Playwright Verification (Pre-Release Gate)
```bash
# Execute end-to-end browser verification suite
npx playwright test
```
