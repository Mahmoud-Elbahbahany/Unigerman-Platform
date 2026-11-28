# Feature Specification: Paymob Payment Gateway Integration, HMAC Webhooks & Asynchronous Celery Processing

**Feature Branch**: `008-paymob-celery-worker`

**Created**: 2026-11-28

**Status**: Draft

**Input**: User description: "Docs/Specify-prompts/Specify-08-paymob-payment-gateway-and-celery-worker.md"

## Clarifications

### Session 2026-11-28

- Q: How should the database foreign key relationship between `PaymentTransaction` and `Order` be constrained upon deletion? → A: Use `models.PROTECT`. Orders linked to financial transaction records must never be deleted, preserving auditability and legal accounting records.
- Q: Where should the incoming Paymob HMAC-SHA512 signature be extracted from during webhook handling at `/api/v1/webhooks/paymob/`? → A: Multi-source fallback: Extract primarily from query parameter `?hmac=...`, falling back to HTTP header `X-Paymob-Hmac` or payload field `hmac` to ensure robust callback ingestion across Paymob notification configurations.
- Q: How should the checkout endpoint behave if Paymob's Intention API is temporarily unreachable or returns an error during order creation? → A: Persist the order in `Pending_Payment`, return HTTP 201 Created with a relative retry payment URL (e.g., `/orders/{orderNumber}/pay`), and supply a user-friendly notice indicating payment can be completed from the order view without re-entering checkout details.
- Q: What lookback time window and maximum age cutoff should the Celery Beat `reconcile_pending_orders` task evaluate? → A: Evaluate orders in `Pending_Payment` created between 30 minutes and 24 hours ago. Orders lingering in `Pending_Payment` beyond 24 hours are past the Paymob intention lifetime and transition to `Expired`.
- Q: What details and language should be used for staff notifications dispatched by `notify_staff_new_paid_order`? → A: Dispatch an English summary email to intake staff containing the order number, customer name, email, phone number, booked service packages, total amount in EGP, and a direct link to the order in Django Admin.
- Q: When an authenticated student cancels their unpaid order (`POST /api/v1/orders/{orderNumber}/cancel/`), should the platform call Paymob to cancel the payment intention? → A: Local cancellation only: Transition the order status locally to `Cancelled` and allow the Paymob payment intention to expire naturally after 24 hours, avoiding unnecessary external network coupling.

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Seamless Local Payment Execution (Priority: P1)

As an Egyptian student or parent completing an educational booking, I want to pay via Paymob using local payment rails (Egyptian debit/credit cards, Meeza, Mobile Wallets like Vodafone Cash, or Fawry reference codes) and receive instant payment confirmation, so that my enrollment in university preparatory services or language courses is secured without requiring offline bank transfers or in-person cash visits.

**Why this priority**: Core revenue collection rail and conversion driver (`BR-004`, `FR-008`, `RSK-002`, `KPI-001`, Constitution Principle IV). Digital payment integration eliminates the primary friction point and checkout abandonment in the platform, allowing students across Egypt to complete their bookings instantly.

**Independent Test**: Navigate through checkout (`/create-order`) with a populated cart and submit an order. Verify the backend creates an order in `Pending_Payment`, invokes the `PaymentGateway` abstraction (backed by `PaymobGateway`), and returns a Paymob Unified Checkout URL or client token with the exact order total converted to piasters (`amount_cents = int(order.total_amount_egp * 100)`). The client redirects to the Paymob checkout portal where test payment can be completed with cards, Meeza, or mobile wallet.

**Acceptance Scenarios**:

