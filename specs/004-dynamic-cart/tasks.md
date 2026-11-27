# Tasks: Dynamic Client Shopping Cart & Session State Management

**Input**: Design documents from `specs/004-dynamic-cart/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`)  
**Prerequisites**: `plan.md` (complete), `spec.md` (complete), `research.md` (complete), `data-model.md` (complete), `contracts/` (complete), `quickstart.md` (complete)

## Format: `- [ ] [ID] [P?] [Story?] Description with file path`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Maps task to user story from `spec.md` (`[US1]`, `[US2]`, `[US3]`, `[US4]`)
- Every task includes an explicit, actionable description and target file path

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Localization dictionaries and TypeScript domain types for client shopping cart.

- [X] T001 [P] Update translation dictionaries with cart chrome, steppers, drawer labels, toasts, and checkout strings per `contracts/cart-store-contract.json` in `frontend/src/locales/en/translation.json` and `frontend/src/locales/ar/translation.json`
- [X] T002 [P] Define core TypeScript cart interfaces citing `data-model.md` (`CartItem.productId`, `CartItem.slug`, `CartItem.titleEn`, `CartItem.titleAr`, `CartItem.unitPriceEgp`, `CartItem.quantity`, `CartStoreState.items`, `CartStoreState.isDrawerOpen`, `CartStoreState.undoItem`, `UndoBufferItem.expiresAt`, `CartComputedSummary`, `ToastNotification`) with `productId: string` UUID in `frontend/src/types/cart.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Exact piaster currency arithmetic, `localStorage` fail-safe persistence, reactive store singleton, and toast infrastructure.

**⚠️ CRITICAL**: No user story work can begin until this foundational phase is complete.

- [X] T003 [P] Implement unit tests for exact piaster integer currency arithmetic (`egpToPiasters`, `piastersToEgp`, `computeLineTotalEgp`, `computeCartSubtotalEgp`) citing `data-model.md §4` in `frontend/tests/unit/cartCurrency.test.ts`
- [X] T004 [P] Extend existing currency utility with exact piaster conversion (`egpToPiasters`, `piastersToEgp`) and subtotal math in `frontend/src/utils/currency.ts` ensuring zero IEEE 754 floating-point drift per Constitution Principle I
- [X] T005 [P] Implement unit tests for `localStorage` serialization, schema validation, and in-memory fallback per `contracts/cart-storage-schema.json` in `frontend/tests/unit/cartStorage.test.ts`
- [X] T006 [P] Implement `cartStorage.ts` helper with fail-safe parsing and in-memory fallback under key `unigerman_cart_v1` in `frontend/src/utils/cartStorage.ts`
- [X] T007 Implement unit tests for cart store mutations, bounds enforcement (1-10), and multi-tab synchronization in `frontend/tests/unit/cartStore.test.ts` and `frontend/tests/unit/cartMultiTab.test.ts`
- [X] T008 Implement reactive `cartStore.ts` singleton using `useSyncExternalStore` and `window.addEventListener('storage')` per `contracts/cart-store-contract.json` and `contracts/cart-events.json`, exporting `useCart` hook directly in `frontend/src/store/cartStore.ts`
- [X] T009 Mount `ToastContainer` at application root in `frontend/src/App.tsx` to display cart feedback notifications
- [X] T010 [P] Implement accessible `ToastContainer.tsx` component with ARIA live regions and 44px buttons for "Item Added" and 5-second "Undo" toasts in `frontend/src/components/cart/ToastContainer.tsx`

**Checkpoint**: Foundation ready — user story implementation can now begin in parallel.

---

## Phase 3: User Story 1 - Clean Session Initialization & Empty Cart Resilience (Priority: P1) 🎯 MVP

**Goal**: Guarantee 100% deterministic empty cart (`items = []`) for new visitor sessions with zero default items (`BRL-002`), plus empty-state views for drawer and direct navigation to `/create-order`.

**Independent Test**: Incognito browser session starts with cart count 0; navigating to `/create-order` displays empty cart screen with "Browse Catalog" CTA; corrupted `localStorage` string automatically recovers to `[]`.

### Tests for User Story 1

- [X] T011 [P] [US1] Create unit and component tests for clean `[]` session initialization, empty state rendering, and corrupted storage recovery in `frontend/tests/components/EmptyCart.test.tsx`

### Implementation for User Story 1

- [X] T012 [US1] Implement localized empty cart view component with "Browse Catalog" CTA in `frontend/src/components/cart/EmptyCartView.tsx`
- [X] T013 [US1] Implement direct route `/create-order` handler with empty cart boundary disabling checkout actions in `frontend/src/pages/CheckoutPage.tsx` and register `/:lang/create-order` route in `frontend/src/routes/index.tsx`

**Checkpoint**: User Story 1 is fully functional and testable independently as the standalone MVP.

---

## Phase 4: User Story 2 - Dynamic Product Quantity Stepping, Feedback & Tab Synchronization (Priority: P1)

**Goal**: Intuitive `- [quantity] +` numeric stepper on product cards and product detail views bounded between 1 and 10, "Item Added" toast feedback, and cross-tab sync in < 50ms.

**Independent Test**: Click "Enroll Now" on product card; button transitions into `- 1 +` stepper, header badge updates to 1, "Item Added" toast appears without drawer opening; secondary tab reflects count 1 in < 50ms; increment to 10 disables `+`; decrement at 1 triggers 5-second "Undo" toast.

### Tests for User Story 2

- [X] T014 [P] [US2] Create component tests for `QuantityStepper` (bounds 1-10, touch targets $\ge 44\text{px}$, ARIA labels) and toast notifications in `frontend/tests/components/QuantityStepper.test.tsx`

### Implementation for User Story 2

- [X] T015 [US2] Implement accessible `QuantityStepper.tsx` component with 44px touch targets and localized `aria-label`s citing `data-model.md` (`CartItem.quantity`) in `frontend/src/components/cart/QuantityStepper.tsx`
- [X] T016 [US2] Integrate `QuantityStepper` and 'Enroll Now' CTA into catalog `ProductCard.tsx` alongside details navigation in `frontend/src/components/catalog/ProductCard.tsx`
- [X] T017 [US2] Integrate `QuantityStepper` into `ProductDetailPage.tsx` with dynamic price reflection in `frontend/src/pages/ProductDetailPage.tsx`

**Checkpoint**: User Stories 1 AND 2 are both fully functional and testable independently.

---

## Phase 5: User Story 3 - Inline Line-Item Management on Checkout Page (Priority: P1)

**Goal**: Dynamic order summary table on `/en/create-order` and `/ar/create-order` allowing students to delete items with a 5-second Undo banner and modify quantities without losing typed form inputs or reloading.

**Independent Test**: Add 2 items to cart, proceed to `/create-order`, type text in checkout form, delete 1 item via trash icon; line item disappears, "Undo" toast appears, subtotal recalculates with exact decimal math, form inputs remain intact; click "Undo" restores line item.

### Tests for User Story 3

- [X] T018 [P] [US3] Create component and integration tests for `CheckoutSummary` inline deletion, 5-second Undo restoration, and form input preservation in `frontend/tests/components/CheckoutSummary.test.tsx`

### Implementation for User Story 3

- [X] T019 [US3] Implement `CheckoutSummary.tsx` table component with item rows, inline steppers, removal buttons with 44px touch targets, and exact decimal subtotal display in `frontend/src/components/cart/CheckoutSummary.tsx`
- [X] T020 [US3] Integrate `CheckoutSummary` into `CheckoutPage.tsx` with customer form fields, ensuring cart line mutations do not reset form state in `frontend/src/pages/CheckoutPage.tsx`

**Checkpoint**: User Stories 1, 2, AND 3 are fully functional and testable independently.

---

## Phase 6: User Story 4 - Global Cart Badge & Slide-Over Drawer Preview (Priority: P2)

**Goal**: Animated header cart badge displaying total item count in real-time (< 15ms) and accessible slide-over drawer previewing items with RTL mirroring and keyboard trap.

**Independent Test**: Add items to cart; header badge displays count; click cart button; drawer slides in from right in `/en/` and from left in `/ar/`; itemized list with line totals and "Proceed to Checkout" link; `Escape` key closes drawer and returns focus.

### Tests for User Story 4

- [X] T021 [P] [US4] Create component tests for `CartBadge` and `CartDrawer` (focus trap, `Escape` key, RTL slide-in direction, 44px buttons) in `frontend/tests/components/CartDrawer.test.tsx`

### Implementation for User Story 4

- [X] T022 [US4] Implement `CartBadge.tsx` navigation header component with real-time count animation in `frontend/src/components/cart/CartBadge.tsx`
- [X] T023 [US4] Implement `CartDrawer.tsx` slide-over preview with focus trap, backdrop click, `Escape` key handler, and RTL mirroring in `frontend/src/components/cart/CartDrawer.tsx`
- [X] T024 [US4] Update `Header.tsx` to include `CartBadge` trigger and render `CartDrawer` in `frontend/src/components/layout/Header.tsx`

**Checkpoint**: All user stories (US1 through US4) are fully functional and integrated.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Cross-cutting validation, localization audit, mobile 375px audit, and end-to-end quickstart execution.

- [X] T025 [P] Execute automated i18n purity audit ensuring zero untranslated English cart chrome tokens in Arabic mode in `frontend/tests/unit/i18n-audit.test.ts`
- [X] T026 [P] Validate 375px mobile viewport audit confirming 0px horizontal scroll overflow in English LTR and Arabic RTL drawer views in `frontend/tests/e2e/cart-mobile-375px.spec.ts`
- [X] T027 Execute end-to-end quickstart validation scenarios from `specs/004-dynamic-cart/quickstart.md` across unit tests, multi-tab sync, and production build verification (`npm run build`)

---

## Dependencies & Execution Order

### Phase Dependencies

```mermaid
flowchart TD
    Phase1[Phase 1: Setup] --> Phase2[Phase 2: Foundational]
    Phase2 --> Phase3[Phase 3: US1 - Clean Init & Empty Cart 🎯 MVP]
    Phase2 --> Phase4[Phase 4: US2 - Steppers & Tab Sync]
    Phase2 --> Phase5[Phase 5: US3 - Inline Checkout Management]
    Phase2 --> Phase6[Phase 6: US4 - Cart Badge & Slide-Over Drawer]
    Phase3 --> Phase7[Phase 7: Polish & Validation]
    Phase4 --> Phase7
    Phase5 --> Phase7
    Phase6 --> Phase7
