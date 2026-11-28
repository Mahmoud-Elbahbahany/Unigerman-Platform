# Feature Specification: Two-Step Checkout Engine & Server-Side Order Recalculation

**Feature Branch**: `007-checkout-order-engine`

**Created**: 2026-11-28

**Status**: Draft

**Input**: User description: "Docs/Specify-prompts/Specify-07-two-step-checkout-and-order-engine.md"

## Clarifications

### Session 2026-11-28

- Q: How should unauthenticated guest users be authorized to view their order via GET /api/v1/orders/{orderNumber}/? → A: Guest Session / Token Verification: Allow guest order lookup if the client session matches or supplies a signed guest order token issued during checkout, preventing enumeration by strangers.
- Q: When should the client-side shopping cart be cleared during the checkout workflow? → A: Clear Cart Immediately: Clear cartStore and local storage immediately upon receiving HTTP 201 Created from /checkout/, transitioning to the order confirmation view.
- Q: What value should paymentUrl return in POST /api/v1/checkout/ response during Step 07 prior to Step 08 Paymob implementation? → A: Relative Payment Handoff / Mock URL: Return a stub relative route (e.g. `/orders/{orderNumber}/pay`) or mock Paymob URL that prepares the frontend for Step 08 Paymob integration.
- Q: What quantity constraints should be enforced for order line items? → A: Standard Max Limit (1-10): Allow positive integer quantities from 1 up to 10 per line item (accommodating multi-document translation or family packages), validated on client and server.
- Q: If checkout is submitted with termsAgreed false or missing, what must the server do? → A: Reject with HTTP 400 Bad Request, create no order, and require termsAgreed true.
- Q: When should a guest order become linked to a student account? → A: Out of scope. This feature stores a null user. Linking is a later feature or a staff action in Django Admin, never automatic on signup.
- Q: Who may call GET /api/v1/orders/{orderNumber}/ besides the owning student or verified guest? → A: Staff review orders in Django Admin. Unrelated students receive HTTP 403 Forbidden.
- Q: What suffix follows UG-YYYYMMDD-, and what happens on a collision? → A: Exactly 8 characters from A-Z and 2-9 (no 0, O, 1, I). Retry on collision; after 5 failed tries, HTTP 503 and no order.
- Q: Which billing countries are allowed? → A: Egypt only. The server accepts only Egypt.
- Q: Which characters are allowed in first and last name? → A: Arabic and Latin letters, spaces, hyphen, and apostrophe (2–50 characters). Digits and other symbols are rejected.
- Q: How should the backend handle a situation where a product price was updated in the catalog while the user had it in their active cart? → A: Re-evaluate and Complete: Recalculate at the current PostgreSQL database price and complete the order, returning the updated total in the 201 Created response.
- Q: Should self-service cancellation of unpaid (Pending_Payment) orders by students be implemented in Step 07? → A: Include Self-Service Cancellation: Allow authenticated students to cancel their own Pending_Payment orders via POST /api/v1/orders/{orderNumber}/cancel/ with confirmation, per Constitution Principle IV.
- Q: What mechanism and expiration lifetime should be used for the GuestOrderToken? → A: Django Cryptographic Signing (24 Hours): Generate a signed HMAC token (via `django.core.signing.TimestampSigner`) valid for 24 hours matching the payment window.
- Q: How should CSRF token initialization be handled for unauthenticated guest checkouts? → A: Automatic Fetch via Existing Interceptor: The React SPA automatically ensures CSRF token availability via the existing /api/v1/auth/csrf/ endpoint before submitting POST /checkout/.
- Q: How should monetary amounts be formatted in the Arabic (RTL) checkout summary? → A: Latin Numerals with Localized Currency Symbol: Use standard numerals across both languages (e.g. '15,000.00 EGP' in English, '15,000.00 ج.م' in Arabic) for clarity and financial consistency.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Streamlined Two-Step Checkout Submission with Affirmative Legal Consent (Priority: P1)

As a prospective student or parent applying for a German university preparatory package or language course, I want an intuitive, guided two-step checkout process to provide my student contact details and billing address while reviewing clear refund policies, so that I can accurately register my educational booking and understand my consumer rights before payment.