1. **Given** an order created in `Pending_Payment` via the checkout endpoint, **When** payment initiation is triggered, **Then** the payment engine calls Paymob's Intention API with customer contact details, billing metadata, and the exact order total in piasters (`NUMERIC(10, 2)` EGP converted to integer cents), receiving a checkout URL and token.
2. **Given** the returned Paymob checkout URL, **When** presented to the applicant's browser, **Then** the applicant is seamlessly redirected to the secure Paymob hosted portal offering cards (Visa, Mastercard, Meeza), Mobile Wallets (Vodafone Cash, Orange Money, Etisalat Cash, WE Pay, InstaPay), and Fawry.
3. **Given** a successful transaction completed by the customer on Paymob, **When** Paymob redirects the customer back to the platform's return URL, **Then** the frontend displays the order status as `Paid` (or checking payment status) without exposing internal technical details.
4. **Given** the customer cancels or abandons payment on the Paymob portal, **When** returning to the platform, **Then** the order remains in `Pending_Payment` status, and the customer is presented with an option to retry payment or access a staff-assisted payment link.
5. **Given** Paymob's Intention API is temporarily unreachable during checkout submission, **When** processed, **Then** the order is persisted in `Pending_Payment` and the response provides a relative retry payment handoff URL (`/orders/{orderNumber}/pay`), allowing payment initiation without recreating the order.

---

### User Story 2 - Cryptographic Webhook Security (HMAC-SHA512) (Priority: P1)

As the platform security architect, I want incoming payment webhook callbacks from Paymob to be cryptographically validated against an HMAC-SHA512 signature using a dedicated secret key, so that malicious actors cannot spoof payment callbacks, mark unpaid orders as paid, or launch replay attacks.

**Why this priority**: Essential financial and application security (`FR-009`, `TM-002`, Constitution Principle IV). Webhook callback spoofing is a critical vulnerability (STRIDE `TM-002`) that could lead to unauthorized service fulfillment without real financial settlement.

**Independent Test**: Send an HTTP POST request to `/api/v1/webhooks/paymob/` with a tampered, missing, or invalid HMAC signature parameter; verify the endpoint immediately responds with HTTP 401 Unauthorized, commits zero database modifications, and logs a security audit warning. Then, send a validly signed payload using `PAYMOB_HMAC_SECRET`; verify the endpoint validates the signature, transitions the corresponding order to `Paid` in PostgreSQL, and responds with HTTP 200 in under 50ms. Finally, deliver a payload with a timestamp older than 24 hours; verify it is rejected.

**Acceptance Scenarios**:

1. **Given** a webhook callback with a missing, malformed, or invalid HMAC signature, **When** processed by `/api/v1/webhooks/paymob/`, **Then** the server immediately rejects the request with HTTP 401 Unauthorized, performs zero database updates, and writes a structured security log warning.
2. **Given** an incoming webhook callback, **When** signature verification is computed, **Then** the system calculates HMAC-SHA512 strictly against the dedicated `PAYMOB_HMAC_SECRET` loaded from environment variables (Django `SECRET_KEY` is strictly prohibited as the HMAC secret per Constitution Principle IV). The signature is extracted from the `hmac` query parameter, falling back to header `X-Paymob-Hmac` or payload field `hmac`.
3. **Given** a validly signed webhook callback received within 24 hours of the provider timestamp, **When** verified, **Then** the server transitions the corresponding order to `Paid` in PostgreSQL inside an ACID transaction and returns HTTP 200 in < 50ms.
4. **Given** a webhook payload carrying a provider timestamp older than 24 hours, **When** evaluated, **Then** the request is rejected as an expired replay attempt.

---

### User Story 3 - Payment Idempotency & Duplicate Callback Protection (Priority: P1)

As the database administrator, I want duplicate or retried payment webhook deliveries to be handled idempotently inside an atomic PostgreSQL transaction, so that network retries or duplicate gateway notifications do not create duplicate payment records, double-fulfill orders, or trigger duplicate receipt emails.

**Why this priority**: Eliminates data corruption, race conditions, and duplicate post-payment fulfillment (`FR-009`, `TM-003`, Constitution Principle I & IV). Networks and payment providers frequently retry webhook notifications on transient timeouts.

