# Feature Specification: Dynamic Client Shopping Cart & Session State Management

**Feature Branch**: `004-dynamic-cart`

**Created**: 2026-11-27

**Status**: Draft

**Input**: User description: "Docs/Specify-prompts/Specify-04-dynamic-shopping-cart.md"

## Clarifications

### Session 2026-11-27

- Q: How should the client shopping cart state persist across browser sessions and tabs? → A: `localStorage` with multi-tab sync: Persist across browser restarts and synchronize updates across open tabs in real-time via the `storage` event.
- Q: What visual feedback should occur when a user clicks "Enroll Now" to add a course? → A: Animate header badge and display an "Item Added" toast with a "View Cart" action: Keep the student in their discovery flow without jarring drawer slide-in.
- Q: How should accidental item removals be prevented when a user clicks remove or decrements quantity to 0? → A: Immediate removal with a 5-second "Item removed — Undo" toast banner: Instant, responsive interaction with accessible undo affordance (Constitution Principle VI).
- Q: How should the application handle direct navigation to /create-order when the cart is empty? → A: Render an empty-state screen directly on `/create-order` (`/en/create-order` and `/ar/create-order`): Display an empty state card with disabled order actions and a "Browse Catalog" CTA.
- Q: What quantity ceiling should be enforced per educational service in the cart stepper? → A: Uniform cap of 10 units per service: Stepper allows quantities 1 through 10; `+` disabled at 10.
- Q: How should product titles in the cart and checkout summary display when the user switches between English and Arabic? → A: Dynamically display localized title (`titleEn` / `titleAr`) matching the active route language: Cart labels reflect `/en/` or `/ar/` automatically.
- Q: Should the open or closed state of the cart drawer be saved with the cart? → A: Save items only in `localStorage`; the drawer always starts closed on page loads.
- Q: If the catalog price changes after an item is in the cart, which price should the cart keep? → A: Keep `unitPriceEgp` captured at the time the item was added to the cart.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Clean Session Initialization & Empty Cart Resilience (Priority: P1)

As a prospective student or parent visiting the platform for the first time, I want my shopping cart to start completely empty so that I am never confused, pressured, or misled by unexpected services or default items automatically added to my order.

**Why this priority**: Directly resolves a primary UX flaw in the legacy application where fresh sessions were pre-populated with arbitrary default products, causing immediate confusion and high cart abandonment (~50%) (`BR-002`, `BRL-002`, `KPI-002`). Establishing a deterministic zero-item baseline is essential for user trust and transaction integrity.

**Independent Test**: Launch the platform in an incognito/private browser tab. Inspect the navigation header to verify the cart badge indicates 0 items. Open the cart drawer and verify that an informative empty state appears with an accessible "Browse Services" call-to-action button, with zero unexpected items or pre-populated services.

**Acceptance Scenarios**:

1. **Given** a new visitor with no prior browser session history, **When** they load any public platform page, **Then** the cart initializes strictly with zero items (`items = []`).
2. **Given** an empty cart, **When** opening the header cart drawer or directly loading the checkout route (`/en/create-order` or `/ar/create-order`), **Then** the interface displays an informative empty screen state explaining that the cart has no items, accompanied by a primary link returning to the course catalog.
3. **Given** an empty cart on the checkout page, **When** reviewing available actions, **Then** the order submission button remains disabled or hidden, preventing accidental empty order submissions.

---

### User Story 2 - Dynamic Product Quantity Stepping, Feedback & Tab Synchronization (Priority: P1)

As an educational applicant selecting courses and preparation modules, I want to click "Enroll Now" and adjust quantities with an intuitive `- [quantity] +` stepper on the product card or detail page, receiving subtle visual feedback without jarring screen shifts, so that I can easily customize my enrollment.

**Why this priority**: Core shopping cart journey interaction allowing students to add services, see immediate confirmation, and adjust counts dynamically while staying in their discovery flow (`BR-002`, `FR-005`).