**Why this priority**: Core revenue driver and primary conversion funnel (`BR-003`, `BR-007`, `FR-006`, Constitution Principles II & VI). An accessible, bilingual multi-step checkout minimizes form fatigue and cart abandonment while strictly satisfying Egyptian Consumer Protection Law No. 181 of 2018 through transparent legal disclosure and affirmative consent.

**Independent Test**: Navigate to `/create-order` with items in the cart. Step 1 presents student contact fields (first name, last name, email, Egyptian phone). Complete Step 1 with valid information and advance to Step 2. Verify Step 2 presents the billing address, default country selection ("Egypt"), a transparent refund terms disclosure accordion, and an affirmative consent checkbox that is strictly unchecked by default. Attempt to submit the order while leaving the terms checkbox unchecked; verify that the client halts submission and displays an inline validation message. Check the terms checkbox and submit; verify the order is successfully placed, the client cart is immediately emptied, and the view advances to an order confirmation screen displaying the unique order number and relative payment handoff URL.

**Acceptance Scenarios**:

1. **Given** a visitor with items in their cart on the checkout page, **When** Step 1 renders, **Then** the interface presents input fields for first name, last name, email address, and Egyptian mobile phone number with visible labels and touch targets of at least 44 CSS pixels. First and last name accept Arabic and Latin letters, spaces, hyphens, and apostrophes (2–50 characters) and reject digits and other symbols.
2. **Given** missing or invalid input in Step 1 (e.g., malformed email or an invalid Egyptian mobile number format), **When** the applicant attempts to proceed to Step 2, **Then** step transition is blocked and actionable validation errors are displayed adjacent to the invalid inputs.
3. **Given** valid contact information in Step 1, **When** the applicant clicks "Continue to Billing & Review", **Then** the view transitions smoothly to Step 2 without losing previously entered applicant data.
4. **Given** Step 2 renders, **When** inspected, **Then** the "Terms & Refund Policy" consent checkbox is unchecked by default, and an expandable accordion discloses Egyptian Law 181/2018 refund terms (14-day cancellation window, excluding commenced embassy bookings, translation, or UniAssist filings).
5. **Given** valid contact and billing details but an unchecked terms consent checkbox, **When** the user clicks "Proceed to Payment", **Then** the client prevents submission, focuses the consent checkbox, and displays a prominent error indicating that explicit legal agreement is mandatory.
6. **Given** valid applicant details, billing information, and an affirmatively checked terms consent box, **When** the user submits the form, **Then** the client sends a checkout request containing CSRF tokens and receives an order confirmation with a unique human-readable order number, a relative payment handoff URL (e.g., `/orders/{orderNumber}/pay`), and a signed guest order token valid for 24 hours if unauthenticated.
7. **Given** a successful HTTP 201 Created checkout response, **When** received by the client, **Then** the client immediately clears `cartStore` and local storage, transitioning to the order confirmation view.
8. **Given** a checkout request with `termsAgreed` false or omitted, **When** the server processes it, **Then** the server responds with HTTP 400 Bad Request and persists no order.

---

### User Story 2 - Server-Side Price Recalculation & Tamper Rejection (Priority: P1)

As the platform financial auditor and security lead, I want the backend order engine to independently recalculate all line-item prices, quantities, and order totals directly from verified database records, so that malicious actors cannot tamper with service fees or submit discounted prices through manipulated client requests.

**Why this priority**: Eliminates financial fraud and ensures exact monetary integrity (`FR-007`, `BRL-003`, `TM-001`, Constitution Principle I). Mitigates STRIDE threat `TM-001` (price tampering) by ensuring the client cannot influence item unit costs or invoice totals.

**Independent Test**: Submit a checkout request containing a payload where a service normally priced at 45,500.00 EGP has its submitted price altered to 1.00 EGP or total altered to 10.00 EGP. Verify that the server discards any submitted price fields, queries PostgreSQL for the current service price, calculates `unit_price * quantity` using exact decimal math, and persists the true order total of 45,500.00 EGP.

**Acceptance Scenarios**:

1. **Given** an incoming checkout request with product IDs, quantities, and arbitrary client-supplied price or total values, **When** processed by the order engine, **Then** the system ignores all client price values, loads catalog prices directly from PostgreSQL, and recalculates line items and totals using exact decimal arithmetic.
2. **Given** a catalog service whose price in PostgreSQL was updated after the user added it to their cart, **When** the checkout request is submitted, **Then** the backend recalculates the order using the current database price, commits the order with the authoritative amount, and returns the accurate recalculated total in the HTTP 201 Created response.
3. **Given** an order calculation in Egyptian Pounds, **When** values are persisted and serialized, **Then** every monetary amount is stored in PostgreSQL as `NUMERIC(10, 2)` and serialized across API endpoints as fixed-scale decimal strings with 2 decimal places.
4. **Given** a checkout submission containing a product that has been deactivated (`is_active = False`) or removed from the catalog, **When** the order engine processes the payload, **Then** the request is rejected with HTTP 400 Bad Request and an explicit error indicating that the selected service is no longer available.
5. **Given** an order submission containing an invalid or non-existent product identifier, **When** processed, **Then** the request is rejected with HTTP 400 Bad Request without creating any partial order records.
6. **Given** concurrent order creation requests, **When** database records are created, **Then** the entire order and its line items are persisted inside an atomic database transaction, ensuring no orphaned or incomplete orders exist.
7. **Given** a line quantity below 1, above 10, or not an integer, **When** checkout is submitted, **Then** the server responds with HTTP 400 Bad Request and creates no order.

---

### User Story 3 - Order Status, Lifecycle Inspection & Self-Service Cancellation (Priority: P2)

As a student or guest applicant, I want to retrieve the current lifecycle status and detailed invoice breakdown of my order using its human-readable order number, and cancel my unpaid order if needed, so that I maintain control over my bookings while preventing unauthorized third parties from viewing my personal and financial records.

**Why this priority**: Essential for post-checkout order confirmation, customer transparency, and staff service fulfillment (`FR-007`, `openapi.yaml` `/orders/{orderNumber}/`, Constitution Principles III, IV, VI). Enforces strict data ownership boundaries and complies with Constitution Principle IV allowing student cancellation of unpaid orders only.

**Independent Test**: Query an order using its unique order number `UG-YYYYMMDD-` plus 8 characters. When queried by the authenticated student who owns the order, verify HTTP 200 with complete line-item breakdown. When queried by a guest providing a valid 24-hour signed guest token, verify HTTP 200. When queried by another authenticated student or an unauthenticated caller without a valid guest token, verify HTTP 403 Forbidden or HTTP 401 Unauthorized. Then, submit a cancellation request via `POST /api/v1/orders/{orderNumber}/cancel/` for an unpaid (`Pending_Payment`) order; verify the order transitions to `Cancelled`. Attempt to cancel an order already marked `Paid`; verify the request is rejected with HTTP 400.

**Acceptance Scenarios**:

1. **Given** a valid order number, **When** queried by the authenticated student who owns the order, **Then** the system returns HTTP 200 with the order details, line-item breakdown, EGP amounts formatted to 2 decimal places, and current lifecycle status.
2. **Given** a guest order placed without authentication, **When** queried by a client possessing a valid 24-hour signed guest order token issued at checkout, **Then** the system returns HTTP 200 with the order details.
3. **Given** an order placed by Student A, **When** an authenticated Student B attempts to query the order via the order endpoint, **Then** the system denies access with HTTP 403 Forbidden.
4. **Given** an order queried by an unauthenticated client without a valid guest order token or session, **Then** the system returns HTTP 401 Unauthorized.
5. **Given** an order number that does not exist in the database, **When** requested by an authorized caller, **Then** the system returns HTTP 404 Not Found.
6. **Given** an unpaid order in `Pending_Payment` status owned by an authenticated student, **When** the student confirms cancellation via `POST /api/v1/orders/{orderNumber}/cancel/`, **Then** the order status transitions to `Cancelled`.
7. **Given** an order in `Paid`, `Cancelled`, or `Refunded` status, **When** a student attempts cancellation, **Then** the server rejects the request with HTTP 400 Bad Request. In the SPA, canceling an unpaid order requires an explicit confirmation modal before sending the request.

---

### User Story 4 - Guest Checkout & Seamless Authenticated Student Account Association (Priority: P2)

As an unregistered visitor applying for a prep course, I want to be able to complete checkout as a guest using my email and phone number, or automatically link the order to my existing student account if I am already logged in, so that registration barriers do not prevent me from securing my application.

**Why this priority**: Maximizes conversion rate (`KPI-001`, `BR-003`). Permitting guest checkout while seamlessly linking authenticated sessions ensures maximum flexibility without compromising account history for registered users.