**Independent Test**: Deliver an authentic, validly signed Paymob webhook callback twice. Verify that the first invocation creates a `PaymentTransaction` record with `gateway_transaction_id`, transitions the order from `Pending_Payment` to `Paid`, records `paid_at`, and enqueues background follow-up tasks. Verify that the second invocation detects the duplicate `gateway_transaction_id` in PostgreSQL, commits zero state changes, enqueues zero duplicate Celery tasks, and immediately returns HTTP 200 OK.

**Acceptance Scenarios**:

1. **Given** an incoming webhook containing a `gateway_transaction_id` that already exists in the `PaymentTransaction` table, **When** processed, **Then** the system detects the existing transaction, logs the duplicate callback event, and immediately returns HTTP 200 OK without modifying order state or enqueuing duplicate background tasks.
2. **Given** an incoming valid webhook for an order that is currently `Pending_Payment`, **When** the transaction indicates payment success, **Then** the system transitions `Order.status` to `Paid`, sets `paid_at`, and inserts the `PaymentTransaction` record atomically within a single `transaction.atomic()` database block, enforcing `models.PROTECT` on `PaymentTransaction.order`.
3. **Given** an unhandled database exception or database lock during order state transition, **When** caught, **Then** the entire transaction rolls back cleanly, leaving no partial state, and returns HTTP 500 so that Paymob will retry delivery.

---

### User Story 4 - Asynchronous Receipt Delivery via Celery Worker (Priority: P2)

As a student who just completed payment, I want to receive an itemized confirmation receipt email in my preferred language (English or Arabic) within seconds of payment, so that I have formal proof of purchase, clear next steps, and physical branch onboarding details.

**Why this priority**: Vital for customer onboarding, statutory compliance, and performance isolation (`FR-010`, `CMP-007`, Constitution Principle IV & V). Offloading email delivery to Celery workers guarantees that synchronous webhook handlers respond under 50ms without being slowed down by external SMTP latency.

**Independent Test**: Trigger a successful payment webhook callback for an order placed in Arabic. Check the Celery task broker in Redis and the Celery worker process. Verify that the task `send_payment_receipt_email` is picked up from Redis, renders the localized Arabic receipt template with itemized courses and order number, and dispatches the email via SMTP over TLS. Verify that `notify_staff_new_paid_order` sends an English administrative summary to staff with student contact details and a direct Django Admin link. Simulate an SMTP server failure; verify that Celery retries with exponential backoff up to 3 times before logging the error in PostgreSQL.

**Acceptance Scenarios**:

1. **Given** an order successfully transitioning to `Paid` inside the webhook transaction, **When** the database transaction commits, **Then** post-payment Celery tasks (`send_payment_receipt_email` and `notify_staff_new_paid_order`) are enqueued into the Redis broker.
2. **Given** the Celery background worker, **When** executing `send_payment_receipt_email`, **Then** it generates an itemized receipt containing order number, purchased educational services, paid amount in EGP, and branch onboarding instructions in the student's selected language (English or Arabic).
3. **Given** the Celery background worker, **When** executing `notify_staff_new_paid_order`, **Then** it dispatches an English notification email to the intake team containing the order number, customer name, email, phone, booked packages, total EGP, and a direct URL to the order in Django Admin.
4. **Given** email dispatch, **When** communicating with the mail server, **Then** the message is transmitted via transactional SMTP over TLS using credentials on the free tier per Constitution Principle IV.
5. **Given** a transient SMTP network failure, **When** task execution fails, **Then** Celery automatically retries the task up to 3 times using exponential backoff before recording an error record in PostgreSQL.

---

### User Story 5 - Automated Payment Reconciliation via Celery Beat (Priority: P2)

As a platform operations specialist and financial auditor, I want a periodic background reconciliation job to query Paymob for orders remaining in `Pending_Payment` for between 30 minutes and 24 hours, so that orders whose webhook notifications were dropped due to network blips are automatically reconciled and fulfilled without manual student support intervention, while expired orders are cleanly retired.

