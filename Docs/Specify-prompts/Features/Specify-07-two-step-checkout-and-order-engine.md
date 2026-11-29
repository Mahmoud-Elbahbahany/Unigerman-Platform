# Feature Specification Prompt: Two-Step Checkout Engine & Server-Side Order Recalculation

> **Prompt File:** `Docs/Specify-prompts/Specify-07-two-step-checkout-and-order-engine.md`  
> **Execution Order:** Step 07 of 10  
> **Suggested Branch Name:** `007-checkout-order-engine`  
> **Target Feature Directory:** `specs/007-checkout-order-engine`  
> **Prerequisites:** Step 04 (`specs/004-dynamic-cart`) and Step 05 (`specs/005-auth-document-vault`)  
> **Primary Components:** `CMP-001` (React 19 Checkout View), `CMP-003` (Order & Payment Engine), `CMP-004` (Persistence Layer)  
> **Primary Requirements & References:** `BR-003`, `BR-007`, `FR-006`, `FR-007`, `BRL-001`, `BRL-003`, `TM-001`, `KPI-001`, `openapi.yaml` (`/checkout/`, `/orders/{orderNumber}/`), Constitution Principles I, II, IV, VI, VII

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
UniGerman’s commercial viability relies on converting catalog discovery into paid enrollments. The checkout flow must eliminate drop-off while strictly complying with Egyptian Consumer Protection Law No. 181 of 2018 (which requires affirmative consent regarding non-refundable services once work has commenced). Crucially, client-side prices submitted in HTTP payloads must never be trusted; the backend must independently recalculate every line item against database prices stored as PostgreSQL `NUMERIC(10, 2)` to eliminate price tampering (STRIDE Threat `TM-001`).

### 2. Detailed Scope
- **In Scope:**
  - Client-Side Checkout Experience (`/create-order`):
    - Multi-step or streamlined 2-step layout: Step 1 (Student Identification & Contact), Step 2 (Billing Address, Affirmative Legal Consent & Order Review).
    - Form validation using **React Hook Form + Zod**:
      - `firstName`, `lastName`: text strings (2-50 chars).
      - `email`: valid RFC email format.
      - `phone`: valid Egyptian mobile pattern (`+20 1[0125][0-9]{8}` or local equivalent `01[0125][0-9]{8}`).
      - `billingAddress`: text address (min 10 chars).
      - `billingCountry`: dropdown defaulting to "Egypt".
      - `termsAgreed`: boolean checkbox, strictly **unchecked by default**, requiring active user selection to proceed.
    - Transparent Legal Accordion: Clear disclosure of Law 181/2018 refund terms (14-day cancellation window, excluding commenced embassy bookings, translation, or UniAssist filings).
    - Dynamic line-item order review table displaying each product, unit price, quantity, and line total in EGP.
  - Django Order Management Subsystem:
    - PostgreSQL Models:
      - `Order`: `id` (UUID), `user` (nullable FK to `User`), `order_number` (unique human-readable string, e.g. `UG-20261125-ABCD`), `status` (default `Pending_Payment`, choices: `Draft`, `Pending_Payment`, `Paid`, `Cancelled`, `Failed`, `Refunded`), `total_amount_egp` (`NUMERIC(10, 2)`), `customer_first_name`, `customer_last_name`, `customer_email`, `customer_phone`, `billing_address`, `billing_country`, `terms_agreed`, `created_at`, `paid_at`.
      - `OrderItem`: `id` (UUID), `order` (FK to `Order`, CASCADE), `product` (FK to `Product`, PROTECT), `quantity` (int), `unit_price_egp` (`NUMERIC(10, 2)`), `line_total_egp` (`NUMERIC(10, 2)`).
    - Price Recalculation Engine (STRIDE `TM-001` Mitigation):
      - Accepts array of `{ product_id, quantity }` from client.
      - Fetches each `Product` directly from PostgreSQL.
      - Computes `unit_price * quantity` and sums the total strictly in Python `Decimal` matching `NUMERIC(10, 2)`.
      - Ignores any client-supplied `price` or `total` fields.
    - Endpoints:
      - `POST /api/v1/checkout/`: Validates input, creates `Order` and `OrderItems` in a database transaction, links order to current authenticated user (if signed in) or guest email, and returns order metadata.
      - `GET /api/v1/orders/{orderNumber}/`: Returns order details, line items, and current status.
- **Analysis binding:** `BR-003`, `FR-006`, `FR-007`, `BRL-001`, `BRL-003`, `TM-001`, `openapi.yaml` `/checkout/` and `/orders/{orderNumber}/`. Anonymous visitors may reach checkout. A Registered Student sees the order afterward on `/profile`. Client totals are never trusted.
- **Out of Scope:**
  - Paymob webhook execution and gateway redirection logic (handled in Step 08).
  - Post-payment receipt email delivery (handled in Step 08).

---

## User Scenarios & Acceptance Criteria

### User Story 1 — Checkout Submission with Affirmative Legal Consent (Priority: P1)
As a student applying for a university prep package, I want to fill in my contact and billing information and review the clear legal terms so that my application is accurately registered.

**Independent Test:**
Fill out `/create-order` with valid student and Egyptian phone details. Attempt to submit while leaving the "Terms & Refund Policy" checkbox unchecked. Verify the form prevents submission and highlights the consent requirement. Check the box and verify successful order submission.

