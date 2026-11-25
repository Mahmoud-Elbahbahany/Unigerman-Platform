# Feature Specification Prompt: Dynamic Client Shopping Cart & Session State Management

> **Prompt File:** `Docs/Specify-prompts/Specify-04-dynamic-shopping-cart.md`  
> **Execution Order:** Step 04 of 10  
> **Suggested Branch Name:** `004-dynamic-cart`  
> **Target Feature Directory:** `specs/004-dynamic-cart`  
> **Prerequisites:** Step 03 (`specs/003-spa-foundation-i18n`)  
> **Primary Components:** `CMP-001` (React 19 Client SPA — Cart Store Module)  
> **Primary Requirements & References:** `BR-002`, `FR-005`, `BRL-002`, `KPI-002`, Constitution Principles II, VI

---

## Speckit execution contract

Pass this entire file as the only argument to one `/speckit-specify` invocation. Do not invoke `/speckit-specify` again from inside this file.

- `SPECIFY_FEATURE_DIRECTORY` is the **Target Feature Directory** in the header above. Create `spec.md` only there.
- `GIT_BRANCH_NAME` is the **Suggested Branch Name** in the header above.
- Fill `.specify/templates/spec-template.md` in order: user stories (priority, why, independent test, Given/When/Then), edge cases, functional requirements, key entities, success criteria, assumptions.
- Keep the constitution and the analysis bindings in this file. They are decided requirements, not optional implementation notes.
- Emit `[NEEDS CLARIFICATION: ...]` only for the items listed under **Open clarifications** below. If that list says none, emit zero markers and do not stop to ask.

### Open clarifications

- None. Do not add clarification markers.

---

## Feature Description & Context ($ARGUMENTS)

### 1. Business Context & Strategic Purpose
The legacy site suffered from two major UX flaws: fresh visitors discovered carts unexpectedly pre-populated with arbitrary default products, and once users proceeded to checkout, they had no controls to delete accidental items or modify quantities without restarting their session. This caused significant confusion and cart abandonment (~50%). The new cart module must guarantee that every new session starts completely empty (`[]`), offers intuitive `- 1 +` stepper controls, displays a live cart badge, and enables instant line-item deletion directly within the order summary on the checkout page.

### 2. Detailed Scope
- **In Scope:**
  - Client-side Cart State Store (React Context / lightweight state store, e.g. Zustand):
    - Cart item structure: `productId`, `slug`, `titleEn`, `titleAr`, `unitPriceEgp` (decimal string), `quantity` (positive integer), `imageUrl`.
    - Mandatory clean session initialization: new sessions initialize strictly to `items = []`. Zero hardcoded or default products.
    - Persistent session caching: cart persists in `sessionStorage` (or `localStorage` scoped to current visitor) across page refreshes.
  - Interactive Stepper Controls on Product Pages:
    - Default state: "Enroll Now" / "Add to Cart" button.
    - Added state: transitions into an accessible `- [quantity] +` numeric stepper.
    - Decrementing to 0 triggers confirmation to remove the item from the cart.
  - Global Header Cart Badge:
    - Real-time indicator displaying total quantity of items.
    - Accessible cart slide-over drawer / dropdown preview displaying itemized list, line totals, and a "Proceed to Checkout" button.
  - Inline Cart Management on Checkout (`/create-order`):
    - Order summary sidebar displaying each selected item.
    - Inline "Remove" (`✕` or trash icon) button next to each line item with accessible label.
    - Stepper controls directly within the checkout table to adjust quantities without leaving the page.
    - Empty cart banner with link to catalog if all items are removed on checkout.
- **Analysis binding:** `BR-002`, `FR-005`, `BRL-002`, journey friction “users could not remove items on `/create-order`”. Cart stays in the browser for the session. It is not a PostgreSQL cart.
- **Out of Scope:**
  - Billing form inputs and payment gateway submission (handled in Step 07 and Step 08).
  - Server-side order persistence (handled in Step 07).

---

## User Scenarios & Acceptance Criteria

### User Story 1 — Clean Session Initialization (Priority: P1)
As a first-time visitor to the website, I want my shopping cart to start completely empty so that I am not pressured or confused by unexpected services added to my order.

**Independent Test:**
Open the website in an incognito browser window. Check the cart icon in the navigation bar. Verify that the badge shows 0 items, and opening the cart drawer displays an empty state message with a "Browse Services" button.

