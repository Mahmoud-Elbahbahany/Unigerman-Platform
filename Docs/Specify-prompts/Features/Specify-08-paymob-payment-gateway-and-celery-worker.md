# Feature Specification Prompt: Paymob Payment Gateway Integration, HMAC Webhooks & Asynchronous Celery Processing

> **Prompt File:** `Docs/Specify-prompts/Specify-08-paymob-payment-gateway-and-celery-worker.md`  
> **Execution Order:** Step 08 of 10  
> **Suggested Branch Name:** `008-paymob-celery-worker`  
> **Target Feature Directory:** `specs/008-paymob-celery-worker`  
> **Prerequisites:** Step 07 (`specs/007-checkout-order-engine`)  
> **Primary Components:** `CMP-003` (Order & Payment Gateway Abstraction Engine), `CMP-007` (Celery Background Worker & Redis Broker)  
> **Primary Requirements & References:** `BR-004`, `FR-008`, `FR-009`, `FR-010`, `ADR-003`, `TM-002`, `TM-003`, `TRK-002`, `RSK-002`, `KPI-001`, `openapi.yaml` (`/checkout/`, `/webhooks/paymob/`), Constitution Principles I, IV, V, VII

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
The lack of integrated digital payment rails in the legacy application was a primary operational bottleneck, forcing students into offline bank transfers or cash office visits. Egyptian students and parents demand seamless local payment rails: Egyptian debit/credit cards (Visa, Mastercard, Meeza), Mobile Wallets (Vodafone Cash, Orange Money, Etisalat Cash, WE Pay, InstaPay), and Fawry reference codes. The payment engine must be decoupled behind a pluggable `PaymentGateway` abstraction to allow future multi-provider routing. Webhook ingestion must be cryptographically secured using **HMAC-SHA512** to prevent callback spoofing (STRIDE `TM-002`), operate idempotently to prevent duplicate fulfillment (STRIDE `TM-003`), and dispatch post-payment customer receipt emails asynchronously via **Celery** workers.

### 2. Detailed Scope
- **In Scope:**
  - Pluggable `PaymentGateway` Abstract Base Class (ABC):
    ```python
    class PaymentGateway(ABC):
        @abstractmethod
        def create_intention(self, order: Order) -> PaymentIntentionResult: ...
        @abstractmethod
        def verify_webhook(self, request_data: dict, hmac_signature: str) -> bool: ...
        @abstractmethod
        def process_webhook_payload(self, payload: dict) -> PaymentTransactionResult: ...
    ```
  - `PaymobGateway` Concrete Implementation:
    - Integration with Paymob Intention API: converts EGP decimal amounts to Egyptian piasters/cents (`amount_cents = int(order.total_amount_egp * 100)`), passes order reference and customer billing details, and receives payment token and Unified Checkout URL.
    - Supported payment rails: Credit/Debit Cards, Meeza, Mobile Wallets, and Fawry.
  - Payment Flow Integration in `/api/v1/checkout/`:
    - Generates Paymob intention immediately after order creation in `Pending_Payment` status.
    - Returns redirect URL / client checkout token to React SPA.
  - Webhook Ingestion Endpoint (`POST /api/v1/webhooks/paymob/`):
    - **HMAC-SHA512 Verification:** Computes HMAC signature using dedicated `PAYMOB_HMAC_SECRET` from environment variables (Django `SECRET_KEY` is strictly prohibited as the HMAC secret). Mismatched signatures immediately return HTTP 401 Unauthorized.
    - **Timestamp Expiration:** Webhooks older than 24 hours based on provider timestamp are rejected.
    - **ACID Transaction & Idempotency:** Inside a PostgreSQL transaction, checks if `gateway_transaction_id` already exists in `PaymentTransaction`. If duplicate, skips state transition and returns HTTP 200. If new and transaction indicates success, transitions `Order.status` to `Paid`, records `paid_at`, and inserts `PaymentTransaction` record.
    - **Card Data Ban:** Zero storage of primary account numbers (PAN), CVV/CVC codes, or magnetic stripe data. Storing Paymob transaction IDs, masked card brand, and amounts is permitted.
    - **Performance SLA:** Returns HTTP 200 in < 50ms, offloading all subsequent workflows.
  - Asynchronous Celery Worker via Redis:
    - Task: `send_payment_receipt_email`: Dispatches an itemized receipt email to the student via transactional SMTP over TLS in their preferred language (English or Arabic), with retry backoff (up to 3 retries).
    - Task: `notify_staff_new_paid_order`: Alerts intake advisors to commence dossier processing.
    - Celery Beat periodic task: `reconcile_pending_orders`: Checks Paymob API for orders lingering in `Pending_Payment` for > 30 minutes to mitigate dropped webhook callbacks (`TRK-002`).
