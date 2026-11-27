# Intermediate Zoom Out Review Report (Stage 8)

**Target:** `specs/004-dynamic-cart/plan.md` (Lines 1–223, full file)  
**Standard:** `resources/document_standards/zoom-out-standard.md`  
**Reviewer:** `egm-zoom-out` (Skeptical Architect)

---

## Executive Architectural Summary
The proposed dynamic client shopping cart is fundamentally well-scoped (pure client SPA state in `localStorage`, React 19 `useSyncExternalStore`, integer piaster math), but suffers from **architectural over-layering**, **utility fragmentation**, and **speculative abstraction bloat** in the detailed design (lines 151–223). 

Crucially, in addressing the Critic's (Stage 7) findings regarding multi-tab undo concurrency and storage exceptions, the engineering team must resist the temptation to introduce heavyweight distributed protocols or abstract storage driver hierarchies. Minimal, zero-overhead patterns will resolve these issues completely within a lightweight client SPA.

---

## Prioritized Findings (Blockers -> Major -> Nits)

### 1. Dual-Layer Store Abstraction (`CartContext.tsx` wrapping `cartStore.ts`) — Severity: 🟡 Major
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Section `## Goals & Non-Goals` (Line 33), Section `## Ingress & Component Architecture` (Lines 93–96), Section `## Project Structure` (Lines 182–183)
* **Discrepancy Description**: React 19's `useSyncExternalStore` was designed specifically to allow React components to subscribe directly to external singleton stores without requiring React Context or `<Provider>` component hierarchies. Proposing both a singleton store (`cartStore.ts`) AND a React Context provider (`CartContext.tsx`) is an anti-pattern that introduces redundant indirection, unnecessary wrapper boilerplate in `App.tsx`, and an extra file to maintain (violating YAGNI and minimalist data flow).
* **Recommendation**: Eliminate `CartContext.tsx` entirely. Export a direct consumer hook `export const useCart = () => useSyncExternalStore(cartStore.subscribe, cartStore.getSnapshot)` directly from `frontend/src/store/cartStore.ts`.

### 2. Utility Fragmentation: Proposing `cartCurrency.ts` instead of Reusing `currency.ts` — Severity: 🟡 Major
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Section `## Ingress & Component Architecture` (Lines 97–99), Section `## Project Structure` (Line 179)
* **Discrepancy Description**: Direct violation of the **Leverage Existing / Reinventing the Wheel** standard. The codebase already contains an established currency utility: `frontend/src/utils/currency.ts`, which validates EGP decimal strings and formats them (`formatEgpPrice`) per Constitution Principle I. Creating a parallel `cartCurrency.ts` fractures monetary logic across two sibling files. Egyptian piasters are simply scaled EGP integers ($\text{EGP} \times 100$).
* **Recommendation**: Consolidate all currency logic in `frontend/src/utils/currency.ts` by adding helper functions `egpToPiasters(egp: string): number`, `piastersToEgp(piasters: number): string`, and `calculateSubtotalPiasters(items: CartItem[]): number`. Delete the proposal for `cartCurrency.ts`.

### 3. Over-Engineered Notification Subsystem & Custom DOM Event Bus — Severity: 🟡 Major
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Section `## Goals & Non-Goals` (Line 37), Section `## Ingress & Component Architecture` (Line 104), Section `## Project Structure` (Line 190), and `contracts/cart-events.json` (Lines 29–53)
* **Discrepancy Description**: The feature only requires two scoped, transient notifications: a brief "Item Added" feedback alert and a 5-second "Item removed — Undo" banner. Proposing a generic notification engine (`ToastContainer.tsx`), a generalized toast data model, and a custom DOM event bus (`window.dispatchEvent(new CustomEvent('unigerman:cart-toast'))` defined in `contracts/cart-events.json`) is speculative over-engineering (YAGNI). Global custom window events create implicit coupling and break component encapsulation.
* **Recommendation**: Scrap the global custom DOM event bus in `contracts/cart-events.json`. Manage the undo banner state directly via `cartStore` (`undoItem: { item: CartItem, expiresAt: number } | null`) and implement a localized, accessible `CartUndoBanner` component that reacts directly to store state.