**Why this priority**: Mitigates dropped webhook callbacks and network partition risks (`TRK-002`, `FR-010`, Constitution Principle IV). Public internet routing disruptions between Paymob and the backend server must not leave paid students indefinitely stuck in an unpaid state.

**Independent Test**: Place an order in `Pending_Payment` and manually backdate its creation timestamp to 35 minutes ago. Simulate a completed payment at Paymob for this order without firing a webhook. Execute the Celery Beat scheduled task `reconcile_pending_orders`. Verify the task detects the stale pending order, queries the Paymob Transaction API, discovers the successful payment, transitions the order to `Paid`, creates the `PaymentTransaction` record, and enqueues customer receipt emails. Backdate an unpaid order to 25 hours ago; verify the reconciliation task transitions it to `Expired`.

**Acceptance Scenarios**:

1. **Given** a scheduled interval executed by Celery Beat, **When** `reconcile_pending_orders` runs, **Then** it queries PostgreSQL for all orders in `Pending_Payment` status created between 30 minutes and 24 hours ago.
2. **Given** a pending order identified by the reconciliation job within the active window, **When** the worker queries Paymob's Transaction Inquiry API, **Then** if Paymob reports the transaction as successful, the system executes the idempotent payment fulfillment logic, updating the order to `Paid` and triggering Celery receipt delivery.
3. **Given** a pending order created more than 24 hours ago, **When** evaluated by the reconciliation job, **Then** the order status is transitioned to `Expired` as the 24-hour Paymob intention window has elapsed.

---

### User Story 6 - Pluggable Payment Gateway Abstraction & Future Provider Readiness (Priority: P3)

As the system architect, I want all payment interactions isolated behind an abstract base class `PaymentGateway`, so that new payment providers (such as FawryPay direct or international credit card processors) can be added in the future without modifying core order management models, database tables, or checkout workflows.

**Why this priority**: Architectural maintainability and clean modular design (`ADR-003`, `ASM-002`, `FR-008`, Constitution Principles IV & VII). Decoupling PSP vendor specifics from core domain logic prevents vendor lock-in and protects the order subsystem.

**Independent Test**: Inspect the payment architecture. Verify that `PaymentGateway` defines an Abstract Base Class (ABC) with `@abstractmethod` signatures for `create_intention`, `verify_webhook`, and `process_webhook_payload`. Verify that `PaymobGateway` is implemented as a concrete adapter implementing these methods. Implement a test mock gateway; verify that the order engine interacts exclusively with the ABC interface.

**Acceptance Scenarios**:

1. **Given** the payment module architecture, **When** inspected, **Then** it provides an abstract base class `PaymentGateway` defining standardized signatures for `create_intention(order)`, `verify_webhook(request_data, hmac_signature)`, and `process_webhook_payload(payload)`.
2. **Given** the primary Paymob integration, **When** implemented, **Then** `PaymobGateway` subclasses `PaymentGateway` and encapsulates all Paymob-specific API payload conversions, intention generation, signature hashing, and payload normalization.
3. **Given** future requirements for an alternative or secondary gateway, **When** introduced, **Then** the core `Order` model, database schema, and `/checkout/` orchestration logic remain entirely unchanged.

---

### Edge Cases

