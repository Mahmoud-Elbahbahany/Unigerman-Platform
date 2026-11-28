# Tasks: Two-Step Checkout Engine & Server-Side Order Recalculation

**Input**: Design documents from `specs/007-checkout-order-engine/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/checkout-api.yaml`, `quickstart.md`)  
**Prerequisites**: `plan.md` (complete), `spec.md` (complete), `research.md` (complete), `data-model.md` (complete), `contracts/` (complete), `quickstart.md` (complete)

## Format: `- [ ] [ID] [P?] [Story?] Description with file path`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Maps task to user story from `spec.md` (`[US1]`, `[US2]`, `[US3]`, `[US4]`, `[US5]`)
- Every task includes an explicit, actionable description, target file path, and exact citations to `data-model.md` where field constraints apply.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Scaffolding project directories, API client contracts, and type definitions for checkout and order subsystems.

- [X] T001 [P] Scaffold Clean Architecture directory structure (`domain/`, `application/`, `infrastructure/`) in `backend/orders/` and initialize domain entities in `backend/orders/domain/entities.py`
- [X] T002 [P] Create frontend checkout component directory structure (`frontend/src/components/checkout/`) and define TypeScript interfaces in `frontend/src/types/checkout.ts` citing `contracts/checkout-api.yaml`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core ORM models, database migrations, cryptographic guest token services, order number collision handling, Zod validation schemas, and bilingual localization.

**⚠️ CRITICAL**: No user story work can begin until this foundational phase is complete.

- [X] T003 Update `Order` and `OrderItem` ORM models in `backend/orders/infrastructure/models.py` citing `data-model.md §2.1 & §2.2` (`Order.order_number`, `Order.user`, `Order.status`, `Order.total_egp`, `Order.customer_first_name`, `Order.customer_last_name`, `Order.customer_email`, `Order.customer_phone`, `Order.billing_address`, `Order.billing_country`, `Order.terms_agreed`, `Order.created_at`, `Order.paid_at`, `OrderItem.quantity`, `OrderItem.unit_price_egp`, `OrderItem.line_total_egp`, and constraints `chk_order_total_non_negative`, `chk_order_item_quantity_range`, `chk_order_item_price_non_negative`, `chk_order_item_line_total_non_negative`)
- [X] T004 Generate and apply database migration `0003_checkout_order_enhancements.py` in `backend/orders/migrations/0003_checkout_order_enhancements.py`
- [X] T005 [P] Implement `GuestOrderTokenService` in `backend/orders/infrastructure/tokens.py` citing `data-model.md §4.1` for 24-hour cryptographic signing and verification of guest tokens via `django.core.signing.TimestampSigner`
- [X] T006 [P] Implement collision-resistant order number generator (`UG-YYYYMMDD-XXXXXXXX` Base32, retry max 5) in `backend/orders/application/order_number_generator.py` citing `data-model.md §2.1` (`Order.order_number`)
- [X] T007 [P] Implement Zod validation schemas (`step1ContactSchema`, `step2BillingSchema`, `checkoutPayloadSchema`) in `frontend/src/schemas/checkoutSchema.ts` citing `data-model.md §4.2`
- [X] T008 [P] Add bilingual translations for checkout steps, form labels, validation errors, and Law 181/2018 refund disclosures in `frontend/src/locales/en/translation.json` and `frontend/src/locales/ar/translation.json`

**Checkpoint**: Foundational layer complete — user story implementations can now begin.

---

## Phase 3: User Story 1 - Streamlined Two-Step Checkout Submission with Affirmative Legal Consent (Priority: P1) 🎯 MVP

**Goal**: Provide a guided 2-step checkout flow on `/create-order` capturing student contact and billing information with mandatory affirmative consent under Egyptian Law 181/2018, persisting the order and immediately clearing the client cart.

**Independent Test**: Complete `/create-order` with valid applicant and Egyptian phone details. Attempt submission with the terms checkbox unchecked; verify submission is blocked with an inline error. Check the box and submit; verify the order is placed, `POST /api/v1/checkout/` responds with HTTP 201 Created containing the assigned `orderNumber`, the client cart is immediately emptied, and the order confirmation view renders with relative payment handoff preparation.

### Tests for User Story 1

