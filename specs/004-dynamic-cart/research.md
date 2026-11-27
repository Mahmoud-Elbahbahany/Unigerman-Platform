# Research & Architecture Decisions: Dynamic Client Shopping Cart & Session State Management

**Branch**: `004-dynamic-cart` | **Date**: 2026-11-27 | **Spec**: [spec.md](spec.md)

---

## Technical Context & Decisions Overview

This research document analyzes the implementation choices for the client-side shopping cart in the UniGerman React 19 SPA (`CMP-001`), addressing legacy cart defects (pre-populated default items and inability to modify orders at checkout), while complying strictly with Platform Constitution Principles I (Exact Monetary Integrity), II (Two-Server Architecture / SPA Decoupling), and VI (Bilingual RTL UX & Accessibility).

---

## Research Tasks & Decision Log

### Research 1: Client State Management for Cart State
- **Context**: The cart state must manage an array of items (`CartItem[]`), drawer visibility (`isDrawerOpen`), real-time totals, multi-tab synchronization, and seamless integration across disparate UI locations (Navigation Header, Product Cards, Product Detail Pages, Slide-Over Drawer, and Checkout Order Summary).
- **Decision**: **Direct `useSyncExternalStore` Hook Pattern with Singleton Store** (`frontend/src/store/cartStore.ts`).
- **Rationale**:
  - React 19 native `useSyncExternalStore` provides tear-free, concurrent-safe subscriptions to external state (such as `localStorage` and `window.storage` events) with zero extra bundle weight.
  - *Post-Resolution Optimization*: During architectural review, the preliminary idea of an intermediate `CartContext.tsx` wrapper was eliminated to prevent double-wrapping overhead and unnecessary component tree depth. Components consume `useCart()` directly from `cartStore.ts`.
  - Avoids introducing heavy external state management libraries (Redux, MobX) or extra runtime dependencies like Zustand, since the cart state domain is strictly scoped to ~10 items and a few actions (`addItem`, `removeItem`, `updateQuantity`, `clearCart`, `restoreItem`).
  - Perfect alignment with Constitution Principle VII (clean architecture & minimal dependencies).
- **Alternatives Considered**:
  - *Zustand*: Popular and lightweight, but adds a third-party dependency when React 19's `useSyncExternalStore` handles external storage subscription natively with 0 KB added payload.
  - *Redux Toolkit*: Overkill for a client-side shopping cart with only a few line items; high boilerplate.
  - *Pure React Context with `useState`*: Lacks cross-tab synchronization out of the box and risks re-rendering unrelated tree segments without fine-grained selectors.

---

### Research 2: Multi-Tab Synchronization & Persistent Storage
- **Context**: Per Clarification Session 2026-11-27, cart items must persist across page refreshes and browser restarts, and synchronize across open tabs in real-time (< 50ms) without race conditions.
- **Decision**: **`localStorage` persistence under key `unigerman_cart_v1` backed by `window.addEventListener('storage')`**.
- **Rationale**:
  - `localStorage` natively triggers the `storage` event in all other browser windows/tabs of the same origin when modified, providing zero-latency pub/sub synchronization across tabs without WebSocket or polling overhead.
  - When tab A modifies the cart, `localStorage.setItem('unigerman_cart_v1', serialized)` automatically dispatches a `StorageEvent` in tab B and tab C, which the `useSyncExternalStore` subscriber catches to re-read and notify React components instantly (< 20ms).
  - Storage is wrapped in a fail-safe schema validator: if JSON parsing fails or schema discrepancies occur, the store resets to `[]` and logs a console warning, guaranteeing resilience against corrupted storage (`SC-006`).
  - Drawer visibility (`isDrawerOpen`) is stored purely in memory and never written to `localStorage`, ensuring the drawer always starts closed upon page load or in new tabs (`FR-002`).
- **Alternatives Considered**:
  - *`sessionStorage`*: Does not synchronize across tabs and clears immediately when the tab closes, violating user expectations when opening multiple course links in tabs.
  - *IndexedDB*: High asynchronous API overhead, unnecessary for small cart payloads (< 10 items).
  - *BroadcastChannel API*: Modern pub/sub channel, but requires a separate persistence layer in addition to communication; `localStorage` + `storage` event solves both storage and messaging in one standard API.

---

### Research 3: Exact Monetary Arithmetic in Client TypeScript
- **Context**: Constitution Principle I states: *"All monetary amounts in Egyptian Pounds (EGP) and piasters MUST be stored as PostgreSQL NUMERIC(10, 2), serialized by the API as decimal strings, and displayed by the client without JavaScript floating-point math; float and double types are strictly forbidden for currency."*
- **Decision**: **Exact Piaster Integer Math (Scaled Decimal / Cent Math)** unified in `frontend/src/utils/currency.ts`.
- **Rationale**:
  - 1 EGP = 100 Piasters (قروش).
  - Any decimal string `DDD.CC` is parsed into an exact integer of piasters: `(integerPart * 100) + decimalPart`. For example, `"1500.00"` → `150000` piasters.
  - All arithmetic operations (multiplying unit price by quantity `1..10`, summing line items) are performed purely using standard integer addition and multiplication (`Number.isSafeInteger`), guaranteeing zero IEEE 754 binary floating-point roundoff errors (e.g. `0.1 + 0.2 = 0.30000000000000004`).
  - *Post-Resolution Optimization*: Rather than creating a fragmented separate utility `cartCurrency.ts`, conversion functions (`egpToPiasters`, `piastersToEgp`, `computeLineTotalEgp`, `computeCartSubtotalEgp`) are colocated in `currency.ts` alongside `formatEgpPrice`.
  - Formatting converts piasters back into decimal string: `Math.floor(piasters / 100) + '.' + (piasters % 100).padStart(2, '0')`, which is then passed to the existing `formatEgpPrice()` helper.