### 4. Guarding Critic Findings: Minimalist Concurrency & Storage Fallbacks — Severity: 🟡 Major
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Addressing Critic Finding 2 (Multi-tab Undo race condition) and Critic Finding 4 (`QuotaExceededError` / private browsing fallback) in `specs/004-dynamic-cart/plan.md`
* **Discrepancy Description**: Addressing the Critic's valid concerns risks ballooning the architecture if over-engineered with distributed synchronization protocols or abstract driver factories:
  - *Multi-Tab Undo Reconciliation*: Do **not** build a distributed lock, vector clock, or `BroadcastChannel` coordination protocol. Resolving the last-write-wins race condition on Undo only requires an atomic "read-modify-write" check inside `cartStore.restoreItem`: read the latest raw `localStorage` array, verify if the item is already present (e.g., added concurrently in Tab B), append it if absent, and persist. This is ~5 lines of code.
  - *Storage Fallback*: Do **not** build an abstract storage provider hierarchy (`IStorageDriver`, `LocalStorageDriver`, `MemoryStorageDriver`). A simple `try / catch` inside `cartStorage.ts` that falls back to a module-scoped in-memory variable `let inMemoryPayload: string | null = null` when `localStorage` throws guarantees seamless graceful degradation in ~10 lines of code.
* **Recommendation**: Explicitly specify these lightweight, zero-overhead patterns in `plan.md` under `## Risks & Mitigations` to guide implementation away from over-engineering.

### 5. Concise Integration of Missing Spec Sections (`Alternatives Considered` & `Risks & Limits`) — Severity: 🟡 Major
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Document Root / Addressing Critic Finding 1
* **Discrepancy Description**: To satisfy `feature-spec-standard.md` without bloating `plan.md` into an essay duplicating `research.md`, `plan.md` should incorporate high-altitude bulleted summaries:
  - **`## Alternatives Considered`**:
    1. *Zustand / Redux Toolkit vs `useSyncExternalStore`*: Rejected to avoid adding third-party dependencies for a simple 10-item cart.
    2. *`BroadcastChannel` vs `window.addEventListener('storage')`*: Rejected `BroadcastChannel` because `storage` events provide native, zero-config cross-tab synchronization with 100% browser compatibility.
    3. *Modal Confirmation vs 5-second Undo Toast*: Rejected modal prompts because non-blocking Undo satisfies Constitution Principle VI without disrupting user checkout momentum.
  - **`## Risks & Mitigations`**:
    1. *Storage Quota / Disabled Storage*: Mitigated by in-memory fallback in `cartStorage.ts`.
    2. *Multi-tab Concurrent Undo Race*: Mitigated by read-modify-write check upon restoring items.
    3. *Price Tampering Boundary*: Clarify that client-side `unitPriceEgp` is untrusted presentation state; authoritative pricing is enforced server-side in Step 07.
    4. *Background Mobile Tab Throttling*: Clarify SLA: `< 50ms` for foreground active tabs; background tabs synchronize upon refocus/reactivation.

### 6. Micro-Component Proliferation (`CartDrawerItem.tsx`) — Severity: 🟢 Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Section `## Project Structure` (Line 189)
* **Discrepancy Description**: Proposing a separate file `CartDrawerItem.tsx` for a small ~20-line list item row that is used in exactly one place (`CartDrawer.tsx`) creates unnecessary file proliferation.
* **Recommendation**: Inline `CartDrawerItem` as a component within `CartDrawer.tsx`. Only extract it into a separate file if reuse is demonstrated across disparate views.

### 7. Scope Boundary: Premature Billing Form in Step 04 Checkout Route — Severity: 🟢 Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Section `## Ingress & Component Architecture` (Line 109), Section `## Project Structure` (Line 198)
* **Discrepancy Description**: Line 109 states that `CheckoutPage.tsx` "renders checkout billing form alongside CheckoutSummary". As documented in Non-Goals, server billing, order creation, and payment logic belong to Step 07 (`007-two-step-checkout-and-order-engine`).
* **Recommendation**: Clarify in `plan.md` that `CheckoutPage.tsx` in Step 04 requires only a minimal dummy/stub form (e.g. static dummy name/email inputs) strictly to verify the UX requirement that deleting an item from the cart does not reset user-entered form inputs. Avoid building any real billing or validation workflows until Step 07.