**Independent Test**: Execute checkout while signed in as an authenticated student; verify the created order automatically associates the student's `User` foreign reference and appears on their `/profile` order history. Execute checkout as an unauthenticated guest; verify the order is created with the guest's contact information, a null user reference, and a 24-hour signed guest order token is returned for immediate confirmation access.

**Acceptance Scenarios**:

1. **Given** an authenticated student session in the browser, **When** the checkout form is loaded, **Then** contact fields (first name, last name, email) are pre-populated with the student's verified profile data.
2. **Given** an authenticated student submitting an order, **When** the order is persisted, **Then** the order record links the student's `User` identifier and immediately becomes visible under `/profile`.
3. **Given** an unauthenticated visitor submitting an order with valid contact details, **When** the order is created, **Then** the order record is successfully stored with a null user reference and the customer's contact details, and a 24-hour signed guest order token is provided for verification. This feature does not attach that order to an account on later signup or sign-in.

---

### User Story 5 - Real-Time Dynamic Cart Synchronization & Order Review (Priority: P3)

As a student on the checkout page, I want the order review summary to reflect real-time changes to my cart quantities or line items, and warn me if my cart becomes empty, so that I always have full visibility into what I am committing to buy before confirming the order.

**Why this priority**: Enhances transparency and error prevention (`BR-003`, Constitution Principle VI). Prevents discrepancies between cart contents and submitted checkout payloads.

**Independent Test**: Load `/create-order` with multiple items. Verify the order review table displays line-item quantities, unit prices, and computed totals. Remove an item or modify a quantity; verify the checkout summary re-computes subtotals immediately. Remove all items; verify the checkout view displays a user-friendly empty cart state with a direct button to return to the course catalog.

**Acceptance Scenarios**:

1. **Given** a user on the checkout page, **When** cart contents change, **Then** the order review table immediately updates all line items, quantities, and the total EGP amount without requiring a full page refresh.
2. **Given** all items are removed from the cart while on the checkout page, **When** the cart becomes empty, **Then** the checkout form is replaced by an empty cart message with a primary call-to-action button linking to the catalog.
3. **Given** a user reviewing the order table in English or Arabic, **When** viewing monetary amounts, **Then** amounts are formatted using standard Latin numerals with the appropriate localized currency symbol (`EGP` in English, `ج.م` in Arabic).

---

### Edge Cases