- **Alternatives Considered**:
  - *Native JS Float Math (`parseFloat`)*: Strictly forbidden by Constitution Principle I due to precision loss.
  - *`decimal.js` / `big.js`*: Heavy external libraries; unnecessary when currency has fixed 2 decimal places and quantities are small ($\le 10$). Piaster integer math is exact, zero-dependency, and high-performance.

---

### Research 4: Destructive Action Affordance & 5-Second Undo Toast
- **Context**: Legacy users were frustrated by accidental item deletions or the inability to modify items. Constitution Principle VI mandates: *"A destructive action, such as canceling an unpaid order, MUST require a confirmation or an undo and MUST NOT complete on the first click."*
- **Decision**: **Immediate Item Removal with an Accessible 5-Second "Item removed — Undo" Toast Banner**.
- **Rationale**:
  - Instant removal followed by an undo toast provides optimal UX speed while satisfying Constitution Principle VI's non-destructive requirement.
  - Modal confirmation dialogs disrupt the checkout flow, especially on mobile devices (375px), requiring multiple clicks for every quantity decrease.
  - The undo toast temporarily holds the deleted item in memory (`lastRemovedItem: { item: CartItem, index: number, expiresAt: number }`).
  - Clicking "Undo" restores the item at its exact previous position, quantity, and captured price. If 5 seconds elapse or another action occurs, the undo buffer clears.
- **Alternatives Considered**:
  - *Browser `window.confirm()`*: Jarring, blocks the thread, poor accessibility, unstyled.
  - *Inline confirmation dialog ("Are you sure? [Yes/Cancel]")*: Slows down the user experience; takes up valuable screen space on mobile checkout summaries.

---

### Research 5: Slide-Over Cart Drawer Accessibility & RTL Layout
- **Context**: The slide-over cart drawer must open smoothly, support keyboard navigation (focus trap, `Escape` key close), mirror directionally in Arabic RTL mode, and maintain $\ge 44\text{ CSS px}$ touch targets.
- **Decision**: **Tailwind CSS Logical Transitions + React Focus Management**:
  - **Position & Animation**: In LTR (`/en/`), drawer slides in from `right-0` (`translate-x-full` to `translate-x-0`). In RTL (`/ar/`), drawer slides in from `left-0` (`-translate-x-full` to `translate-x-0`).
  - **Backdrop**: Semi-transparent black overlay (`bg-black/40 backdrop-blur-xs`) with `onClick` closing the drawer.
  - **Focus & Keyboard**: Pressing `Escape` dispatches `closeDrawer()`. Focus is shifted to the drawer upon opening and restored to the triggering header button upon closing.
  - **Reduced Motion**: Under `@media (prefers-reduced-motion: reduce)`, transitions are instantaneous (`transition-none`).
- **Alternatives Considered**:
  - *Headless UI / Radix Dialog*: Robust, but adds dependencies when a clean 60-line accessible React component satisfies all requirements with existing Tailwind setup.

---

### Research 6: Dynamic Localization of Product Titles in Cart
- **Context**: When a student switches between English (`/en/`) and Arabic (`/ar/`), product names in the cart drawer and checkout table must update dynamically without losing cart items or quantities.
- **Decision**: Cart items store both `titleEn` and `titleAr` captured from the product catalog API. Component renderers call `lang === 'ar' ? item.titleAr || item.titleEn : item.titleEn || item.titleAr`.
- **Rationale**:
  - Completely decouples cart data persistence from language switching.
  - Zero network requests required to re-fetch titles when toggling language.
  - If one language title is missing, it cleanly falls back to the alternate language string.

---

## Architectural Compatibility Matrix

| Principle / Rule | Requirement | Chosen Implementation | Compliance |
|:---|:---|:---|:---:|
| **Principle I** | Exact monetary math without JS floats | Piaster integer math (`scaled to 100`) + string formatting | **PASS** |
| **Principle II** | Two-Server separation, SPA decoupled | Pure client-side store in `frontend/`, zero direct DB calls | **PASS** |
| **Principle VI** | RTL mirroring & minimum 44px touch targets | Tailwind logical layout, `dir="rtl"` drawer, $\ge 44\text{px}$ buttons | **PASS** |
| **Principle VI** | Destructive action confirmation / undo | Immediate removal + 5-second accessible Undo toast | **PASS** |
| **BRL-002** | New sessions start with clean empty cart | Store initializes strictly to `[]`, corrupt storage fallback | **PASS** |
| **FR-005** | Steppers on product cards & inline checkout | React Context store powering stepper & table components | **PASS** |
| **NFR-002** | 0px horizontal overflow at 375px mobile | Mobile-first drawer width `w-full max-w-md`, flex wrapping | **PASS** |
| **NFR-005** | Vitest coverage for all cart mutations | Unit tests covering init, stepping, sync, removal, and undo | **PASS** |
