# Tasks: Paymob Payment Gateway Integration, HMAC Webhooks & Asynchronous Celery Processing

**Input**: Design documents from `specs/008-paymob-celery-worker/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/payment-api.yaml`, `quickstart.md`)  
**Prerequisites**: `plan.md` (complete), `spec.md` (complete), `research.md` (complete), `data-model.md` (complete), `contracts/` (complete), `quickstart.md` (complete)

## Format: `- [ ] [ID] [P?] [Story?] Description with file path`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Maps task to user story from `spec.md` (`[US1]`, `[US2]`, `[US3]`, `[US4]`, `[US5]`, `[US6]`)
- Every task includes an explicit, actionable description, target file path, and exact citations to `data-model.md` where field constraints apply.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Scaffolding payment gateway abstraction modules, environment configurations, and frontend type definitions.

- [X] T001 [P] Configure Paymob environment variables (`PAYMOB_API_KEY`, `PAYMOB_PUBLIC_KEY`, `PAYMOB_SECRET_KEY`, `PAYMOB_HMAC_SECRET`, `PAYMOB_INTEGRATION_ID`) and Redis/Celery queue settings in `backend/config/settings.py` citing `research.md §1 & §4`
- [X] T002 [P] Create payment gateway abstraction module directories in `backend/orders/domain/` and `backend/orders/infrastructure/gateways/` and define TypeScript payment response types in `frontend/src/types/payment.ts` citing `contracts/payment-api.yaml`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core ORM models, database migrations, domain ports, and state machine transition rules.

**⚠️ CRITICAL**: No user story work can begin until this foundational phase is complete.

- [X] T003 Implement `PaymentGateway(ABC)` domain port and value objects (`PaymentIntentionResult`, `PaymentTransactionResult`) in `backend/orders/domain/payment_gateway.py` citing `data-model.md §4.1`
- [X] T004 Define `PaymentTransaction` ORM model and extend `Order` with `payment_intention_id`, `locale` (choices `ar`/`en`, default `ar`), and `Order.Status.EXPIRED` in `backend/orders/infrastructure/models.py` citing `data-model.md §2.1 & §2.2` (`PaymentTransaction.id`, `PaymentTransaction.order`, `PaymentTransaction.gateway_provider`, `PaymentTransaction.gateway_transaction_id`, `PaymentTransaction.amount_egp`, `PaymentTransaction.amount_cents`, `PaymentTransaction.currency`, `PaymentTransaction.payment_method`, `PaymentTransaction.masked_pan`, `PaymentTransaction.status`, `PaymentTransaction.is_refund`, `PaymentTransaction.raw_payload`, `PaymentTransaction.created_at`, `Order.status`, `Order.payment_intention_id`, `Order.locale`, and constraints `chk_payment_tx_amount_non_negative`, `chk_payment_tx_cents_non_negative`, `idx_payment_tx_gateway_id`)
- [X] T005 Generate and execute database migration `0004_payment_transaction_and_order_expired.py` in `backend/orders/migrations/0004_payment_transaction_and_order_expired.py`
- [X] T006 [P] Update domain state machine transitions in `backend/orders/domain/state_machine.py` citing `data-model.md §3` for transitions from `Pending_Payment` to `Paid`, `Failed`, and `Expired`
- [X] T007 [P] Register `PaymentTransaction` in Django Admin with read-only audit controls in `backend/orders/infrastructure/admin.py` citing `data-model.md §2.1`

**Checkpoint**: Foundational layer complete — user story implementations can now begin.

---

## Phase 3: User Story 1 - Seamless Local Payment Execution (Priority: P1) 🎯 MVP

**Goal**: Enable students to pay via Paymob local rails (Cards, Meeza, Wallets, Fawry), converting EGP to piasters and returning the Unified Checkout URL during checkout.

**Independent Test**: Submit `/api/v1/checkout/` with items in cart. Verify backend creates order in `Pending_Payment`, calls Paymob Intention API with exact piasters (`int(total_egp * 100)`), and returns Paymob Unified Checkout portal URL with fallback retry handoff URL (`/orders/{orderNumber}/pay/`).

### Tests for User Story 1