- [X] T009 [P] [US1] Create unit tests for Zod checkout validation schemas, Egyptian phone regex, and name sanitization in `frontend/tests/unit/checkoutSchema.test.ts`
- [X] T010 [P] [US1] Create automated integration tests for `POST /api/v1/checkout/` validating affirmative terms consent enforcement, country restriction, and payload validation in `backend/tests/test_checkout_submission.py` citing `contracts/checkout-api.yaml`

### Implementation for User Story 1

- [X] T011 [P] [US1] Implement DRF serializers (`CheckoutRequestItemSerializer`, `CheckoutRequestSerializer`, `CheckoutResponseSerializer`) in `backend/orders/infrastructure/serializers.py` citing `contracts/checkout-api.yaml`
- [X] T012 [US1] Implement `CheckoutView` (`POST /api/v1/checkout/`) in `backend/orders/infrastructure/views.py` and register in `backend/orders/infrastructure/urls.py` and `backend/config/urls.py`
- [X] T013 [P] [US1] Implement `ContactStep.tsx` (Step 1 form with visible labels and ≥44px touch targets) in `frontend/src/components/checkout/ContactStep.tsx`
- [X] T014 [P] [US1] Implement `LegalConsentAccordion.tsx` (Law 181/2018 disclosure) and `BillingStep.tsx` (Step 2 form with unchecked consent checkbox) in `frontend/src/components/checkout/BillingStep.tsx` and `frontend/src/components/checkout/LegalConsentAccordion.tsx`
- [X] T015 [P] [US1] Implement `CheckoutReviewTable.tsx` rendering line items, quantities, and EGP prices in `frontend/src/components/checkout/CheckoutReviewTable.tsx`
- [X] T016 [US1] Implement `CheckoutWizard.tsx` managing step navigation, CSRF pre-fetch, and form submission in `frontend/src/components/checkout/CheckoutWizard.tsx`
- [X] T017 [US1] Implement `OrderConfirmationView.tsx` with relative payment handoff preparation and update `frontend/src/pages/CheckoutPage.tsx` to mount the wizard and immediately purge `cartStore.clearCart()` on HTTP 201 Created

**Checkpoint**: User Story 1 is fully functional and testable independently as the core checkout MVP.

---

## Phase 4: User Story 2 - Server-Side Price Recalculation & Tamper Rejection (Priority: P1)

**Goal**: Mitigate STRIDE threat `TM-001` by recalculating all line-item prices, quantities, and order totals directly from PostgreSQL `NUMERIC(10, 2)` columns using Python `Decimal`, discarding client-submitted prices and rejecting inactive products.

**Independent Test**: Send an HTTP POST to `/api/v1/checkout/` with a payload attempting to set the price of a 45,500.00 EGP product to 1.00 EGP. Verify that the server ignores the submitted price, queries PostgreSQL `catalog_product.price_egp`, and calculates the order total as 45,500.00 EGP. Verify inactive products return HTTP 400.

### Tests for User Story 2

- [X] T018 [P] [US2] Create automated integration tests in `backend/tests/test_order_price_recalculation.py` verifying tampered client prices are dropped and recalculated from database records, verifying inactive product rejection, and testing atomic rollback on failure

### Implementation for User Story 2

- [X] T019 [US2] Implement `CheckoutService` in `backend/orders/application/checkout_service.py` performing PostgreSQL product lookup inside `transaction.atomic()`, verifying `is_active`, recalculating line items and totals with Python `Decimal`, and persisting `Order` and `OrderItem` records citing `data-model.md §2.1 & §2.2` (`Order.total_egp`, `OrderItem.unit_price_egp`, `OrderItem.line_total_egp`)
- [X] T020 [US2] Integrate `CheckoutService` into `CheckoutView` in `backend/orders/infrastructure/views.py` ensuring client-supplied price fields are dropped and database totals returned

**Checkpoint**: User Stories 1 AND 2 are both functional and testable independently.

---

## Phase 5: User Story 3 - Order Status, Lifecycle Inspection & Self-Service Cancellation (Priority: P2)

