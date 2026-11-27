# Initial Zoom Out Review Report (Stage 5)

**Target:** `specs/004-dynamic-cart/plan.md` (Lines 1–223, full file)  
**Standard:** `resources/document_standards/zoom-out-standard.md`  
**Reviewers:** `egm-zoom-out` (Skeptical Architect), `egm-inventive-catalyst` (Inventive Catalyst)

---

## Reviewer Status

| Reviewer | Status |
|---|---|
| `egm-zoom-out` | completed |
| `egm-inventive-catalyst` | completed |

---

## Inventive Catalyst Assessment
**No false compromise detected.**  
The foundational architecture in `specs/004-dynamic-cart/plan.md` is well-balanced and introduces no premature surrender to false technical compromises:
- Concurrency-safe reactivity and cross-tab synchronization are handled natively via React 19 `useSyncExternalStore` and `window.storage` events without bloat or heavy state managers.
- Exact monetary precision is strictly maintained through integer piaster arithmetic rather than accepting floating-point drift or external heavyweight decimal libraries.
- Ephemeral UI concerns (slide-over drawer, 5-second undo toast) are decoupled from persisted cart state.
- System bounds (payload $\le 10$ items, unit bounds $1 \le q \le 10$) and corrupted storage self-healing fallbacks are properly accounted for.

---

## Prioritized Findings (Blockers -> Major -> Nits)

### 1. Dual-Layer Store Abstraction (`CartContext.tsx` + `cartStore.ts` + `useSyncExternalStore`) - Severity: 🟡 Major
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Section `## Goals & Non-Goals` (Line 33), Section `## Ingress & Component Architecture` (Lines 93-96), Section `## Project Structure` (Lines 182-183)
* **Discrepancy Description**: React 19's `useSyncExternalStore` exists specifically to allow React components to subscribe directly to external singleton stores without requiring React Context or provider trees. The plan introduces both a singleton module store (`cartStore.ts`) and a React Context provider (`CartContext.tsx`) wrapping it.
* **Simplicity Rationale & Recommendation**: In a decoupled client SPA with a single `localStorage` source of truth, components can consume cart state directly via a custom hook `useCart = () => useSyncExternalStore(cartStore.subscribe, cartStore.getSnapshot)`. Introducing `CartContext.tsx` adds an unnecessary dual-layer abstraction, provider wrapping in `App.tsx`, and extra boilerplate files with zero architectural benefit (YAGNI). Eliminate `CartContext.tsx` and have `useCart` directly wrap `useSyncExternalStore`.

### 2. Reinventing the Wheel: Fracturing Currency Logic into `cartCurrency.ts` - Severity: 🟡 Major
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Section `## Ingress & Component Architecture` (Lines 97-99), Section `## Project Structure` (Line 179)
* **Discrepancy Description**: The codebase already has an established currency utility: `frontend/src/utils/currency.ts`, which implements exact decimal formatting for Egyptian Pounds (`formatEgpPrice`) per Constitution Principle I. Proposing a separate `cartCurrency.ts` utility creates two parallel currency files in `frontend/src/utils/`.
* **Simplicity Rationale & Recommendation**: Decimal formatting, piaster conversion, and subtotal arithmetic are all facets of the exact same domain concern. Rather than creating a new file, the plan should extend and reuse the existing `frontend/src/utils/currency.ts` to add piaster conversions and cart arithmetic.

### 3. Over-Engineered Notification Subsystem & Event Bus for Scoped Cart Feedback - Severity: 🟡 Major
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Section `## Goals & Non-Goals` (Line 37), Section `## Ingress & Component Architecture` (Line 104), Section `## Project Structure` (Line 191), and associated `contracts/cart-events.json`
* **Discrepancy Description**: The feature only requires two specific feedbacks: an "Item Added" toast and a 5-second "Undo" banner on item deletion. The plan and contracts design a generic multi-type toast notification subsystem (`ToastNotification` model with IDs, durations, actions) along with a custom DOM event bus (`customToastEvent` with `CART_ITEM_ADDED`, `CART_ITEM_REMOVED`, `CART_ITEM_RESTORED` dispatched on `window`).
* **Simplicity Rationale & Recommendation**: `undoItem` is already modeled in `CartStoreState`. Dispatching custom DOM events and building a generic toast engine for two cart-specific banners is over-engineered. A scoped Undo banner component reacting directly to store state is simpler, cleaner, and avoids global event bus sprawl.

### 4. Component Decomposition and File Naming Inconsistencies - Severity: 🟢 Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Section `## Ingress & Component Architecture` (Line 104) vs Section `## Project Structure` (Lines 190-191)
* **Discrepancy Description**: Line 104 defines `frontend/src/components/cart/ToastNotification.tsx`, but the file tree in line 191 specifies `frontend/src/components/cart/ToastContainer.tsx`. In addition, line 190 introduces `CartDrawerItem.tsx` in the file tree, which is omitted from the component architecture description (lines 100-105).
* **Simplicity Rationale & Recommendation**: Align names and component decomposition to avoid ambiguity during implementation.

### 5. Scope Boundary: Premature Billing Form Specification in Step 04 Checkout Route - Severity: 🟢 Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Section `## Problem Statement` (Line 24), Section `## Ingress & Component Architecture` (Line 109)
* **Discrepancy Description**: Line 109 specifies that `CheckoutPage.tsx` "renders checkout billing form alongside `CheckoutSummary`". As noted in Non-Goals (Lines 45-48), backend order creation, billing persistence, and checkout workflows belong to Step 07 (`007-two-step-checkout-and-order-engine`).
* **Simplicity Rationale & Recommendation**: Step 04 should clarify that the checkout page needs only a minimal mock/shell input form to verify that cart item removals do not reset typed inputs, preventing premature scope creep from Step 07 into Step 04.