- [X] T008 [P] [US1] Create unit tests for Paymob Intention API client and amount conversion in `backend/tests/test_paymob_gateway.py` citing `contracts/payment-api.yaml`

### Implementation for User Story 1

- [X] T009 [US1] Implement `PaymobGateway.create_intention()` in `backend/orders/infrastructure/gateways/paymob.py` converting `NUMERIC(10, 2)` EGP to integer piasters (`int(order.total_egp * 100)`) and calling Paymob Intention API citing `data-model.md §4.1` and `contracts/payment-api.yaml`
- [X] T010 [US1] Integrate `PaymobGateway.create_intention()` into `CheckoutService.process_checkout()` in `backend/orders/application/checkout_service.py` to populate `payment_intention_id` and return `paymentUrl` with fallback retry route citing `data-model.md §2.2` (`Order.payment_intention_id`)
- [X] T011 [US1] Implement payment retry endpoint `POST /api/v1/orders/{orderNumber}/pay/` in `backend/orders/infrastructure/views.py` and register in `backend/orders/infrastructure/urls.py` citing `contracts/payment-api.yaml`
- [X] T012 [P] [US1] Update frontend checkout service and order confirmation view in `frontend/src/services/orderService.ts` and `frontend/src/components/checkout/OrderConfirmationView.tsx` to handle Paymob checkout redirection URL with retry handoff button

**Checkpoint**: User Story 1 is functional and testable independently as the checkout-to-payment handoff MVP.

---

## Phase 4: User Story 2 - Cryptographic Webhook Security (HMAC-SHA512) (Priority: P1)

**Goal**: Cryptographically validate incoming Paymob webhooks at `/api/v1/webhooks/paymob/` using HMAC-SHA512 and `PAYMOB_HMAC_SECRET`, rejecting spoofing attempts (`TM-002`) and replays older than 24 hours.

**Independent Test**: Send POST to `/api/v1/webhooks/paymob/` with invalid HMAC signature; verify HTTP 401 Unauthorized and zero DB changes. Deliver validly signed payload; verify signature verification succeeds and returns HTTP 200 in < 50ms. Deliver payload older than 24 hours; verify rejection.

### Tests for User Story 2

- [X] T013 [P] [US2] Create unit and integration tests for HMAC-SHA512 signature verification, missing/tampered header rejection (401), and 24-hour expiration in `backend/tests/test_paymob_webhook_security.py` citing `research.md §2`

### Implementation for User Story 2

- [X] T014 [US2] Implement HMAC-SHA512 verification algorithm and attribute concatenation in `PaymobGateway.verify_webhook()` in `backend/orders/infrastructure/gateways/paymob.py` using `PAYMOB_HMAC_SECRET` from environment citing `research.md §2`
- [X] T015 [US2] Implement `PaymobWebhookView` (`POST /api/v1/webhooks/paymob/`) in `backend/orders/infrastructure/views.py` with multi-source signature extraction (query param `?hmac=` with header/body fallback), `authentication_classes = []`, and `permission_classes = [AllowAny]`, registering route in `backend/orders/infrastructure/urls.py` citing `contracts/payment-api.yaml`

**Checkpoint**: User Stories 1 AND 2 are functional; webhooks are cryptographically authenticated.

---

## Phase 5: User Story 3 - Payment Idempotency & Duplicate Callback Protection (Priority: P1)

**Goal**: Ensure duplicate webhook deliveries for the same `gateway_transaction_id` inside PostgreSQL ACID transactions commit zero state changes and enqueue zero duplicate Celery tasks (`TM-003`).

**Independent Test**: Send identical valid webhook callback twice. Verify the first delivery updates `Order.status` to `Paid`, records `paid_at`, and creates `PaymentTransaction`. Verify the second delivery detects the existing `gateway_transaction_id`, commits zero changes, and immediately returns HTTP 200 OK.

### Tests for User Story 3

- [X] T016 [P] [US3] Create integration tests for webhook idempotency, duplicate callback recognition, and ACID rollback on error in `backend/tests/test_paymob_webhook_idempotency.py` citing `spec.md` (US3)

### Implementation for User Story 3