- **Paymob Intention API Temporary Outage**: If Paymob's Intention API is unreachable or returns a 5xx error during checkout submission, the order is safely persisted in `Pending_Payment`, and the API returns HTTP 201 Created with a relative payment retry URL (`/orders/{orderNumber}/pay`), allowing the applicant to initiate payment later without re-entering checkout details.
- **Unpaid Order Self-Service Cancellation Lifecycle**: When a student cancels their own unpaid order (`POST /api/v1/orders/{orderNumber}/cancel/`), the order transitions locally to `Cancelled`. The active Paymob payment intention is left to expire naturally after 24 hours without initiating external cancellation network calls.
- **Order Age Exceeding 24-Hour Payment Window**: Orders that remain in `Pending_Payment` for longer than 24 hours without successful payment confirmation are marked `Expired` by the periodic reconciliation task, freeing reserved inventory or scheduling slots.
- **Dropped Webhook Callback**: When an internet route blip prevents Paymob from reaching `/api/v1/webhooks/paymob/`, the order remains `Pending_Payment`. The scheduled periodic Celery Beat task `reconcile_pending_orders` queries Paymob's Transaction API for all orders in `Pending_Payment` between 30 minutes and 24 hours old and executes fulfillment (`TRK-002`).
- **Signature Verification Failure (Tampering / Spoofing)**: If an incoming webhook payload has a missing, altered, or incorrect HMAC signature, the endpoint immediately halts processing, returns HTTP 401 Unauthorized, writes a structured audit warning, and performs zero database changes (`TM-002`). Signature extraction checks `?hmac=` query parameter with fallback to `X-Paymob-Hmac` header or payload `hmac`.
- **Provider Replay Attacks (> 24 Hours)**: Any webhook callback carrying a transaction timestamp older than 24 hours from current time is rejected, mitigating replay attacks on expired transactions.
- **Duplicate Callback Deliveries (Network Retries)**: Paymob may retry webhook delivery upon slow network ACKs. The `gateway_transaction_id` unique database constraint ensures that duplicate deliveries are recognized inside the transaction; the endpoint returns HTTP 200 OK immediately and skips duplicate fulfillment or email tasks (`TM-003`).
- **Payment Decline or Insufficient Funds**: If Paymob's webhook payload reports a declined, failed, or cancelled transaction, `Order.status` remains `Pending_Payment` (or transitions to `Failed`), a `PaymentTransaction` record with status `FAILED` is inserted, and no customer confirmation email is dispatched.
- **Sub-50ms Latency SLA Enforcement**: The webhook view must never execute synchronous network requests (such as SMTP email dispatch, synchronous staff notifications, or third-party CRM calls). It must commit the ACID database transaction, enqueue Celery tasks to Redis, and immediately return HTTP 200 OK.
- **Cardholder Data Protection (Zero Storage)**: Raw Primary Account Numbers (PAN), CVV/CVC codes, expiration dates, or magnetic track data MUST NEVER be received, stored, or logged on UniGerman infrastructure. Only masked representations (e.g. `**** **** **** 1234`), card brand, and Paymob transaction tokens are permitted.
- **Handling Paymob Processing Fees**: Paymob's 2.75% + EGP 3.00 transaction fee is an operational finance expense (`BRD.md` §8.3) and MUST NOT be added to or subtracted from the student's order line items or displayed as an editable charge.
- **Assisted Checkout Link for Abandoned Sessions**: When a student encounters difficulty completing payment on their own device (`RSK-002`), intake advisors in Django Admin can generate or retrieve an active Paymob payment intention link to send to the student via email.
- **Transient Celery / Redis Failure During Webhook Commit**: The order `Paid` status is committed inside the database transaction. If Redis is temporarily unreachable for task dispatch, the database commit succeeds, and the scheduled `reconcile_pending_orders` or retry monitor ensures follow-up tasks are scheduled.
- **SMTP Free-Tier Limits and Backoff**: If the transactional email provider rate limits or experiences temporary downtime, the Celery task retries up to 3 times with exponential backoff before logging an error row in PostgreSQL, strictly avoiding paid billing tiers per Constitution Principle IV.
- **Bilingual Email Rendering**: The student's preferred language (`en` or `ar`) captured during checkout determines whether English or Arabic HTML/plain-text templates are rendered for the receipt.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-008**: The payment subsystem MUST provide a pluggable payment gateway abstraction engine utilizing Paymob as the primary gateway:
  - **FR-008.1**: The system MUST implement an abstract base class `PaymentGateway(ABC)` defining abstract methods:
    - `create_intention(self, order: Order) -> PaymentIntentionResult`
    - `verify_webhook(self, request_data: dict, hmac_signature: str) -> bool`
    - `process_webhook_payload(self, payload: dict) -> PaymentTransactionResult`
  - **FR-008.2**: The system MUST implement `PaymobGateway` as a concrete subclass of `PaymentGateway`, interfacing with Paymob's Intention API.
  - **FR-008.3**: `PaymobGateway` MUST convert order totals in Egyptian Pounds (`NUMERIC(10, 2)`) to Egyptian piasters/cents (`amount_cents = int(order.total_amount_egp * 100)`) prior to dispatching intention requests, completely avoiding floating-point imprecision per Constitution Principle I.
  - **FR-008.4**: Supported local Egyptian payment rails through Paymob MUST include: Egyptian Credit/Debit Cards (Visa, Mastercard), Meeza cards, Mobile Wallets (Vodafone Cash, Orange Money, Etisalat Cash, WE Pay, InstaPay), and Fawry reference codes per `BR-004`.
  - **FR-008.5**: Calling `/api/v1/checkout/` MUST create the order in `Pending_Payment` and return the Paymob Unified Checkout redirect URL and client token in the response payload. If Paymob's Intention API is temporarily unreachable, the order MUST be persisted in `Pending_Payment` and the response MUST return a relative payment retry URL (`/orders/{orderNumber}/pay`) without failing order creation.
  - **FR-008.6**: The platform MUST NOT receive, store, or log raw credit card numbers (PAN), CVV/CVC security codes, or magnetic stripe/chip data. All payment card inputs MUST be hosted directly on Paymob's PCI-DSS Level 1 compliant infrastructure.
  - **FR-008.7**: Payment gateway transaction fees (typically 2.75% + EGP 3.00) MUST be modeled as operational cost overhead per `BRD.md` §8.3 and MUST NOT be itemized or added to the student's order price.
  - **FR-008.8**: The backend MUST enable staff via Django Admin to retrieve or trigger a fresh Paymob payment link for an unpaid order to recover dropped checkouts (`RSK-002`). Unpaid order cancellation by a student transitions the order locally to `Cancelled` without external Paymob API calls.