- **Analysis binding (must survive into spec.md):**
  - Sources: `ADR-003`, `ASM-002`, `BR-004`, `STK-08`, `BRD.md` §8.3 payment fees, `SRS.md` `FR-008`–`FR-010`.
  - `ASM-002`: Paymob is the first provider behind `PaymentGateway` so a later PSP does not change order tables. Rails: Visa, Mastercard, Meeza, Vodafone Cash, Orange Money, Etisalat Cash, WE Pay, InstaPay, and Fawry.
  - Do not build fee calculation into the product price. Paymob’s typical 2.75% + EGP 3.00 is a finance cost, not a line item the student edits.
  - `RSK-002` mitigation includes a staff-triggered payment link by email when the browser checkout cannot finish. Card data stays at Paymob (`STK-08` / PCI).
- **Out of Scope:**
  - Direct credit card form fields hosted on UniGerman's domain (PCI-DSS Scope reduction: Paymob hosted checkout handles card inputs).
  - Stripe integration (excluded in v1 by product specification).

---

## User Scenarios & Acceptance Criteria

### User Story 1 — Seamless Local Payment Execution (Priority: P1)
As an Egyptian student completing enrollment, I want to select Paymob and pay via Meeza, credit card, Vodafone Cash, or Fawry so that my enrollment is confirmed immediately.

**Independent Test:**
Proceed through checkout. Select payment. Verify the API calls Paymob Intention API and redirects the browser to the Paymob Unified Checkout portal with the exact EGP amount converted to piasters.

**Acceptance Scenarios:**
1. **Given** a valid order created in `Pending_Payment`, **When** the checkout intention is initiated, **Then** the server communicates with Paymob and returns the checkout URL to the frontend.
2. **Given** the Paymob checkout portal, **When** the customer pays via Meeza card or Mobile Wallet, **Then** Paymob issues an HTTP POST webhook callback to `/api/v1/webhooks/paymob/`.
3. **Given** a successful transaction, **When** the student is redirected back to the platform, **Then** the order status shows `Paid`.

---

### User Story 2 — Cryptographic Webhook Security (HMAC-SHA512) (Priority: P1)
As the security architect, I want incoming webhooks validated against Paymob's HMAC-SHA512 signature using an isolated secret, so that malicious spoofing attacks cannot mark orders as paid.

**Independent Test:**
Send a mock webhook POST to `/api/v1/webhooks/paymob/` with an invalid HMAC signature. Verify the server returns HTTP 401 Unauthorized and does not change order status. Send a validly signed payload and verify order status transitions to `Paid`.

**Acceptance Scenarios:**
1. **Given** a webhook callback with a missing, tampered, or invalid HMAC signature, **When** processed, **Then** the endpoint returns HTTP 401 Unauthorized and logs a security warning.
2. **Given** a webhook callback with a valid HMAC-SHA512 signature matching `PAYMOB_HMAC_SECRET`, **When** processed, **Then** the order is marked `Paid` in PostgreSQL and returns HTTP 200 in < 50ms.
3. **Given** a webhook payload received more than 24 hours after the provider timestamp, **When** evaluated, **Then** it is rejected to prevent replay attacks.

---

### User Story 3 — Payment Idempotency & Duplicate Callback Protection (Priority: P1)
As the database administrator, I want duplicate webhook deliveries handled idempotently, so that network retries do not create multiple payment records or duplicate receipt emails.

**Independent Test:**
Deliver the identical valid webhook callback twice. Verify that the first delivery updates the order to `Paid` and enqueues a Celery receipt task. Verify that the second delivery detects the existing `gateway_transaction_id`, commits zero changes, and immediately returns HTTP 200.