**Goal**: Provide secure order retrieval via `GET /api/v1/orders/{orderNumber}/` with multi-tenant access control and enable authenticated students to self-service cancel unpaid (`Pending_Payment`) orders via `POST /api/v1/orders/{orderNumber}/cancel/` with confirmation.

**Independent Test**: Query an order using its order number with the owning student or signed guest token; verify HTTP 200 with full details. Query with an unrelated student; verify HTTP 403. Query as an unauthenticated caller without token; verify HTTP 401. Submit a cancellation request for an unpaid order; verify status transitions to `Cancelled`. Attempt to cancel a paid order; verify HTTP 400 rejection.

### Tests for User Story 3

- [X] T021 [P] [US3] Create integration tests in `backend/tests/test_order_status_and_cancellation.py` covering `GET /orders/{orderNumber}/` access control (owner/guest token vs stranger 403/401) and `POST /orders/{orderNumber}/cancel/` unpaid state transitions

### Implementation for User Story 3

- [X] T022 [P] [US3] Implement `OrderDetailSerializer` and `OrderItemResponseSerializer` in `backend/orders/infrastructure/serializers.py` citing `contracts/checkout-api.yaml`
- [X] T023 [US3] Implement `OrderQueryService` in `backend/orders/application/order_query_service.py` validating student ownership or signed guest token
- [X] T024 [US3] Implement `OrderCancellationService` in `backend/orders/application/cancellation_service.py` checking `Order.status == Pending_Payment` and transitioning to `Cancelled` inside `transaction.atomic()` with `select_for_update()` citing `data-model.md §3`
- [X] T025 [US3] Implement `OrderDetailView` (`GET /api/v1/orders/{orderNumber}/`) and `OrderCancelView` (`POST /api/v1/orders/{orderNumber}/cancel/`) in `backend/orders/infrastructure/views.py` and register in `backend/orders/infrastructure/urls.py`
- [X] T026 [P] [US3] Implement `OrderCancelModal.tsx` in `frontend/src/components/checkout/OrderCancelModal.tsx` with destructive action confirmation, configure cancellation visibility in `OrderConfirmationView.tsx` (`isAuthenticated && user?.email === order.customerEmail`), and update `frontend/src/services/orderService.ts` to support `getOrder` and `cancelOrder`

**Checkpoint**: User Stories 1, 2, and 3 are functional and testable independently.

---

## Phase 6: User Story 4 - Guest Checkout & Seamless Authenticated Student Account Association (Priority: P2)

**Goal**: Enable unregistered visitors to checkout as guests with a 24-hour signed verification token, while automatically linking authenticated student sessions to their user account.

**Independent Test**: Submit checkout while logged in as a student; verify the created order links `user_id` and appears on `/profile`. Submit checkout as a guest; verify `user_id` is null, contact info is stored, and a 24-hour signed `GuestOrderToken` is returned.

### Tests for User Story 4

- [X] T027 [P] [US4] Create automated tests in `backend/tests/test_guest_checkout_token.py` verifying guest order placement with `user = null`, signed guest token generation, and account pre-population for authenticated sessions

### Implementation for User Story 4

- [X] T028 [US4] Update `CheckoutService` in `backend/orders/application/checkout_service.py` to link `order.user = request.user` if authenticated, or generate `GuestOrderToken` if anonymous citing `data-model.md §2.1` (`Order.user`)
- [X] T029 [US4] Update `frontend/src/components/checkout/ContactStep.tsx` to pre-populate student name and email from `useAuth` session while allowing editable order contact values

**Checkpoint**: User Stories 1 through 4 are functional and testable independently.

---

## Phase 7: User Story 5 - Real-Time Dynamic Cart Synchronization & Order Review (Priority: P3)

**Goal**: Synchronize the checkout order review table dynamically with active cart state, displaying standard Latin numerals with localized currency symbols (`EGP` / `ج.م`), and transitioning to `EmptyCartView` if all items are removed.

**Independent Test**: Navigate to `/create-order` with multiple items. Modify item quantities; verify line items and order total update immediately. Remove all items; verify view transitions to the empty cart state with a return-to-catalog button.

### Tests for User Story 5

- [X] T030 [P] [US5] Create Vitest tests in `frontend/tests/components/cartCheckoutSync.test.tsx` verifying dynamic subtotal recalculation and transition to `EmptyCartView` when cart is emptied