**Independent Test**: Navigate to the course catalog or a specific product detail page. Click "Enroll Now" on an educational service. Verify the button instantly transitions into a `- 1 +` stepper control, the header badge animates and updates in < 15ms, and an accessible "Item Added" toast notification appears with a "View Cart" action. In another open browser tab on the same site, verify the header cart badge updates immediately via `storage` event synchronization. Click `+` to increase quantity to 2, verifying the stepper reflects `2` and the badge increments across tabs.

**Acceptance Scenarios**:

1. **Given** a product not currently present in the cart, **When** the user clicks "Enroll Now" (or "Add to Cart"), **Then** the item is added to the cart with `quantity = 1`, the control transforms into an accessible `- 1 +` stepper, the header cart badge animates and updates, and an "Item Added" toast notification displays with a "View Cart" link without forcing the cart drawer open.
2. **Given** a product in the cart with `quantity = N` (where `1 <= N < 10`), **When** the user clicks `+`, **Then** the quantity increments to `N + 1`, the control reflects the new count, and the cart badge updates across all open tabs.
3. **Given** a product in the cart with `quantity = 10`, **When** viewing the stepper control, **Then** the increment (`+`) button is disabled, enforcing the 10-unit ceiling per service.
4. **Given** a product in the cart with `quantity = 1`, **When** the user clicks `-`, **Then** the item is immediately removed, the control reverts to "Enroll Now", and a 5-second "Item removed — Undo" toast notification is presented allowing one-click restoration of the removed item.
5. **Given** any quantity change or item addition in one tab, **When** the action completes, **Then** all updates propagate to other open tabs within 50ms via `window.addEventListener('storage')`.

---

### User Story 3 - Inline Line-Item Management on Checkout Page (Priority: P1)

As a student reviewing my selections on the checkout page (`/en/create-order` or `/ar/create-order`), I want to adjust quantities or remove accidental line items directly within the order summary table with immediate undo capability, without navigating away or losing my entered checkout details.

**Why this priority**: Eliminates the critical legacy checkout bottleneck where users could not modify or delete items on the checkout page, forcing them to abandon the checkout flow completely (`BR-002`, `FR-005`, `BRL-002`).

**Independent Test**: Add two distinct educational services to the cart and proceed to `/en/create-order`. Enter partial information in the billing form. In the order summary sidebar/table, click the "Remove" button (trash icon) on one item. Verify that the line item disappears immediately, a 5-second "Item removed — Undo" toast banner appears, the total recalculates dynamically without floating-point errors, and all existing form inputs remain intact without a page refresh. Click "Undo" in the toast to verify the item is immediately restored to the order summary.

**Acceptance Scenarios**:

1. **Given** multiple line items displayed in the order summary on `/en/create-order` or `/ar/create-order`, **When** the user clicks the "Remove" button on a specific service, **Then** that line item is removed from the cart state and order summary immediately, and an accessible "Item removed — Undo" toast appears for 5 seconds.
2. **Given** an "Item removed — Undo" notification is active, **When** the user clicks "Undo", **Then** the removed line item is restored to the cart and order summary with its previous quantity and captured price.
3. **Given** line items displayed on the checkout page, **When** the user modifies a quantity using the inline stepper, **Then** the item quantity, line total, and subtotal recalculate dynamically in real time without refreshing the page. The displayed total equals that subtotal because this step adds no tax or fees.
4. **Given** a user editing their cart directly on the checkout page, **When** line items are removed or updated, **Then** any customer details already typed into checkout form fields are preserved without reset or loss.
5. **Given** the user removes the final remaining item on the checkout page, **When** the cart becomes completely empty, **Then** the checkout form is replaced by an accessible empty cart message and a call-to-action button directing the user back to the catalog.

---

### User Story 4 - Global Cart Badge & Slide-Over Drawer Preview (Priority: P2)