**Acceptance Scenarios:**
1. **Given** a webhook with a `gateway_transaction_id` that already exists in `PaymentTransaction`, **When** received, **Then** the API recognizes the duplicate, logs the event, and returns HTTP 200 without duplicate email tasks.
2. **Given** any unexpected database exception during order transition, **When** caught, **Then** the transaction rolls back cleanly and returns HTTP 500 so the payment gateway will retry.

---

### User Story 4 — Asynchronous Receipt Delivery via Celery (Priority: P2)
As a student who just paid, I want to receive an itemized confirmation email in Arabic or English within seconds, so that I have a formal receipt and clear next steps.

**Independent Test:**
Simulate successful webhook execution. Check Celery task logs. Verify that the `send_payment_receipt_email` task is picked up from Redis, connects via SMTP over TLS, and delivers a receipt formatted in the student's selected language.

**Acceptance Scenarios:**
1. **Given** an order transitioning to `Paid`, **When** the database transaction commits, **Then** a Celery task is enqueued in Redis containing the `order_id` and student locale.
2. **Given** the Celery worker, **When** the task executes, **Then** an email with itemized services, order number, and physical branch onboarding instructions is sent via SMTP.
3. **Given** temporary SMTP server failure, **When** the task fails, **Then** Celery automatically retries with exponential backoff up to 3 times before recording an error in PostgreSQL.

---

## Requirements & Business Rules

### Functional & Technical Requirements
- **FR-008:** Pluggable `PaymentGateway` abstraction interface utilizing Paymob as primary gateway.
- **FR-009:** Process Paymob webhook notifications at `/api/v1/webhooks/paymob/`, accepting them only after verifying Paymob HMAC-SHA512 signature.
- **FR-010:** Post-payment workflows dispatched to background Celery workers using Redis broker.
- **BR-004:** Egyptian Payment Gateway Integration (Cards, Meeza, Wallets, Fawry).
- **ADR-003:** Paymob Gateway Integration, Gateway Abstraction & Celery Async Workers.
- **TM-002 & TM-003:** Mitigate webhook callback spoofing and replay attacks via HMAC and transaction deduplication.
- **TRK-002:** Mitigation of dropped callbacks via periodic Celery reconciliation.
- **RSK-002:** Elimination of checkout drop-off by providing functional local Egyptian payment rails.
- **NFR-005:** pytest covers HMAC verification, idempotent `Paid` transitions, and the reconciliation task. Playwright covers the return from Paymob checkout. Both run in the Specify-01 CI gate. Tests must never persist card numbers or CVV.

### Constitutional Constraints (Constitution v1.6.0)
- **Principle IV:** `PaymentGateway` abstract base class. Dedicated `PAYMOB_HMAC_SECRET` from environment (never Django `SECRET_KEY`). No card number, CVV, or track data stored. Transitions to `Paid` inside a DB transaction with idempotency. Reject webhooks older than 24 hours. Receipts dispatched via Celery over TLS. Free SMTP tier.
- **Principle V:** Celery worker and Redis broker part of identical Docker Compose topology.

---

## Edge Cases & Error Handling
1. **Dropped Webhook Callback:** If a network blip prevents Paymob from reaching the server, the periodic Celery reconciliation job queries Paymob's Transaction API for all orders in `Pending_Payment` for > 30 minutes, reconciling paid transactions automatically.
2. **Partial Payment or Failed Status:** If Paymob reports a failed or declined transaction, `Order.status` remains `Pending_Payment` (or transitions to `Failed`), and an informative failure status is recorded in `PaymentTransaction` without dispatching confirmation emails.
3. **Webhook Response Timeout:** The webhook view must never execute synchronous external network calls (such as SMTP email dispatch or slow analytics); it must offload everything to Celery to guarantee sub-50ms HTTP 200 responses.

---

## Success Criteria & Measurable Outcomes
- **SC-001:** 100% of incoming webhooks verified with HMAC-SHA512; unauthenticated webhooks rejected with HTTP 401.
- **SC-002:** Webhook endpoint p95 response time is < 50ms.
- **SC-003:** Zero duplicate orders or duplicate receipt emails generated under duplicate webhook tests.
- **SC-004:** Zero credit card numbers or CVV codes persisted anywhere in database tables or logs.