- **Cart Emptied During Active Checkout**: If a student removes all cart items or clears local storage while on Step 2 of checkout, the checkout view immediately transitions to the empty cart state, disabling submission.
- **Service Deactivation During Checkout**: If an admin deactivates an educational course (`is_active = False`) while a student has it in their active checkout session, submission fails gracefully with HTTP 400 Bad Request, citing the specific unavailable item so the student can remove it.
- **Egyptian Mobile Number Normalization**: Applicants may input Egyptian phone numbers in multiple standard variations (e.g., `+20 100 123 4567`, `01001234567`, `+201001234567`). The system normalizes numbers to canonical E.164 format (`+201001234567`) before persisting.
- **Duplicate Checkout Submissions (Double-Click)**: While an order creation request is in flight, the submission button displays a loading spinner and is disabled to prevent multiple order records for the same cart submission.
- **Database Transaction Rollback on Failure**: If any single line item fails insertion (e.g., due to database constraint or invalid product ID), the entire database transaction rolls back cleanly, leaving no orphaned order header.
- **Price Mismatch Between Client and Database**: If a client attempts to submit modified prices (e.g., via script or proxy), the server silently recalculates the order based on database prices, logging a security audit warning without honoring client figures. If catalog prices changed legitimately, the latest database price is used.
- **Missing Legal Consent**: A checkout payload with `termsAgreed` false or absent is rejected with HTTP 400 and writes no order or consent record.
- **Quantity Out of Range**: A line quantity outside the integers 1 through 10 is rejected with HTTP 400 and writes no order.
- **Billing Country Other Than Egypt**: Any billing country other than Egypt is rejected with HTTP 400 and writes no order.
- **Name Script Rejection**: A first or last name containing digits or symbols other than space, hyphen, and apostrophe is rejected on the client and with HTTP 400.
- **Order Number Collision**: If a generated `UG-YYYYMMDD-` suffix is already stored, the server draws another suffix. After 5 unsuccessful draws, the server returns HTTP 503 and writes no order.
- **Guest Order Verification Token Expiration**: Unauthenticated guests receive an HMAC signed verification token valid for 24 hours. Expired or tampered tokens return HTTP 401 Unauthorized.
- **Post-Checkout Cart Clearing**: Once `POST /api/v1/checkout/` responds with HTTP 201 Created, `cartStore` and localStorage cart entries are purged immediately to prevent accidental duplicate ordering upon back navigation.
- **CSRF Token Availability for Guests**: The React SPA HTTP client checks and ensures CSRF cookie presence via `/api/v1/auth/csrf/` interceptor prior to dispatching guest `POST /checkout/` requests.
- **Bilingual RTL Layout Switching**: When switching between English and Arabic, the two-step wizard, form fields, legal accordion, and order summary table mirror horizontally without layout breakage or horizontal overflow.
- **Pre-populated Fields for Authenticated Users**: If an authenticated student edits their contact details in the checkout form, the submitted order captures the edited contact details for that specific order without silently overwriting their core account credentials.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-006**: The client Single-Page Application (SPA) MUST provide a streamlined two-step checkout experience on the `/create-order` route managed via React Hook Form and Zod schema validation:
  - **FR-006.1**: Step 1 MUST capture applicant identification: `firstName` and `lastName` (each 2–50 characters; Arabic or Latin letters, spaces, hyphen, and apostrophe only), `email` (valid RFC email), and `phone` (valid Egyptian mobile format: `+20 1[0125][0-9]{8}` or local `01[0125][0-9]{8}`). Digits and other symbols in either name MUST be rejected before submission.
  - **FR-006.2**: Step 2 MUST capture billing details: `billingAddress` (minimum 10 characters) and `billingCountry` fixed to "Egypt" (displayed preselected; no other country is offered).
  - **FR-006.3**: Step 2 MUST require affirmative legal consent via a `termsAgreed` checkbox that is strictly **unchecked by default**. Form submission MUST be blocked if this checkbox is not actively checked by the user, satisfying Egyptian Consumer Protection Law No. 181 of 2018.
  - **FR-006.4**: Step 2 MUST provide a transparent legal disclosure accordion detailing Law 181/2018 cancellation policies (14-day statutory cancellation window, excluding operational services where fulfillment has commenced, such as UniAssist filings, translation, or embassy appointment reservations).
  - **FR-006.5**: Step 2 MUST render an order review table displaying each cart item, title, quantity, unit price, and line total formatted with standard Latin numerals and localized currency symbols (`EGP` in English, `ج.م` in Arabic).
  - **FR-006.6**: All checkout inputs, buttons, and accordion headers MUST provide visible labels, keyboard focus indicators, and touch targets of at least 44 CSS pixels per Constitution Principle VI.
  - **FR-006.7**: If the cart is empty upon visiting or navigating `/create-order`, the page MUST render the empty cart view with a link back to the catalog.
  - **FR-006.8**: Upon receiving a successful HTTP 201 Created response from `POST /api/v1/checkout/`, the client MUST immediately clear `cartStore` and local storage, transitioning to the order confirmation view displaying the assigned `orderNumber` and payment handoff information.
  - **FR-006.9**: The client application MUST ensure CSRF token readiness via the `/api/v1/auth/csrf/` interceptor before dispatching any checkout or order state mutation request.