- **FR-009**: The backend MUST provide a secure, idempotent webhook notification endpoint at `/api/v1/webhooks/paymob/`:
  - **FR-009.1**: The webhook endpoint MUST verify incoming callbacks using HMAC-SHA512 against the dedicated `PAYMOB_HMAC_SECRET` loaded from environment variables. Using Django's `SECRET_KEY` for webhook verification is STRICTLY FORBIDDEN per Constitution Principle IV. The endpoint MUST extract the signature from `?hmac=` query parameter, falling back to header `X-Paymob-Hmac` or payload field `hmac`.
  - **FR-009.2**: If the computed HMAC signature does not match the received signature, the endpoint MUST immediately return HTTP 401 Unauthorized, log a security warning, and execute zero database modifications.
  - **FR-009.3**: Webhook notifications carrying a provider timestamp older than 24 hours MUST be rejected to prevent replay attacks per Constitution Principle IV.
  - **FR-009.4**: Webhook processing MUST execute inside a PostgreSQL ACID transaction (`transaction.atomic()`). The foreign key relationship `PaymentTransaction.order` MUST enforce `on_delete=models.PROTECT`. The system MUST check whether the `gateway_transaction_id` already exists in `PaymentTransaction`. If found, the callback is treated as a duplicate; the system logs the event, makes no status updates, enqueues no duplicate tasks, and returns HTTP 200 OK.
  - **FR-009.5**: Upon receiving a valid, unrecorded webhook, the system MUST independently verify that `payload.amount_cents == int(order.total_egp * 100)` and `payload.currency == "EGP"` to prevent price tampering attacks (`TM-001`/`TM-002`). If an amount or currency mismatch is detected, the system MUST record `PaymentTransaction` with status `AMOUNT_MISMATCH`, reject the transition to `Paid`, log a critical audit alert, and return HTTP 400 Bad Request. If the payload indicates payment success (`success == True` and `is_void == False` and amounts match), the system MUST:
    - Transition `Order.status` from `Pending_Payment` to `Paid`.
    - Record `paid_at` with the current Cairo timestamp.
    - Insert a record into `PaymentTransaction` with `gateway_transaction_id`, masked card/account info, amount in EGP, and `SUCCESS` status.
  - **FR-009.6**: Upon receiving a valid webhook indicating payment failure or decline, the system MUST record a `PaymentTransaction` with status `FAILED`, keeping the order in `Pending_Payment` (or marking `Failed`) without dispatching receipt emails.
  - **FR-009.7**: The webhook endpoint MUST achieve a p95 response time of < 50ms, offloading all subsequent workflows to Celery workers.