As a user browsing educational services across different pages, I want to see a live cart count badge in the header and open an accessible slide-over drawer previewing my items, line totals, and a direct checkout link so that I can inspect my selections at any time.

**Why this priority**: Provides consistent situational awareness and frictionless navigation to checkout across all pages of the application (`CMP-001`, Constitution Principle VI).

**Independent Test**: Add items to the cart from the catalog. Click the shopping bag icon in the navigation header. Verify a responsive slide-over drawer opens smoothly from the screen edge (right side in English LTR, left side in Arabic RTL), displaying each added item's title in the active language, thumbnail, unit price, quantity stepper, subtotal, and an accessible "Proceed to Checkout" button. Press `Escape` or click the backdrop/close button to verify the drawer closes cleanly.

**Acceptance Scenarios**:

1. **Given** items in the cart, **When** viewing any page header, **Then** the cart icon displays a badge reflecting the exact sum of all item quantities.
2. **Given** the cart icon in the navigation bar, **When** clicked or activated via keyboard (`Enter`/`Space`), **Then** an accessible slide-over drawer opens displaying the itemized cart contents, quantity steppers, subtotal, and checkout link.
3. **Given** the cart drawer is open, **When** the user presses the `Escape` key, clicks outside the drawer backdrop, or clicks the close button (`✕`), **Then** the drawer closes and focus returns to the triggering cart button.
4. **Given** an open cart drawer with items, **When** the user clicks "Proceed to Checkout", **Then** the drawer closes and the user navigates directly to the checkout route for the active language (`/en/create-order` or `/ar/create-order`).
5. **Given** the user switches language between English and Arabic, **When** viewing the cart drawer or checkout summary, **Then** product titles dynamically render the localized string (`titleEn` or `titleAr`) corresponding to the active route locale without resetting item quantities or prices.

---

### Edge Cases