- **FR-007**: The backend order subsystem MUST provide secure order creation, retrieval, and cancellation endpoints adhering to Clean Architecture and Single-ORM persistence:
  - **FR-007.1**: The system MUST expose `POST /api/v1/checkout/` accepting customer identification, billing details, affirmative legal consent flag, and an array of items (`productId` and `quantity`). `billingCountry` MUST equal `Egypt`. Each `quantity` MUST be an integer from 1 to 10 inclusive. `termsAgreed` MUST be true. Any violation MUST return HTTP 400 Bad Request and MUST create no order.
  - **FR-007.2**: The backend order recalculation engine MUST independently query PostgreSQL for each product's price, compute `unit_price * quantity`, and sum total amounts strictly using Python `Decimal` matching `NUMERIC(10, 2)`. Any client-supplied price or total fields MUST be ignored to mitigate STRIDE threat `TM-001`. If a catalog price changed legitimately in PostgreSQL, the updated price is applied.
  - **FR-007.3**: The system MUST reject any order containing an inactive (`is_active = False`) or non-existent product with HTTP 400 Bad Request.
  - **FR-007.4**: All database modifications for order and order-item creation MUST execute inside an atomic transaction (`transaction.atomic()`), rolling back completely upon any validation or persistence failure.
  - **FR-007.5**: Each created order MUST be assigned a unique human-readable order number formatted as `UG-YYYYMMDD-` plus exactly 8 characters drawn from `A-Z` and `2-9` (excluding `0`, `O`, `1`, and `I`). `YYYYMMDD` is the placement date in `Africa/Cairo`. If the generated number already exists, the server MUST draw another suffix. After 5 unsuccessful draws, the server MUST return HTTP 503 and MUST create no order.
  - **FR-007.6**: Newly created orders MUST default to status `Pending_Payment`.
  - **FR-007.7**: If the checkout request is submitted by an authenticated student session, the order MUST be linked to the student's `User` record; otherwise, the order MUST be stored as a guest order with a null user reference. This feature MUST NOT attach a guest order to an account by email or phone match on later signup or sign-in. Linking remains a later feature or a staff action in Django Admin.
  - **FR-007.8**: The checkout endpoint MUST return HTTP 201 Created with the generated `orderNumber`, `totalAmountEgp` (as a decimal string with 2 decimal places), and `paymentUrl` returning a relative payment handoff URL (e.g. `/orders/{orderNumber}/pay`) or stub route that prepares frontend routing for Step 08 Paymob integration. For guest orders, a signed guest order token (`GuestOrderToken`) with a 24-hour expiration generated via `django.core.signing.TimestampSigner` MUST be included in the response.
  - **FR-007.9**: The system MUST expose `GET /api/v1/orders/{orderNumber}/` returning full order metadata, line items, and current lifecycle status to the authenticated student who owns the order, or to a guest providing the verified session or signed 24-hour guest order token issued during checkout. Unauthenticated callers without a valid guest token MUST receive HTTP 401 Unauthorized. Authenticated students who do not own the order MUST receive HTTP 403 Forbidden. An authorized caller requesting an unknown order number MUST receive HTTP 404 Not Found. Staff MUST read and change other students' orders in Django Admin, not through this public endpoint.
  - **FR-007.10**: All monetary amounts in API requests and responses MUST be serialized as exact decimal strings (e.g. `"45500.00"`), forbidding JavaScript floating-point conversions.
  - **FR-007.11**: The system MUST expose `POST /api/v1/orders/{orderNumber}/cancel/` enabling an authenticated student to cancel their own order only while its status is `Pending_Payment`, transitioning it to `Cancelled`. If the order is already in `Paid`, `Cancelled`, or `Refunded` status, the request MUST be rejected with HTTP 400 Bad Request. In the SPA, cancelling an unpaid order MUST require explicit modal confirmation per Constitution Principle VI.

---

### Key Entities

- **Order**: Represents a placed booking for educational services and packages. Key attributes:
  - `id`: UUID primary key.
  - `order_number`: Unique human-readable string (indexed, format `UG-YYYYMMDD-` plus 8 characters from `A-Z` and `2-9`).
  - `user`: Foreign key to `authentication_user` (nullable, `SET_NULL` on user deletion).
  - `status`: Lifecycle state enum (`Draft`, `Pending_Payment`, `Paid`, `Cancelled`, `Failed`, `Refunded`; default `Pending_Payment`).
  - `total_egp`: Total amount in Egyptian Pounds stored as PostgreSQL `NUMERIC(10, 2)` (checked non-negative).
  - `customer_first_name`, `customer_last_name`: Text strings.
  - `customer_email`: Customer contact email address.
  - `customer_phone`: Customer Egyptian mobile number standardized to E.164.
  - `billing_name`: Customer billing name (for backward compatibility).
  - `billing_address`: Physical billing street address.
  - `billing_country`: Must be `Egypt` for every order created by this feature.
  - `terms_agreed`: Boolean indicating active affirmative legal consent under Law 181/2018.
  - `created_at`: Order placement timestamp (timezone-aware, `Africa/Cairo`).
  - `paid_at`: Payment confirmation timestamp (nullable).