**Acceptance Scenarios:**
1. **Given** a new visitor with no existing session, **When** the page loads, **Then** the cart contains exactly 0 items (`items = []`).
2. **Given** an empty cart, **When** viewing the cart drawer or visiting `/create-order`, **Then** the UI displays an informative *empty* screen state preventing empty checkout submissions.

---

### User Story 2 — Dynamic Product Quantity Stepping (Priority: P1)
As a student selecting educational modules, I want to click "Enroll Now" and adjust quantities with a `- 1 +` stepper so that I can easily add multiple sessions or study modules.

**Independent Test:**
Navigate to a course page. Click "Enroll Now". Verify the button transforms into a `- 1 +` stepper. Click `+` and verify quantity increases to 2. Check the header cart badge and verify it reflects the updated count.

**Acceptance Scenarios:**
1. **Given** a product not in the cart, **When** the user clicks "Enroll Now", **Then** the item is added with `quantity = 1`, and the button transitions into a `- 1 +` stepper.
2. **Given** a product currently in the cart with `quantity = 1`, **When** the user clicks `-`, **Then** the item is removed from the cart and the button returns to "Enroll Now".
3. **Given** any quantity change, **When** the action occurs, **Then** the header cart badge updates immediately (< 10ms) without page refresh.

---

### User Story 3 — Inline Line-Item Removal on Checkout (Priority: P1)
As a student on the checkout page reviewing my order, I want to remove an accidental service directly from the order summary without navigating away from the checkout page.

**Independent Test:**
Add two different services to the cart and proceed to `/create-order`. In the checkout order summary, click the "Remove" button next to one service. Verify the item is immediately removed, the order total recalculates instantly, and the form remains on `/create-order`.

**Acceptance Scenarios:**
1. **Given** multiple items in the cart on `/create-order`, **When** the user clicks "Remove" on a specific line item, **Then** that item is immediately removed from the cart state and order summary.
2. **Given** an item removal or quantity change on `/create-order`, **When** the action occurs, **Then** the displayed subtotal and total recalculate dynamically in the client view.
3. **Given** the user removes all items while on `/create-order`, **When** the cart becomes empty, **Then** the checkout form is replaced by an empty cart message with a CTA returning to the catalog.

---

## Requirements & Business Rules

### Functional & Technical Requirements
- **FR-005:** The React SPA maintains client cart state that initializes completely empty (`[]`) for new sessions, providing `- 1 +` quantity stepping on product pages and inline item removal on `/create-order`.
- **BR-002:** Dynamic Shopping Cart Management: session-isolated, starts empty, allows dynamic adjustments and removals.
- **BRL-002 (Cart State Integrity):** Fresh browser sessions must initialize with a completely empty cart (`items = []`). Pre-populating default products without user interaction is strictly prohibited.
- **KPI-002:** Cart abandonment rate reduced from ~50% to < 20% through elimination of checkout friction.
- **NFR-005:** Vitest covers empty-session initialization, quantity stepping, and line-item removal. Playwright covers the cart drawer and checkout summary when the browser flow exists. Both run in the Specify-01 CI gate.

### Constitutional Constraints (Constitution v1.6.0)
- **Principle VI (UX & Accessibility):** Primary touch targets must be at least 44 CSS pixels. Destructive actions (such as removing an item or clearing the cart) must provide accessible confirmation or clear undo affordance. All interactive icon buttons (e.g., trash icon) must have explicit accessible `aria-label` attributes in English and Arabic.

---

## Edge Cases & Error Handling
1. **Corrupted Session Storage:** If `sessionStorage` contains invalid JSON or schema discrepancies from a previous build, the store must catch the parse error, reset safely to `[]`, and log an internal warning.
2. **Quantity Bounds:** Quantities cannot exceed a reasonable ceiling (e.g., max 10 for a single student) or drop below 0.
3. **Direct Navigation with Empty Cart:** If a user navigates directly to `/create-order` with an empty cart, the checkout submission button must remain disabled and display an empty cart prompt.

---

## Success Criteria & Measurable Outcomes
- **SC-001:** 100% of newly opened browser sessions initialize with an empty cart (`items = []`).
- **SC-002:** Adding, updating, and removing cart items updates the UI and cart badge in < 15ms.
- **SC-003:** Line-item removal on the checkout screen executes without causing form input loss or page reload.