**Acceptance Scenarios:**
1. **Given** required fields are missing or the terms checkbox is unchecked, **When** the user clicks "Proceed to Payment", **Then** the form prevents submission and shows inline validation errors.
2. **Given** valid student details, Egyptian phone number, and affirmative terms agreement, **When** submitted, **Then** the client sends a `POST /api/v1/checkout/` with CSRF headers.
3. **Given** a successful response from `/api/v1/checkout/`, **Then** the client receives the unique `orderNumber` and order total.

---

### User Story 2 — Server-Side Price Recalculation & Tamper Rejection (Priority: P1)
As the platform financial auditor, I want the backend to independently calculate order totals directly from database records so that malicious users cannot manipulate service prices.

**Independent Test:**
Send an HTTP POST to `/api/v1/checkout/` with a payload attempting to set the price of a 45,500.00 EGP product to `1.00 EGP`. Verify that the server ignores the submitted price, queries PostgreSQL `Product.price_egp`, and calculates the order total as `45500.00 EGP`.

**Acceptance Scenarios:**
1. **Given** an order submission containing `{ product_id: "...", quantity: 2, price: "10.00" }`, **When** processed by Django, **Then** the server queries PostgreSQL, applies the true database price (e.g. `15000.00`), and persists `line_total_egp = 30000.00`.
2. **Given** any decimal monetary amount, **When** stored, **Then** the PostgreSQL column data type is strictly `numeric(10, 2)`.
3. **Given** a product in the cart that was deactivated (`is_active = False`) prior to checkout, **When** submitted, **Then** the API rejects the request with HTTP 400 Bad Request ("Service is no longer available").

---

### User Story 3 — Order Status & Historical Inspection (Priority: P2)
As a student or advisor, I want to retrieve the status of an existing order using its order number so that I can verify its items, payment status, and creation date.

**Independent Test:**
Request `GET /api/v1/orders/UG-20261125-0001/`. Verify the response returns all line items, customer details, exact EGP amounts as strings, and status `Pending_Payment`.

**Acceptance Scenarios:**
1. **Given** a valid `orderNumber`, **When** queried by the owner or authorized staff, **Then** the complete order payload is returned with HTTP 200.
2. **Given** an invalid `orderNumber`, **When** queried, **Then** the API returns HTTP 404 Not Found.
3. **Given** an order owned by User A, **When** queried by an authenticated User B without administrative privileges, **Then** the API returns HTTP 403 Forbidden.

---

## Requirements & Business Rules

### Functional & Technical Requirements
- **FR-006:** Checkout form managed via React Hook Form with Zod validation, requiring explicit, affirmative (unchecked by default) consent to terms and refund policies.
- **FR-007:** Django API validates every checkout request, independently recalculating line-item prices and totals against PostgreSQL `NUMERIC(10, 2)` columns, rejecting client-tampered totals.
- **BR-003:** Streamlined 2-Step Checkout collecting student info and billing address.
- **BR-007:** Consumer Protection & Legal Compliance under Egyptian Law 181/2018.
- **BRL-001 (Refund Eligibility):** Clients may cancel within 14 days, excluding commenced operational work (UniAssist, embassy slots, translations).
- **BRL-003 (Currency & Pricing):** All amounts quoted and billed in Egyptian Pounds (EGP).
- **TM-001:** Price tampering on checkout payload completely mitigated via server-side recalculation.
- **KPI-001:** Drive a +35% increase in verified orders through a streamlined checkout process.
- **NFR-005:** pytest covers NUMERIC recalculation and tamper rejection. Vitest covers the Zod consent schema. Playwright covers the two-step `/create-order` path. All run in the Specify-01 CI gate. Orders are billed in the stored EGP price; `RSK-004` price changes happen in the catalog, not at checkout.

### Constitutional Constraints (Constitution v1.6.0)
- **Principle I:** All monetary amounts MUST be stored as `PostgreSQL NUMERIC(10, 2)` and serialized by the API as decimal strings. JavaScript floating-point math is strictly forbidden.
- **Principle II:** Standalone React SPA and Django DRF API. Client forms use React Hook Form with Zod validation; DRF independently validates payloads.
- **Principle VI:** Affirmative consent checkbox unchecked by default. Touch targets >= 44 CSS pixels.

---

## Edge Cases & Error Handling
1. **Student Changes Cart During Checkout:** If a user modifies cart quantities on `/create-order`, the client form re-synchronizes immediately and displays updated subtotals.
2. **Database Lock Contention:** Order and OrderItem creation occurs inside an atomic PostgreSQL transaction (`transaction.atomic()`), rolling back cleanly if any line item fails insertion.
3. **Egyptian Phone Number Edge Cases:** Validation handles formats with or without leading `+20`, spaces, or hyphens (e.g., `+201012345678`, `01012345678`), standardizing to E.164 before persistence.

---

## Success Criteria & Measurable Outcomes
- **SC-001:** 100% of orders created have totals recalculated on the server directly from PostgreSQL.
- **SC-002:** Client cannot bypass the unchecked terms consent checkbox.
- **SC-003:** Checkout API creates order and order items in < 40ms.
- **SC-004:** Order numbers are unique, readable (`UG-YYYYMMDD-XXXX`), and indexed.