- **FR-010**: Post-payment workflows and periodic reconciliation MUST be dispatched to asynchronous Celery background workers using Redis as the message broker:
  - **FR-010.1**: Celery workers and Redis broker MUST run within the 6-service Docker Compose topology on the backend server (`CMP-007`).
  - **FR-010.2**: The Celery task `send_payment_receipt_email` MUST dispatch an itemized receipt email to the student via transactional SMTP over TLS within 30 seconds of payment confirmation.
  - **FR-010.3**: The receipt email MUST be formatted in the customer's selected language (Arabic or English) and include the human-readable order number, itemized educational services, total amount in EGP, and branch onboarding details.
  - **FR-010.4**: If the SMTP dispatch fails, Celery MUST retry the task up to 3 times with exponential backoff before recording an error record in the PostgreSQL error table per Constitution Principle IV. Email operations MUST remain within the provider's free tier.
  - **FR-010.5**: The Celery task `notify_staff_new_paid_order` MUST notify student intake advisors of the newly confirmed booking via an English summary email containing the order number, customer name, email, phone number, booked service packages, total amount in EGP, and a direct link to the order in Django Admin.
  - **FR-010.6**: The Celery Beat periodic task `reconcile_pending_orders` MUST run on a scheduled interval (every 15 minutes), querying Paymob's Transaction Inquiry API for orders that have remained in `Pending_Payment` between 30 minutes and 24 hours. If confirmed paid on Paymob, the order is fulfilled; if older than 24 hours without payment, the order transitions to `Expired` (`TRK-002`).

---

### Key Entities

- **PaymentTransaction**: Represents an individual financial transaction or webhook event received from a payment provider. Key attributes:
  - `id`: UUID primary key.
  - `order`: Foreign key to `Order` (`on_delete=models.PROTECT`).
  - `gateway_provider`: String/Enum (e.g., `PAYMOB`).
  - `gateway_transaction_id`: String (unique index across table, enforced for idempotency).
  - `amount_egp`: PostgreSQL `NUMERIC(10, 2)` representing transacted amount in Egyptian Pounds.
  - `amount_cents`: BigInteger/Integer representing transacted amount in piasters/cents.
  - `currency`: String fixed to `EGP`.
  - `payment_method`: String indicating rail (`CARD`, `MEEZA`, `WALLET`, `FAWRY`).
  - `masked_pan`: Masked payment identifier (e.g., `**** **** **** 1234` or masked mobile wallet number; strictly no raw cardholder data).
  - `status`: String/Enum (`SUCCESS`, `PENDING`, `FAILED`, `CANCELLED`, `REFUNDED`).
  - `is_refund`: Boolean indicating whether this transaction represents a refund.
  - `created_at`: Timezone-aware creation timestamp (`Africa/Cairo`).
  - `raw_payload`: JSON field storing normalized gateway response for auditing (sanitized of sensitive authentication credentials).

- **Order (Payment State Extensions)**: Extends the Order entity with payment tracking:
  - `status`: State enum (`Draft`, `Pending_Payment`, `Paid`, `Cancelled`, `Failed`, `Expired`, `Refunded`).
  - `paid_at`: Timezone-aware timestamp (`Africa/Cairo`) set upon confirmed payment receipt.
  - `payment_intention_id`: String storing the provider's intention or token reference.
  - `locale`: Customer chosen language (`ar`, `en`; default `ar`) determining receipt email language.

