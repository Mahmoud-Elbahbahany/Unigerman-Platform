# Quickstart & Feature Verification Guide: Dynamic Client Shopping Cart

**Branch**: `004-dynamic-cart` | **Date**: 2026-11-27 | **Spec**: [spec.md](spec.md)

---

## Overview

This guide provides concrete, reproducible validation scenarios proving the dynamic client shopping cart meets all functional requirements, business rules, and constitutional constraints without technical drift.

---

## 1. Prerequisites & Environment Setup

Verify Node.js and dependencies are installed in `frontend/`:

```bash
cd frontend
node -v # Expected: v26.13.1 LTS ("Lithium") or compatible v20+
npm test:run
```

Ensure the frontend development server starts cleanly:

```bash
npm run dev
# Expected: Vite dev server running at http://localhost:5173/
```

---

## 2. Automated Test Execution

Run the complete Vitest test suite covering empty-session initialization, quantity stepping, exact decimal math, storage recovery, and multi-tab synchronization:

```bash
cd frontend
npm run test:run
```

### Key Automated Verification Suites

| Test Suite | File Path | Focus & Acceptance Target |
|:---|:---|:---|
| **Cart Store & Logic** | `frontend/tests/unit/cartStore.test.ts` | Clean `[]` init, stepping 1-10 bounds, decimal totals, corrupt JSON recovery |
| **Exact Currency Math** | `frontend/tests/unit/cartCurrency.test.ts` | Exact piaster integer math, no float roundoff (`NUMERIC(10, 2)`) |
| **Product Stepper UI** | `frontend/tests/components/QuantityStepper.test.tsx` | "Enroll Now" $\to$ `- 1 +` transition, touch target $\ge 44\text{px}$, ARIA labels |
| **Cart Drawer UI** | `frontend/tests/components/CartDrawer.test.tsx` | Slide-over drawer, item list, RTL direction flip, `Escape` key trap |
| **Checkout Summary UI** | `frontend/tests/components/CheckoutSummary.test.tsx` | Inline item deletion, 5-second Undo toast, zero form field loss |
| **Multi-Tab Sync** | `frontend/tests/unit/cartMultiTab.test.ts` | `storage` event broadcast and cross-tab reactive state updates |

---

## 3. Manual Browser Verification Scenarios

### Scenario 1: Clean Session Initialization & Header Cart Badge
1. Open an incognito browser window at `http://localhost:5173/en`.
2. Inspect the navigation header:
   - Cart icon is visible with a badge reading `0` (or badge is hidden when empty).
3. Click the cart icon:
   - Slide-over drawer opens showing the **empty state screen** ("Your cart is empty") with a "Browse Courses" button.
4. Verify `localStorage.getItem('unigerman_cart_v1')`:
   - Either `null` or contains `{"version": 1, "items": []}`. Zero default or pre-populated products (`BRL-002`).

### Scenario 2: Dynamic Quantity Stepping & Real-Time Feedback
1. Navigate to `/en` and locate any course card (e.g., "Studienkolleg T-Kurs Preparation").
2. Click **"Enroll Now"**:
   - The button instantly transforms into a `- 1 +` stepper with `1`.
   - The header cart badge immediately updates to `1` in < 15ms.
   - An accessible toast appears: *"Item added to cart"* with a *"View Cart"* link. The drawer does NOT force-open.
3. Click `+` on the stepper:
   - Quantity increases to `2`; header badge increments to `2`.
4. Click `+` until quantity reaches `10`:
   - The `+` button becomes disabled (cursor not-allowed), preventing values $> 10$.
5. Refresh the browser page (`F5`):
   - The course card still displays the stepper at `10`. The cart drawer starts closed.

### Scenario 3: Destructive Action Affordance & 5-Second Undo Toast
1. From quantity `2`, click `-` to decrement to `1`.
2. Click `-` at quantity `1`:
   - The item is immediately removed from the cart; the card control reverts to "Enroll Now".
   - The header badge drops by 1.
   - An accessible bottom toast banner appears: *"Item removed from cart"* with an **"Undo"** button.
3. Click **"Undo"** within 5 seconds:
   - The item is immediately restored to the cart with `quantity = 1`.
   - The product card control reverts back to the `- 1 +` stepper.

### Scenario 4: Multi-Tab Synchronization
1. Open Tab A at `http://localhost:5173/en`.
2. Open Tab B at `http://localhost:5173/en` side-by-side.
3. In Tab A, click "Enroll Now" on a service.
4. Observe Tab B:
   - Tab B's header cart badge increments to `1` within 50ms without page reload.
   - The corresponding product card in Tab B displays the `- 1 +` stepper.

### Scenario 5: Inline Checkout Modification on `/create-order`
1. Add two different services to the cart (Total: 2 items).
2. Navigate to `http://localhost:5173/en/create-order`.
3. In the checkout form, type test text into the name/email fields (do not submit).
4. In the order summary sidebar, click the trash icon next to one line item:
   - The line item disappears immediately from the table.
   - An "Item removed — Undo" toast appears.
   - The order subtotal and total recalculate dynamically with exact decimals.
   - **Crucial**: The text previously typed into the form fields is 100% preserved without page reload or reset.
5. Delete the remaining line item:
   - The checkout form is replaced by an accessible empty cart message and a "Browse Catalog" CTA.

### Scenario 6: Arabic RTL Layout & Localization Mirroring
1. Click the Language Switcher to switch to **العربية** (`/ar/create-order` or `/ar`).
2. Verify:
   - Document `dir="rtl"`, Cairo/Almarai font applied.
   - Header cart badge mirrors position.
   - Opening the cart drawer slides in smoothly from the **left** edge of the screen.
   - Cart item titles dynamically render Arabic titles (`titleAr`).
   - Prices display Western digits with the `ج.م` suffix (e.g. `1,500.00 ج.م`).
   - Viewport tested at 375px mobile width has strictly **0px horizontal scroll overflow**.

### Scenario 7: Storage Parse Error & Corrupted Data Recovery
1. Open browser DevTools Console.
2. In Console, run: `localStorage.setItem('unigerman_cart_v1', 'INVALID_JSON_CORRUPTED{{{')`.
3. Reload the page:
   - The application does NOT crash or show a blank screen.
   - A warning appears in the console: `[CartStore] Corrupted storage detected; resetting to empty cart`.
   - The cart initializes cleanly to `[]` with badge `0`.