- **Corrupted Browser Storage / Invalid JSON Schema**: If the browser's stored `localStorage` data is malformed, corrupted, or incompatible with the active schema (e.g. invalid JSON, missing required fields, or non-numeric prices), the cart store MUST catch the parse error safely, reset to a clean empty state (`[]`), log a non-fatal warning, and allow the user to continue browsing without application crashing.
- **Quantity Boundary Conditions**: Item quantity MUST be constrained to positive integers between 1 and 10 per service. The increment control (`+`) MUST be disabled when quantity reaches 10, preventing unreasonable hoarding or inadvertent double-clicking.
- **Direct Navigation to Checkout with Zero Items**: If a visitor enters `/en/create-order` or `/ar/create-order` directly via bookmark, external link, or browser history when their cart is empty, the application MUST display the empty cart state with a prominent link to the catalog and disable any order submission actions.
- **Multi-Tab Synchronization**: Cart item changes, additions, and removals occurring in one tab MUST be mirrored in all other open tabs in real-time (< 50ms) via `window.addEventListener('storage')`.
- **Drawer Starts Closed**: After a page refresh, navigation, or new tab open, the cart drawer MUST start closed even when saved items exist in `localStorage`.
- **Price Captured at Add Time**: The cart MUST keep `unitPriceEgp` as captured when the item was added. A later catalog price change MUST NOT rewrite that stored price in this step.
- **Undo Affordance on Removal**: When a user clicks `-` at quantity 1 or clicks the trash icon, the item is removed immediately and accompanied by a 5-second accessible "Undo" toast banner. Clicking "Undo" restores the item at its previous quantity and captured price. If the toast expires or is dismissed, removal is permanent.
- **Exact Currency Calculation & Zero Floating-Point Drift**: All subtotal and total calculations MUST operate on exact decimal string representations (`NUMERIC(10, 2)` equivalent) without native JavaScript binary floating-point roundoff issues (e.g., `0.1 + 0.2 = 0.30000000000000004`).
- **Arabic RTL Bidirectional Mirroring**: In Arabic mode (`/ar/`), the cart drawer MUST slide in from the left edge of the viewport, the header badge MUST mirror position appropriately, and currency labels MUST display as `ج.م` with Western digits, with 0px horizontal layout overflow at 375px mobile width.
- **Reduced Motion Support**: Slide-over drawer transitions and stepper animations MUST be disabled or replaced with immediate state transitions when `prefers-reduced-motion: reduce` is detected.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST initialize client cart state strictly empty (`[]`) for every new visitor session with zero hardcoded or pre-populated items (`BR-002`, `BRL-002`).
- **FR-002**: System MUST persist cart items across page refreshes and browser sessions in `localStorage` under a dedicated key (`unigerman_cart_v1`). The drawer open flag MUST NOT be persisted, and the drawer MUST always start closed on page load.
- **FR-003**: System MUST synchronize cart changes across multiple open browser tabs in real-time (< 50ms) using the `window.addEventListener('storage')` event listener.
- **FR-004**: System MUST detect malformed or corrupted `localStorage` data and safely reset to an empty cart (`[]`) with an internal warning without crashing or throwing uncaught exceptions.
- **FR-005**: System MUST display an interactive `- [quantity] +` numeric stepper on product cards and product detail views whenever the product is present in the cart, replacing the initial "Enroll Now" / "Add to Cart" button (`FR-005`).
- **FR-006**: System MUST enforce a uniform quantity limit between 1 and 10 units per educational service, disabling the increment (`+`) button when reaching 10 units.
- **FR-007**: System MUST provide visual feedback upon clicking "Enroll Now" by animating the header cart badge and displaying an accessible "Item Added" toast notification with a "View Cart" action, keeping the user in their discovery flow without auto-opening the drawer.
- **FR-008**: System MUST immediately remove an item when quantity is decremented to 0 from 1 or when the trash control is clicked, reverting the product card control to "Enroll Now" and triggering an accessible 5-second "Item removed — Undo" toast banner allowing one-click restoration per Constitution Principle VI.
- **FR-009**: System MUST provide a real-time global cart indicator badge in the navigation header displaying the total count of items across all lines in the cart.
- **FR-010**: System MUST provide an accessible slide-over cart drawer/preview accessible from the header that displays all line items, thumbnails, unit prices, quantity steppers, subtotal, and a "Proceed to Checkout" action.
- **FR-011**: System MUST support inline line-item removal (accessible trash/remove icon) and inline quantity adjustments directly inside the order summary on `/en/create-order` and `/ar/create-order` without navigating away, triggering page reloads, or clearing typed checkout form fields.
- **FR-012**: System MUST calculate and update line totals and the subtotal dynamically in real time upon any item addition, removal, or quantity adjustment. In this step the displayed order total equals that subtotal.
- **FR-013**: System MUST perform all monetary calculations using exact decimal arithmetic, formatting amounts with Western digits and localized currency labels (`EGP` in English, `ج.م` in Arabic) without floating-point math per Constitution Principle I.
- **FR-014**: System MUST display an informative empty state with a return-to-catalog call-to-action when the cart is empty or when the user navigates directly to `/en/create-order` or `/ar/create-order` with zero items, disabling order submission.
- **FR-015**: System MUST ensure all interactive buttons, stepper controls, and removal triggers have a minimum touch target size of 44 CSS pixels in height and width with explicit accessible labels (`aria-label`) in both English and Arabic per Constitution Principle VI.
- **FR-016**: System MUST support bidirectional RTL layout mirroring for the cart badge, slide-over drawer, and checkout summary in Arabic mode (`/ar/`) with zero horizontal scroll overflow at 375px mobile viewport width (`NFR-002`).
- **FR-017**: System MUST store both `titleEn` and `titleAr` in each cart item and dynamically render the title matching the active route language (`/en/` or `/ar/`) when switching languages.
- **FR-018**: System MUST store `unitPriceEgp` at the moment the item was added and MUST NOT replace it when the catalog price later changes in this step.
- **FR-019**: System MUST execute unit tests with Vitest on every code change covering empty-session initialization, quantity stepping, multi-tab sync, and line-item removal with undo (`NFR-005`).