```

- **Setup (Phase 1)**: No prerequisites.
- **Foundational (Phase 2)**: Depends on Phase 1. Blocks all user stories.
- **User Stories (Phase 3 through 6)**: All depend on Phase 2 Foundational completion.
  - Can proceed sequentially in priority order (US1 🎯 MVP $\to$ US2 $\to$ US3 $\to$ US4) or in parallel across developers.
- **Polish (Phase 7)**: Depends on completion of all user story phases.

### Parallel Opportunities

- **Phase 1**: T001 and T002 can execute in parallel.
- **Phase 2**: T003, T004, T005, T006, and T010 can execute in parallel.
- **Phase 3 (US1)**: T011 test runs in parallel with foundational setup.
- **Phase 4 (US2)**: T014 test runs in parallel with T015.
- **Phase 5 (US3)**: T018 test runs in parallel with T019.
- **Phase 6 (US4)**: T021 test runs in parallel with T022/T023.
- **Phase 7**: T025 and T026 can run in parallel before T027 final build.

---

## Implementation Strategy

### MVP First (User Story 1 Only)
1. Complete Phase 1: Setup (T001, T002).
2. Complete Phase 2: Foundational (T003 - T010).
3. Complete Phase 3: User Story 1 (T011 - T013).
4. **Checkpoint**: Clean `[]` cart initialization guaranteed; direct navigation to `/create-order` displays empty-cart screen. Deliverable MVP!

### Incremental Delivery
1. Add User Story 2 (T014 - T017) $\to$ Product card stepper controls, "Item Added" toast, and cross-tab synchronization.
2. Add User Story 3 (T018 - T020) $\to$ Inline checkout order summary, 5-second Undo toast, and form input isolation.
3. Add User Story 4 (T021 - T024) $\to$ Global navigation cart badge and slide-over drawer preview with RTL mirroring.
4. Run Phase 7 Polish (T025 - T027) $\to$ Full automated test suite passing with 0 errors.