- [X] T017 [US3] Implement `PaymentService.process_webhook()` in `backend/orders/application/payment_service.py` with `select_for_update()`, idempotency check against `PaymentTransaction.gateway_transaction_id`, mandatory server-side assertions verifying `payload.amount_cents == int(order.total_egp * 100)` and `payload.currency == "EGP"` (recording `status='AMOUNT_MISMATCH'` and returning HTTP 400 on price tampering), `Order.status` transition to `Paid`, and `paid_at` timestamp inside `transaction.atomic()` citing `data-model.md §2.1 & §2.2` (`PaymentTransaction.gateway_transaction_id`, `PaymentTransaction.status`, `PaymentTransaction.amount_egp`, `Order.status`, `Order.paid_at`)
- [X] T018 [US3] Integrate `PaymentService` into `PaymobWebhookView` in `backend/orders/infrastructure/views.py` ensuring HTTP 200 is returned immediately upon duplicate detection and achieving < 50ms SLA citing `research.md §3`

**Checkpoint**: Core payment settlement pipeline (Stories 1, 2, and 3) is complete, secure, and idempotent.

---

## Phase 6: User Story 4 - Asynchronous Receipt Delivery via Celery Worker (Priority: P2)

**Goal**: Deliver itemized payment receipts to students via SMTP over TLS in their chosen language (Arabic/English) within 30 seconds of payment confirmation, and alert intake advisors via English notification email.

**Independent Test**: Simulate successful payment callback. Verify `send_payment_receipt_email` is enqueued in Redis DB 1, picked up by Celery worker, and sends email over TLS. Verify `notify_staff_new_paid_order` sends staff notification email. Simulate SMTP failure; verify Celery retries up to 3 times with exponential backoff.

### Tests for User Story 4

- [X] T019 [P] [US4] Create automated unit tests for Celery email receipt generation, locale formatting, and staff notifications in `backend/tests/test_celery_payment_tasks.py` citing `quickstart.md §Scenario 4`

### Implementation for User Story 4

- [X] T020 [P] [US4] Create bilingual HTML and plain-text payment receipt email templates (`receipt_en.html`, `receipt_ar.html`, `receipt_en.txt`, `receipt_ar.txt`) and staff notification template in `backend/orders/templates/emails/` citing `spec.md` (US4)
- [X] T021 [US4] Implement `send_payment_receipt_email` and `notify_staff_new_paid_order` tasks in `backend/orders/infrastructure/tasks.py` with SMTP over TLS and exponential backoff retry (max 3), and create `backend/orders/tasks.py` to re-export tasks for Celery autodiscovery (`app.autodiscover_tasks()`) citing `plan.md §10`
- [X] T022 [US4] Connect post-commit task dispatch in `PaymentService.process_webhook()` in `backend/orders/application/payment_service.py` via `transaction.on_commit()` to enqueue tasks to Redis DB 1 citing `research.md §4`

**Checkpoint**: Post-payment customer communication and staff notifications are fully asynchronous and fault-tolerant.

---

## Phase 7: User Story 5 - Automated Payment Reconciliation via Celery Beat (Priority: P2)

**Goal**: Run periodic background reconciliation task `reconcile_pending_orders` every 15 minutes, querying Paymob for orders in `Pending_Payment` between 30 minutes and 24 hours (`TRK-002`), fulfilling paid orders and marking orders > 24 hours as `Expired`.

**Independent Test**: Backdate order in `Pending_Payment` to 35 minutes ago. Execute `reconcile_pending_orders`. Verify task queries Paymob Transaction API, updates order to `Paid`, creates `PaymentTransaction`, and triggers receipt email. Backdate order to 25 hours ago; verify status transitions to `Expired`.

### Tests for User Story 5

- [X] T023 [P] [US5] Create unit tests for periodic reconciliation, Paymob Transaction Inquiry parsing, and 24-hour expiration transitions in `backend/tests/test_payment_reconciliation.py` citing `quickstart.md §Scenario 5`

### Implementation for User Story 5