### Key Entities *(include if feature involves data)*

- **CartItem**: Represents an individual educational service selected by the student in the client cart:
  - `productId`: Unique UUID string identifier of the service matching backend Product.id.
  - `slug`: URL slug of the service.
  - `titleEn`: English title of the service.
  - `titleAr`: Arabic title of the service.
  - `unitPriceEgp`: Unit price in Egyptian Pounds captured when the item was added, represented as an exact decimal string (e.g. `"1500.00"`). Later catalog price changes do not rewrite this value in this step.
  - `quantity`: Positive integer representing number of booked units (bounded between 1 and 10).
  - `imageUrl`: Optional string URL for the service thumbnail or placeholder indicator.
- **CartStoreState**: Represents the client-side session store state:
  - `items`: Array of `CartItem` objects (initializes to `[]`). Persisted to `localStorage` under `unigerman_cart_v1`.
  - `isDrawerOpen`: Boolean flag indicating whether the slide-over cart drawer is visible. Starts `false` on each load and is not persisted.
  - `totalItems`: Derived count representing the sum of all item quantities.
  - `subtotalEgp`: Derived exact decimal string of the sum of (`unitPriceEgp * quantity`) across all items. The checkout total shown in this step equals `subtotalEgp`.
- **CartDrawerState**: UI state controlling drawer visibility, backdrop overlay, focus trap, and keyboard event listeners (`Escape` to close).
- **CheckoutSummaryView**: Projection of cart state tailored for the checkout order review table, providing inline steppers, removal actions with undo notification, and dynamic line totals.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of newly opened browser sessions initialize with an empty cart (`items = []`), with zero pre-populated default items (`BRL-002`).
- **SC-002**: Adding, updating, or removing cart items propagates to the UI, header badge, and summary views in under 15 milliseconds.
- **SC-003**: Cart changes in one tab synchronize across all other open tabs in under 50 milliseconds via `storage` event dispatch.
- **SC-004**: Line-item removal or quantity adjustments on the checkout screen execute with zero page reloads and 0% loss of unsaved form field inputs.
- **SC-005**: 100% of cart icon buttons, stepper triggers, and removal controls provide touch targets of at least 44 CSS pixels with localized accessible descriptions in English and Arabic.
- **SC-006**: Cart abandonment rate is targeted to decrease from ~50% to under 20% by eliminating checkout modification friction (`KPI-002`).
- **SC-007**: In the event of storage parse failure or corrupted session data, 100% of sessions recover safely to an empty cart without unhandled client exceptions or blank screens.
- **SC-008**: Viewport audits at 375px confirm 0px horizontal scroll overflow in both English LTR and Arabic RTL drawer views (`NFR-002`).

## Assumptions

- The catalog data and product structures conform to the APIs established in Step 02 (`specs/002-catalog-engine`) and Step 03 (`specs/003-spa-foundation-i18n`).
- The shopping cart is managed entirely as a client-side store in the React SPA persisted in `localStorage` with multi-tab synchronization; no backend cart database tables or session endpoints in PostgreSQL are created in this step (`BR-002`, `CMP-001`). Server-side order creation and payment authorization will be handled in Step 07 (`specs/007-two-step-checkout-and-order-engine`) and Step 08 (`specs/008-paymob-payment-gateway-and-celery-worker`).
- Currency amounts are exclusively in Egyptian Pounds (EGP) and handled using exact decimal arithmetic without JavaScript floating-point math per Constitution Principle I.
- The default language is English (`/en/`), and switching to Arabic (`/ar/`) applies bidirectional RTL mirroring, Cairo/Almarai typography, dynamic product title localization, and localized interface chrome per Constitution Principle VI.
- Vitest covers unit tests on every change; browser-level flow verification with Playwright is performed as a manual release gate and is not required for automated PR CI.