- **OrderItem**: Represents an individual booked catalog product within an order. Key attributes:
  - `id`: UUID primary key.
  - `order`: Foreign key to `Order` (`CASCADE`).
  - `product`: Foreign key to `catalog_product` (`PROTECT` to prevent catalog deletion of booked items).
  - `quantity`: Integer from 1 to 10 inclusive.
  - `unit_price_egp`: Locked unit price at booking time stored as PostgreSQL `NUMERIC(10, 2)`.
  - `line_total_egp`: Recalculated line total (`quantity * unit_price_egp`) stored as `NUMERIC(10, 2)`.

- **CustomerBillingDetails**: Value object representing the billing profile captured during checkout (first name, last name, email, phone, billing address, billing country).

- **LegalConsentRecord**: Captures affirmative statutory consent under Egyptian Law 181/2018, recording user acknowledgment of non-refundable operational conditions upon commencement of service.

- **GuestOrderToken**: Cryptographically signed HMAC token generated via `django.core.signing.TimestampSigner` with a 24-hour expiration window matching payment validity, enabling the guest browser to authenticate against `GET /api/v1/orders/{orderNumber}/` without account registration.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of created orders have their line items and total amounts recalculated directly on the backend server against PostgreSQL `NUMERIC(10, 2)` product prices, completely eliminating client price manipulation.
- **SC-002**: 100% of checkout submissions require affirmative terms agreement on the client and on the server; a payload with `termsAgreed` false or missing returns HTTP 400 and persists zero orders.
- **SC-003**: The backend checkout endpoint creates the order and all associated order items in under 40 milliseconds for carts containing up to 10 items.
- **SC-004**: Order numbers are 100% unique, human-readable, indexed, and follow `UG-YYYYMMDD-` plus 8 characters from `A-Z` and `2-9`. A collision retries; the sixth failed draw returns HTTP 503 and persists nothing.
- **SC-005**: 100% of monetary amounts returned by the order and checkout APIs are formatted as fixed-scale decimal strings with 2 decimal places in Egyptian Pounds (EGP).
- **SC-006**: 100% of attempts by an authenticated student to inspect another student's order via `GET /api/v1/orders/{orderNumber}/` return HTTP 403 Forbidden. 100% of unauthenticated GETs lacking a valid 24-hour guest order token return HTTP 401 Unauthorized.
- **SC-007**: When a cart item is deactivated in the catalog, 100% of checkout requests containing that item are rejected with HTTP 400 Bad Request, preventing bookings of unavailable courses.
- **SC-008**: 100% of successful checkout submissions clear `cartStore` and localStorage immediately upon receiving HTTP 201 Created.
- **SC-009**: The checkout UI fully supports bilingual display (English LTR and Arabic RTL) with 100% compliance with 44px minimum touch targets and visible focus indicators.
- **SC-010**: 100% of cancellation requests by students on orders in `Paid`, `Cancelled`, or `Refunded` status, or on orders owned by other students, are rejected (HTTP 400 or HTTP 403), with destructive confirmation strictly required on the client.

---

## Assumptions

- **Currency Standard**: All catalog services and orders are priced and transacted strictly in Egyptian Pounds (EGP). Multi-currency conversion is out of scope for v1 per `BRL-003`.
- **Guest Checkout Eligibility**: Unregistered visitors may complete checkout. The order stores contact details, a null user, and returns a signed 24-hour guest order token for immediate verification. Associating that order with an account is out of scope for this feature and MUST NOT happen automatically when someone later signs up or signs in with the same email. A later feature or Django Admin may link it.
- **Billing Country**: v1 checkout accepts Egypt only.
- **Payment Handoff URL**: In Step 07, `paymentUrl` returns a relative handoff route (e.g. `/orders/{orderNumber}/pay`) or stub route that prepares frontend routing for Step 08 Paymob integration.
- **Catalog Price Stability During Checkout**: Catalog prices are determined by the database record at the exact moment of checkout submission (`POST /api/v1/checkout/`). If a catalog price was updated prior to checkout, the latest database price is used.
- **Payment Processing Handoff**: The checkout endpoint establishes the order in `Pending_Payment` status and provides order metadata. Payment gateway redirection, Paymob iframe/intention initialization, and webhook callbacks are handled in Step 08.
- **Receipt Delivery**: Post-payment transactional receipt emails are dispatched upon confirmed payment in Step 08.
- **Bilingual Content**: Legal terms and refund policy disclosures are provided in both English and Arabic translations in the frontend locale bundles with standard Latin numerals.
- **Client Form State**: Form state is managed in the client application and preserved across step transitions within the active browser session.