- **PaymentIntentionResult**: Value object produced by `PaymentGateway.create_intention()` containing:
  - `intention_id`: Unique gateway reference string.
  - `checkout_url`: Unified checkout redirect URL for the client.
  - `client_token`: Client authentication token for hosted portal/SDK.
  - `amount_cents`: Total amount in piasters.

- **PaymentTransactionResult**: Value object produced by `PaymentGateway.process_webhook_payload()` containing:
  - `gateway_transaction_id`: External provider transaction ID.
  - `order_number`: Platform order number reference.
  - `is_success`: Boolean indicating payment outcome.
  - `amount_cents`: Transaction amount in cents.
  - `payment_method`: Resolved payment rail.
  - `masked_pan`: Masked card/wallet identifier.
  - `timestamp`: Gateway transaction timestamp.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of incoming webhook notifications are cryptographically verified using HMAC-SHA512 against `PAYMOB_HMAC_SECRET`; 100% of unauthenticated, missing, or tampered signatures are rejected with HTTP 401 Unauthorized.
- **SC-002**: The webhook endpoint achieves a p95 response time of under 50 milliseconds across all processed callbacks, offloading email and staff alerts entirely to background workers.
- **SC-003**: 100% of duplicate webhook deliveries for the same `gateway_transaction_id` are processed idempotently, creating zero duplicate payment records, triggering zero duplicate emails, and returning HTTP 200 OK.
- **SC-004**: Zero primary account numbers (PAN), CVV/CVC codes, or magnetic track data are stored anywhere in the platform's database, cache, or application logs (100% PCI scope avoidance).
- **SC-005**: 100% of customer payment receipt emails are dispatched within 30 seconds of payment confirmation in the student's designated language (Arabic or English).
- **SC-006**: 100% of orders lingering in `Pending_Payment` between 30 minutes and 24 hours that have successful payments recorded at Paymob are reconciled automatically by Celery Beat within 15 minutes of the reconciliation job executing; 100% of unpaid orders exceeding 24 hours transition to `Expired`.
- **SC-007**: 100% of monetary transactions are stored in PostgreSQL as `NUMERIC(10, 2)` and converted to exact integer piasters for Paymob without floating-point math.

---

## Assumptions

- **Primary Gateway**: Paymob is the sole active payment provider for v1, abstracted behind the `PaymentGateway` interface to permit future secondary gateways without database or order logic refactoring (`ASM-002`, `ADR-003`).
- **Payment Rails Supported**: Egyptian Credit/Debit Cards (Visa, Mastercard), Meeza cards, Mobile Wallets (Vodafone Cash, Orange Money, Etisalat Cash, WE Pay, InstaPay), and Fawry cash collections are supported through Paymob's Unified Checkout.
- **Hosted Portal (Zero PCI Storage)**: The customer completes sensitive card/wallet entry on Paymob's hosted checkout portal; UniGerman servers never touch raw card numbers or CVV.
- **Dedicated Webhook Secret**: `PAYMOB_HMAC_SECRET` is provisioned via environment variables on the backend server. Django's `SECRET_KEY` is never used for webhook verification.
- **Processing Fee Treatment**: The payment gateway fee (2.75% + EGP 3.00) is a platform operational expense and is never passed as an itemized line item to the student (`BRD.md` §8.3).
- **Worker Infrastructure**: Celery workers and Redis broker are maintained within the backend server Docker Compose topology (`CMP-007`).
- **SMTP Free Tier**: Transactional receipt emails are sent over TLS using a free-tier SMTP provider; tasks retry up to 3 times on transient failures before recording errors in PostgreSQL.
- **Staff Refund Administration**: Refunds are initiated manually by authorized staff within Django Admin; the student SPA does not expose self-service refunds in v1 per Constitution Principle IV.