- [X] T024 [US5] Implement Paymob Transaction Inquiry API client method in `PaymobGateway.query_transaction()` in `backend/orders/infrastructure/gateways/paymob.py` citing `research.md §5`
- [X] T025 [US5] Implement `reconcile_pending_orders` periodic task in `backend/orders/infrastructure/tasks.py` with batch slice limit `[:50]` and bulk `.update(status='Expired')` for orders older than 24 hours, executing idempotent fulfillment on confirmed payments citing `data-model.md §2.2` (`Order.status`)
- [X] T026 [US5] Configure Celery Beat schedule for `reconcile_pending_orders` (every 15 minutes) in `backend/config/settings.py` and `backend/config/celery.py` citing `research.md §5`

**Checkpoint**: Dropped callback recovery is fully automated; stale orders cleanly expire.

---

## Phase 8: User Story 6 - Pluggable Payment Gateway Abstraction & Future Provider Readiness (Priority: P3)

**Goal**: Ensure the payment engine is decoupled behind `PaymentGateway(ABC)` so secondary payment providers can be introduced without modifying core order management models or tables (`ADR-003`, `ASM-002`).

**Independent Test**: Verify that a test mock gateway implementing `PaymentGateway(ABC)` can be configured and consumed by `CheckoutService` and `PaymentService` without touching `Order` models or database schemas.

### Tests for User Story 6

- [X] T027 [P] [US6] Create unit tests verifying `PaymentGateway(ABC)` interface compliance and mock gateway swappability in `backend/tests/test_payment_gateway_abstraction.py` citing `research.md §6`

### Implementation for User Story 6

- [X] T028 [US6] Implement dynamic gateway factory or provider registry in `backend/orders/infrastructure/gateways/factory.py` allowing provider resolution without modifying core checkout or order models citing `research.md §6`

**Checkpoint**: Gateway boundary is completely abstracted and multi-provider ready.

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Documentation, audit logging security verification, and end-to-end scenario validation.

- [X] T029 [P] Add Paymob integration settings and environment variable documentation in `backend/README.md`
- [X] T030 [P] Verify structured JSON logging for all payment events ensuring zero cardholder data or secrets are logged in `backend/orders/infrastructure/views.py` citing Constitution Principle V
- [X] T031 Run full automated test suite (`pytest`) and validate all 5 scenarios in `specs/008-paymob-celery-worker/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies
- **Phase 1 (Setup)**: Can start immediately.
- **Phase 2 (Foundational)**: Depends on Phase 1; BLOCKS all User Stories.
- **Phase 3 (US1 - MVP)**: Depends on Phase 2; establishes checkout payment intention handoff.
- **Phase 4 (US2 - HMAC Webhooks)**: Depends on Phase 2; can be developed in parallel with US1.
- **Phase 5 (US3 - Idempotency)**: Depends on Phase 4 (requires webhook view and gateway verification).
- **Phase 6 (US4 - Celery Workers)**: Depends on Phase 5 (post-commit fulfillment).
- **Phase 7 (US5 - Celery Beat Reconciliation)**: Depends on Phase 5 (fulfillment engine) and Phase 6 (email tasks).
- **Phase 8 (US6 - Gateway Abstraction)**: Depends on Phase 2 and Phase 3.
- **Phase 9 (Polish)**: Depends on all user stories being complete.

### Parallel Execution Opportunities
- `T001` & `T002` can execute in parallel during Setup.
- `T006` & `T007` can execute in parallel during Foundational.
- Unit/contract tests (`T008`, `T013`, `T016`, `T019`, `T023`, `T027`) can run in parallel before or alongside their respective story tasks.
- Frontend adjustments (`T012`) can execute in parallel with backend intention service (`T009`, `T010`).
- Email templates (`T020`) can be written in parallel with worker task logic (`T021`).

---

## Implementation Strategy

### MVP Scope (User Story 1 Only)
1. Complete Phase 1: Setup (`T001`, `T002`)
2. Complete Phase 2: Foundational (`T003` - `T007`)
3. Complete Phase 3: User Story 1 (`T008` - `T012`)
4. **VALIDATE MVP**: Verify checkout initiates Paymob Intention API and redirects to Paymob portal.

### Full Delivery Sequence
1. Foundation & MVP (US1: Checkout Intention).
2. Security & Settlement (US2: HMAC Verification, US3: ACID Idempotency).
3. Background Automation (US4: Celery Receipt Emails, US5: Celery Beat Reconciliation).
4. Architecture & Polish (US6: Gateway Factory, Documentation, Full Verification).