### Implementation for User Story 5

- [X] T031 [US5] Connect `CheckoutReviewTable.tsx` and `CheckoutPage.tsx` to `useCart` store, ensuring real-time subtotal updates, currency formatting in EGP with standard Latin numerals, and automatic transition to `EmptyCartView` upon cart empty

**Checkpoint**: All 5 user stories are functional and testable independently.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Automated test verification, linting, format validation, and manual scenario walkthrough.

- [X] T032 [P] Run end-to-end backend tests (`pytest backend/tests/test_checkout_submission.py backend/tests/test_order_price_recalculation.py backend/tests/test_order_status_and_cancellation.py backend/tests/test_guest_checkout_token.py`) and verify 100% pass rate
- [X] T033 [P] Run frontend test suites (`npm run test -- frontend/tests/`) and execute Ruff and ESLint checks (`ruff check backend/` and `npm run lint --prefix frontend`)
- [X] T034 Execute manual scenario walkthrough from `specs/007-checkout-order-engine/quickstart.md` verifying tamper rejection, Law 181/2018 validation, guest token lookup, and self-service cancellation

---

## Dependencies & Execution Order

### Phase Dependencies
- **Setup (Phase 1)**: Can start immediately.
- **Foundational (Phase 2)**: Depends on Phase 1 — **BLOCKS all user stories**.
- **User Stories (Phase 3+)**: Depend on Foundational Phase completion.
  - Can proceed sequentially in priority order (P1 → P2 → P3).
  - Or in parallel across stories once Foundational Phase completes.
- **Polish (Phase 8)**: Depends on all user story implementations being complete.

### User Story Dependencies
- **US1 (P1)**: Depends on Foundational Phase (T003–T008). Core checkout wizard and endpoint.
- **US2 (P1)**: Integrates with US1 `CheckoutView` and `CheckoutService` to enforce server-side recalculation.
- **US3 (P2)**: Extends US1/US2 with order detail lookup and cancellation services.
- **US4 (P2)**: Refines US1/US2 with guest token generation and account association.
- **US5 (P3)**: Enhances US1 frontend review table with dynamic cart synchronization.

---

## Parallel Execution Opportunities

```bash
# Foundational Phase Parallel Tasks:
Task: "T005 Implement GuestOrderTokenService in backend/orders/infrastructure/tokens.py"
Task: "T006 Implement order number generator in backend/orders/application/order_number_generator.py"
Task: "T007 Implement Zod validation schemas in frontend/src/schemas/checkoutSchema.ts"
Task: "T008 Add bilingual translations in frontend/src/locales/en/translation.json and ar/translation.json"

# User Story 1 Parallel Tasks:
Task: "T009 Create unit tests for Zod checkout validation schemas in frontend/src/tests/checkoutSchema.test.ts"
Task: "T010 Create integration tests for POST /api/v1/checkout/ in backend/tests/test_checkout_submission.py"
Task: "T011 Implement DRF serializers in backend/orders/infrastructure/serializers.py"
Task: "T013 Implement ContactStep.tsx in frontend/src/components/checkout/ContactStep.tsx"
Task: "T014 Implement LegalConsentAccordion.tsx and BillingStep.tsx in frontend/src/components/checkout/"
Task: "T015 Implement CheckoutReviewTable.tsx in frontend/src/components/checkout/CheckoutReviewTable.tsx"
```

---

## Implementation Strategy

### MVP First (User Story 1 & 2)
1. Complete Phase 1 (Setup) and Phase 2 (Foundational models, migration, schemas, translations).
2. Complete Phase 3 (US1: Guided 2-step checkout flow, affirmative consent, cart clearing).
3. Complete Phase 4 (US2: Server-side recalculation, tamper mitigation `TM-001`).
4. **VALIDATE MVP**: Run `backend/tests/test_checkout_submission.py` and `backend/tests/test_order_price_recalculation.py`.

### Incremental Feature Additions
1. Add Phase 5 (US3: Order status retrieval and student cancellation).
2. Add Phase 6 (US4: Guest token cryptography and account pre-population).
3. Add Phase 7 (US5: Real-time cart synchronization).
4. Run Phase 8 (Polish, test suites, quickstart verification).
