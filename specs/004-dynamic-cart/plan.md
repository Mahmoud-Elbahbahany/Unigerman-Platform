# Implementation Plan: Dynamic Client Shopping Cart & Session State Management

**Branch**: `004-dynamic-cart` | **Date**: 2026-11-27 | **Spec**: [spec.md](spec.md)

---

## Summary

Implement the client-side shopping cart subsystem for the UniGerman React 19 SPA (`CMP-001: Client Single-Page Application`), resolving legacy cart abandonment bottlenecks by establishing a deterministic zero-item baseline (`items = []`), responsive `- 1 +` stepper controls, global header cart indicators, an accessible slide-over drawer, and inline item deletion on checkout (`/en/create-order` and `/ar/create-order`). Cart state persists in `localStorage` (`unigerman_cart_v1`) with cross-tab synchronization (< 50ms latency for active foreground tabs) via DOM storage events. Monetary calculations are executed with scaled integer piaster arithmetic eliminating floating-point rounding errors per [Constitution Principle I](../../.specify/memory/constitution.md#principle-i-exact-monetary-integrity). Destructive removals are backed by an accessible 5-second Undo toast banner per [Constitution Principle VI](../../.specify/memory/constitution.md#principle-vi-bilingual-rtl--accessibility).

---

## Problem Statement

The legacy platform exhibited two functional defects associated with a baseline ~50% cart abandonment rate (`KPI-002: Cart Abandonment Reduction`):
1. **Pre-Populated Ghost Carts (`BR-002: Cart State Integrity`, `BRL-002: No Pre-Populated Courses`, `KPI-002`)**: New visitor sessions initialized with arbitrary default courses pre-loaded into cart state, eroding customer trust.
2. **Checkout Modification Friction (`BR-002`, `FR-005: Interactive Steppers & Inline Removal`)**: Once students navigated to the checkout screen (`/create-order`), there were no controls to delete unintended items or modify quantities. Removing an item required abandoning checkout, navigating back to catalog pages, and resetting entered details.

To resolve these defects, this feature delivers:
- Clean session initialization defaulting to `items = []` for new visitor sessions, with schema validation fallback upon corrupted storage payloads.
- A `- [quantity] +` stepper on product cards and detail views bounded between 1 and 10 units, with UI updates rendered in < 15ms.
- Cross-tab synchronization via `window.addEventListener('storage')`, synchronizing active browser tabs in < 50ms.
- Line-item deletion backed by a 5-second accessible "Item removed — Undo" toast banner, satisfying [Constitution Principle VI](../../.specify/memory/constitution.md#principle-vi-bilingual-rtl--accessibility).
- Inline order summary management on `/en/create-order` and `/ar/create-order`, preserving typed form fields (tested with a minimal mock input stub in this step) during cart edits.
- Integer piaster arithmetic displaying Western Arabic numerals with localized suffixes (`EGP` in English, `ج.م` in Arabic).
- Mobile-first responsive design tested at 375px with 0px horizontal scroll overflow in both English LTR and Arabic RTL modes.

---

## Goals & Non-Goals

### Goals
- **Client Cart Store**: Module-level reactive singleton store using standard React 19 `useSyncExternalStore` (`cartStore.ts`) providing a direct `useCart` hook for items, total count, subtotal, and drawer visibility, eliminating React Context wrapper boilerplate.
- **Clean Initialization**: Deterministic empty cart (`[]`) for new sessions with schema validation fallback to `[]` on corrupted JSON payloads.
- **Persistence & Tab Sync**: `localStorage` (`unigerman_cart_v1`) persistence with cross-tab reactivity via `storage` event listeners.
- **Interactive Stepper Controls**: State transitions between "Enroll Now" CTA and `- [quantity] +` stepper on product cards and detail pages with ≥ 44px touch targets and ARIA labels.
- **Toast Feedback System**: Transient "Item Added" alert on enrollment and 5-second "Item removed — Undo" banner for item deletion, reacting directly to cart store state without global DOM event bus sprawl.
- **Global Header Cart Badge**: Animated badge reflecting total item count across lines in real-time (< 15ms).
- **Slide-Over Cart Drawer**: Accessible drawer preview with backdrop, keyboard navigation (`Escape` to close), focus trap, and RTL directional sliding (right in LTR, left in RTL).
- **Inline Checkout Management**: Embedded order summary table on `/en/create-order` and `/ar/create-order` allowing quantity changes and item removal without form reset or page reload.
- **Exact Decimal Arithmetic**: Scaled integer piaster math extending `frontend/src/utils/currency.ts` to prevent IEEE 754 binary floating-point roundoff.
- **Dynamic Title Localization**: Displaying `titleEn` or `titleAr` dynamically based on route language prefix without loss of cart state.
- **Automated Vitest Test Suite**: Unit tests covering store mutations, quantity bounds, multi-tab sync, exact currency math, and component interactions.

### Non-Goals
- **Backend Database Order Persistence**: Server-side order creation and PostgreSQL records are handled in [Step 07](../../specs/007-two-step-checkout-and-order-engine). Cart data remains strictly client-side in Step 04.
- **Payment Processing**: Paymob gateway integration, HMAC webhooks, and transactions belong to [Step 08](../../specs/008-paymob-payment-gateway-and-celery-worker).
- **Student Authentication Guarding**: Student accounts and document vaults belong to [Step 05](../../specs/005-student-authentication-and-document-vault).

---

## Proposed Architecture

```mermaid
flowchart TD
    subgraph Browser ["Client Browser Tabs (React 19 SPA)"]
        subgraph TabA ["Browser Tab A"]
            CardA["ProductCard / Detail<br/>QuantityStepper (- 1 +)"]
            HeaderA["Header<br/>CartBadge & Drawer Trigger"]
            DrawerA["CartDrawer<br/>(Slide-over Preview)"]
            CheckoutA["CheckoutPage (/create-order)<br/>Inline Summary & Removal"]
            StoreA["CartStore (useSyncExternalStore)<br/>State: items[], undoItem, isDrawerOpen"]
            
            CardA -->|addItem / updateQty| StoreA
            HeaderA -->|toggleDrawer| StoreA
            DrawerA -->|updateQty / remove| StoreA
            CheckoutA -->|updateQty / remove| StoreA
            StoreA -->|useCart hook| HeaderA
            StoreA -->|useCart hook| DrawerA
            StoreA -->|useCart hook| CheckoutA
            StoreA -->|useCart hook| CardA
        end

        subgraph LocalStorage ["Browser LocalStorage"]
            StorageKey["unigerman_cart_v1<br/>{ version: 1, items: [...] }"]
        end

        subgraph TabB ["Browser Tab B (Concurrent Session)"]
            StoreB["CartStore (useSyncExternalStore)"]
            HeaderB["Header CartBadge"]
            StoreB -->|useCart hook| HeaderB
        end

        StoreA -->|write| StorageKey
        StorageKey -.->|window 'storage' event| StoreB
    end
```

---

## Alternatives Considered

1. **Zustand / Redux Toolkit vs. React 19 `useSyncExternalStore`**:
   - *Evaluated*: Third-party global state management libraries.
   - *Decision*: Rejected to avoid adding third-party dependencies for a lightweight 10-item cart subsystem. React 19's built-in `useSyncExternalStore` provides tear-free concurrent rendering and direct subscription to external storage with zero extra bundle weight.
2. **`BroadcastChannel` API vs. DOM Storage Events**:
   - *Evaluated*: `BroadcastChannel` for dedicated inter-tab communication.
   - *Decision*: Rejected in favor of `window.addEventListener('storage')`. `storage` events fire natively across tabs on `localStorage` mutations, providing synchronization without managing additional channel lifecycles and ensuring 100% compatibility across all evergreen browsers.
3. **Modal Confirmation Dialog vs. 5-Second Non-Blocking Undo Toast**:
   - *Evaluated*: Modal confirmation prompts before deleting line items.
   - *Decision*: Rejected modal confirmation because it introduces checkout friction and interrupts purchase momentum. A transient 5-second Undo banner fulfills [Constitution Principle VI](../../.specify/memory/constitution.md#principle-vi-bilingual-rtl--accessibility) (non-destructive action mandate) while keeping the checkout flow smooth.
4. **Separate `cartCurrency.ts` vs. Unified `currency.ts`**:
   - *Evaluated*: Creating an isolated currency file for cart math.
   - *Decision*: Rejected to prevent utility fragmentation. Extending `frontend/src/utils/currency.ts` unifies all Egyptian Pound decimal formatting, piaster conversion, and subtotal arithmetic in a single domain utility per Constitution Principle I.

---

## Risks & Mitigations

1. **Multi-Tab Concurrent Undo Race (Lost Update Anomaly)**:
   - *Risk*: Tab A removes Item X and Tab B concurrently adds Item Y. If Tab A subsequently restores Item X using a stale local array snapshot, Tab B's addition (Item Y) will be overwritten.
   - *Mitigation*: In `cartStore.restoreItem`, the store executes an atomic read-modify-write: it re-reads the fresh `localStorage` array, verifies whether the item is already present, appends it if absent, and persists the reconciled state.
2. **Storage Quotas and Disabled Storage (`DOMException`)**:
   - *Risk*: In private browsing modes (certain iOS WebKit configurations) or quota-exceeded environments, calling `localStorage.setItem` throws `SecurityError` or `QuotaExceededError`.
   - *Mitigation*: `cartStorage.ts` encapsulates all storage access in defensive try/catch blocks with transparent fallback to module-scoped in-memory state, ensuring the UI remains fully functional (`SC-007`) without blank screen crashes.
3. **Unauthenticated Client-Side Price Tampering Boundary**:
   - *Risk*: `unitPriceEgp` stored in client `localStorage` can be modified via browser DevTools.
   - *Mitigation*: Client-persisted prices are strictly untrusted UI display hints. The backend order engine in [Step 07](../../specs/007-two-step-checkout-and-order-engine) authoritatively re-validates and re-fetches product prices from catalog PostgreSQL tables upon order creation.
4. **Mobile Background Tab Throttling**:
   - *Risk*: Mobile browsers (iOS Safari, Android Chrome) aggressively freeze background tab timers and execution.
   - *Mitigation*: The `< 50ms` synchronization SLA applies to active foreground tabs. Background tabs synchronize state immediately upon reactivation / refocus via `window.addEventListener('focus')`.

---

## Ingress & Component Architecture

1. **Cart Store (`frontend/src/store/cartStore.ts`)**:
   - Manages state using standard React 19 `useSyncExternalStore` for external storage reactivity.
   - Exports `useCart` hook directly for UI components, eliminating React Context provider wrapping.
   - Synchronizes mutations to `localStorage.setItem('unigerman_cart_v1', JSON.stringify({ version: 1, items, updatedAt: Date.now() }))` with in-memory fallback.
   - Listens to `window.addEventListener('storage', ...)` and `window.addEventListener('focus', ...)` to ingest changes made in other tabs.
2. **Currency Arithmetic Utility (`frontend/src/utils/currency.ts`)**:
   - Extended with exact piaster integer conversion (`egpToPiasters`, `piastersToEgp`).
   - Computes line totals and cart subtotal without JavaScript floating-point arithmetic per Constitution Principle I.
3. **UI Components**:
   - `frontend/src/components/cart/QuantityStepper.tsx`: `- [quantity] +` control with ≥ 44px touch targets.
   - `frontend/src/components/cart/CartBadge.tsx`: Animated count badge in Header.
   - `frontend/src/components/cart/CartDrawer.tsx`: Slide-over drawer with focus trap, backdrop, and RTL support.
   - `frontend/src/components/cart/CartDrawerItem.tsx`: Line item row inside drawer with stepper and delete action.
   - `frontend/src/components/cart/EmptyCartView.tsx`: Localized empty state card with "Browse Catalog" CTA.
   - `frontend/src/components/cart/ToastContainer.tsx`: Accessible toast container rendering "Item Added" and 5s "Undo" banner from store state.
   - `frontend/src/components/cart/CheckoutSummary.tsx`: Inline order summary table for `/create-order`.
4. **Pages & Routes (`frontend/src/pages/CheckoutPage.tsx`)**:
   - Implements `/en/create-order` and `/ar/create-order` routes.
   - Displays `EmptyCartView` when cart is empty.
   - Renders a minimal input form stub alongside `CheckoutSummary` to verify typed inputs are preserved during cart item removals.

---

## Technical Context

**Language/Version**: TypeScript 5.7+ (strict mode enabled), JavaScript ES2022+  
**Package Manager**: `npm` with committed `package-lock.json`  
**Primary Dependencies**:
- `react`: `^19.0.0`, `react-dom`: `^19.0.0`
- `vite`: `^6.0.0`, `@vitejs/plugin-react`: `^4.3.4`
- `react-router-dom`: `^6.28.0`
- `@tanstack/react-query`: `^5.62.0`
- `i18next`: `^24.2.0`, `react-i18next`: `^15.2.0`
- `tailwindcss`: `^3.4.17`
- `lucide-react`: `^0.468.0`  
**Storage**: Browser `localStorage` under key `unigerman_cart_v1` with in-memory fallback  
**Testing**: `vitest` (v2.1.8) + `@testing-library/react` (v16.1.0)  
**Target Platform**: Modern evergreen desktop & mobile browsers (Chrome, Firefox, Safari, Edge)  
**Project Type**: Decoupled Client Single-Page Application (SPA) (`CMP-001`)  
**Performance Goals**: UI updates and badge increment in < 15ms; cross-tab synchronization in < 50ms for active foreground tabs (immediate upon refocus for background tabs)  
**Constraints**: Integer piaster currency math eliminating floating-point errors; ≥ 44px touch targets; 0px horizontal scroll at 375px; 5s Undo toast on removal  
**Scale/Scope**: Up to 10 units per service, small cart payload (< 10 line items)  

---

## Constitution Check

*GATE: All checks evaluated against [Platform Constitution v2.0.1](../../.specify/memory/constitution.md). Re-evaluated post Phase 1 design.*

| Principle / Rule | Requirement | Implementation Plan | Gate Status |
|:---|:---|:---|:---:|
| **Principle I: Exact Monetary Integrity** | Monetary amounts in EGP must not use JS floating-point math; decimal strings from API. | All cart math handled in integer piasters (`EGP * 100`) in `frontend/src/utils/currency.ts`. Formatted via Western numerals with localized suffix (`EGP`/`ج.م`). | **PASS** |
| **Principle II: Two-Server Architecture** | SPA completely separated from backend; API-only boundaries; no server logic on frontend host. | Cart state is purely client-side; zero direct database connections or server-side session dependencies in this step. | **PASS** |
| **Principle III: Security & Staff Isolation** | Public client-side state must not store credentials or secrets. | Only public educational product metadata (`productId: string` UUID, `slug`, `titleEn`, `titleAr`, `unitPriceEgp`, `quantity`) is stored in `localStorage`. Client price is strictly an untrusted display hint re-verified by Step 07. | **PASS** |
| **Principle VI: Bilingual RTL & Accessibility** | Dual language (En/Ar), `dir="rtl"` mirroring, 375px mobile-first with 0px overflow, ≥ 44px touch targets, destructive action confirmation/undo. | Slide-over drawer flips direction in RTL; 5-second accessible Undo toast on item removal; 44px buttons; tested at 375px with 0px overflow. | **PASS** |
| **Principle VII: Modular Clean Architecture** | Clean separation of concerns with domain ports and infrastructure adapters. | Cart store decouples domain logic and arithmetic from React component views and storage adapters. | **PASS** |
| **BRL-002: Cart State Integrity** | Fresh sessions must initialize strictly empty (`[]`). Pre-populating default products is forbidden. | Store initializes to `[]` by default; corrupted storage automatically resets to `[]` with console warning. | **PASS** |
| **FR-005 & KPI-002: Steppers & Inline Removal** | `- 1 +` stepping on cards; inline removal on `/create-order` to reduce cart abandonment to < 20%. | Dedicated `QuantityStepper` component; inline deletion with Undo on `/en/create-order` and `/ar/create-order`. | **PASS** |

---

## Project Structure

### Documentation (this feature)

```text
specs/004-dynamic-cart/
├── spec.md              # Feature specification with clarifications
├── plan.md              # This implementation plan
├── research.md          # Phase 0 architectural research & decisions
├── data-model.md        # Phase 1 domain entities, schema & state lifecycle
├── quickstart.md        # Phase 1 runnable validation scenarios & test guide
├── contracts/           # Phase 1 interface & schema contracts
│   ├── cart-store-contract.json
│   ├── cart-storage-schema.json
│   └── cart-events.json
├── checklists/
│   └── requirements.md  # Spec quality checklist (16/16 passing)
└── tasks.md             # Phase 2 implementation task breakdown
```

### Source Code Changes & Additions

```text
frontend/
├── src/
│   ├── types/
│   │   └── [Create] cart.ts                    # TypeScript interfaces (CartItem with productId: string UUID, CartStoreState, UndoBufferItem)
│   ├── utils/
│   │   ├── [Modify] currency.ts                # Extended with exact piaster conversion (egpToPiasters, piastersToEgp) & subtotal math
│   │   └── [Create] cartStorage.ts             # LocalStorage read/write/validate & in-memory fallback helpers
│   ├── store/
│   │   └── [Create] cartStore.ts               # Reactive cart store singleton exporting useCart via useSyncExternalStore
│   ├── components/
│   │   ├── cart/
│   │   │   ├── [Create] QuantityStepper.tsx     # Stepper control bounded between 1 and 10 units with 44px touch targets
│   │   │   ├── [Create] CartBadge.tsx           # Animated navigation header cart count indicator
│   │   │   ├── [Create] CartDrawer.tsx          # Slide-over preview drawer (RTL-aware, focus trap, Escape key)
│   │   │   ├── [Create] CartDrawerItem.tsx      # Line item row inside drawer with stepper and delete action
│   │   │   ├── [Create] EmptyCartView.tsx       # Localized empty state card with 'Browse Catalog' CTA (Task T012)
│   │   │   ├── [Create] ToastContainer.tsx      # Accessible toast notification container for 'Item Added' and 5s 'Undo'
│   │   │   └── [Create] CheckoutSummary.tsx     # Inline order summary table for /create-order
│   │   ├── catalog/
│   │   │   └── [Modify] ProductCard.tsx         # Integrates QuantityStepper and 'Enroll Now' CTA alongside details navigation
│   │   └── layout/
│   │       └── [Modify] Header.tsx              # Integrates CartBadge and CartDrawer trigger
│   ├── pages/
│   │   ├── [Modify] ProductDetailPage.tsx       # Integrates QuantityStepper with cart synchronization
│   │   └── [Create] CheckoutPage.tsx            # New: /create-order route with CheckoutSummary, EmptyCartView, and input preservation stub
│   ├── routes/
│   │   └── [Modify] index.tsx                   # Registers /:lang/create-order route
│   ├── locales/
│   │   ├── [Modify] en/translation.json         # English cart chrome, steppers, toasts, and checkout strings
│   │   └── [Modify] ar/translation.json         # Arabic cart chrome, steppers, toasts, and checkout strings
│   └── [Modify] App.tsx                         # Mounts ToastContainer at application root
└── tests/
    ├── unit/
    │   ├── [Create] cartCurrency.test.ts        # Unit tests for exact piaster integer arithmetic in currency.ts
    │   ├── [Create] cartStorage.test.ts         # Unit tests for storage serialization, schema validation, and memory fallback
    │   ├── [Create] cartStore.test.ts           # Unit tests for cart store mutations and bounds (1-10)
    │   ├── [Create] cartMultiTab.test.ts        # Unit tests for window storage event cross-tab synchronization & undo race reconciliation
    │   └── [Create] i18n-audit.test.ts          # Translation key completeness audit (Task T025)
    ├── components/
    │   ├── [Create] QuantityStepper.test.tsx    # Component tests for stepping, bounds, touch targets
    │   ├── [Create] CartDrawer.test.tsx         # Component tests for drawer open/close, RTL slide, keyboard trap
    │   ├── [Create] EmptyCart.test.tsx          # Component tests for empty state rendering and recovery (Task T011)
    │   ├── [Create] CheckoutSummary.test.tsx    # Component tests for inline line-item removal and undo
    │   └── [Create] CheckoutPage.test.tsx       # Route tests for /create-order empty state and summary view
    └── e2e/
        └── [Create] cart-mobile-375px.spec.ts   # Responsive 375px mobile validation test (Task T026)
```

**Structure Decision**: Extends the `frontend/` structure established in Step 03 ([003-spa-foundation-i18n](../../specs/003-spa-foundation-i18n)), adding cart components under `frontend/src/components/cart/`, utilities under `frontend/src/utils/`, and store modules under `frontend/src/store/`.

---

## Complexity Tracking

*Constitution check passed with zero violations. All design choices conform to verified constitutional principles (Principles I, II, III, VI, and VII, and rules BRL-002 and FR-005).*
