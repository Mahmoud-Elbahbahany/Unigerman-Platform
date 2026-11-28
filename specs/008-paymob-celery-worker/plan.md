# Implementation Plan: Paymob Payment Gateway Integration, HMAC Webhooks & Asynchronous Celery Processing

**Branch**: `008-paymob-celery-worker` | **Date**: 2026-11-28 | **Spec**: [spec.md](file:///run/media/mahmoud-g-m/__Chaos__10011_11/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/008-paymob-celery-worker/spec.md) | **Constitution**: [constitution.md](file:///run/media/mahmoud-g-m/__Chaos__10011_11/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/.specify/memory/constitution.md)

---

## 1. Summary

Implement digital payment rails, cryptographic webhook verification, and background worker processing for the UniGerman platform (`CMP-003`: Order & Payment Gateway Abstraction Engine; `CMP-007`: Celery Background Worker & Redis Broker):

1. **Pluggable Payment Gateway Abstraction**: Implement `PaymentGateway(ABC)` in `backend/orders/domain/payment_gateway.py` defining standardized interfaces for `create_intention()`, `verify_webhook()`, and `process_webhook_payload()`. Implement `PaymobGateway` in `backend/orders/infrastructure/gateways/paymob.py` integrating with Paymob's Unified Checkout Intention API (`POST https://accept.paymob.com/v1/intention/`), converting EGP amounts from PostgreSQL `NUMERIC(10, 2)` to exact integer piasters (`int(order.total_egp * 100)`) and returning the unified payment portal URL to the client.
2. **Cryptographic Webhook Ingestion, Security Assertions & Idempotent Processing**: Expose `POST /api/v1/webhooks/paymob/` to receive asynchronous transaction notifications from Paymob. Authenticate requests using HMAC-SHA512 calculated against a dedicated `PAYMOB_HMAC_SECRET` (Django `SECRET_KEY` strictly forbidden per Constitution Principle IV). Execute within a PostgreSQL ACID transaction with row-level locking (`select_for_update()`), enforcing callback idempotency via a unique index on `PaymentTransaction.gateway_transaction_id` (`TM-003`). `PaymentService` performs mandatory server-side assertions verifying that `payload.amount_cents == int(order.total_egp * 100)` and `payload.currency == "EGP"` to prevent price-tampering attacks. Upon validation, transitions `Order.status` to `Paid`, records `paid_at`, and targets `< 50ms` webhook response latency.
3. **Asynchronous Post-Payment Workflows via Celery**: Upon transaction commit, dispatch Celery tasks via the Redis message broker (`CELERY_BROKER_URL = redis://.../1`). `send_payment_receipt_email` accepts `order.order_number`, reads the customer's persisted checkout language from `Order.locale` (Arabic or English) internally from the database record, and delivers an itemized receipt via transactional SMTP over TLS with exponential retries (up to 3 attempts). `notify_staff_new_paid_order` alerts intake advisors with customer contact details and a direct Django Admin order link.
4. **Celery Beat Periodic Order Reconciliation**: Implement a scheduled background task `reconcile_pending_orders` running every 15 minutes within the single worker container (`--beat`). It performs bulk retirement of orders in `Pending_Payment` older than 24 hours to `Expired`, and queries a bounded batch (`[:50]`) of pending orders between 30 minutes and 24 hours old via Paymob's Transaction Inquiry API (`TRK-002`) to prevent worker starvation and API rate limits. Confirmed transactions are fulfilled automatically.

---

## 2. Problem Statement

The lack of integrated digital payment rails in the legacy application was a primary operational bottleneck, forcing students into offline bank transfers or cash office visits. Egyptian students and parents require local payment rails: Egyptian debit/credit cards (Visa, Mastercard, Meeza), Mobile Wallets (Vodafone Cash, Orange Money, Etisalat Cash, WE Pay, InstaPay), and Fawry reference codes.

Furthermore, digital payment processing introduces security and resilience risks:
- **Callback Spoofing (`TM-002`)**: Attackers could forge fake payment notifications to mark unpaid orders as `Paid`.
- **Price & Currency Tampering**: Attackers could initiate a checkout intention for a nominal sum (e.g. 1.00 EGP) referencing a high-value order (e.g. 45,500.00 EGP) and exploit valid gateway signatures to fulfill unpaid balances.
- **Duplicate Callback Execution (`TM-003`)**: Network retries from payment gateways could cause race conditions, duplicate fulfillment, or repeated receipt emails.
- **Dropped Webhooks (`TRK-002`)**: Transient public internet routing disruptions could prevent notifications from reaching the server, leaving paid students in an unpaid state.
- **PCI Scope & Data Leakage**: Handling raw card numbers (PAN) or CVVs would impose PCI-DSS Level 1 compliance burdens and legal liabilities.

---

## 3. Goals & Non-Goals

### 3.1 Goals
- **Pluggable Architecture**: Decouple payment gateway specifics from core `Order` domain logic using an Abstract Base Class (`PaymentGateway`).
- **Paymob Unified Checkout**: Interface with Paymob's Intention API, activating Egyptian Credit/Debit Cards, Meeza, Mobile Wallets, and Fawry.
- **Cryptographic HMAC Security**: Validate 100% of incoming webhooks with HMAC-SHA512 using `PAYMOB_HMAC_SECRET` from environment variables, returning HTTP 401 on signature mismatches.
- **Server-Side Monetary Verification**: Enforce that incoming webhook `amount_cents` and `currency` match database `total_egp` and `EGP`, preventing price tampering.
- **Strict Idempotency & ACID Transactions**: Ensure duplicate callbacks for existing `gateway_transaction_id` return HTTP 200 without creating duplicate records or emails.
- **Target Sub-50ms Webhook Latency**: Target p95 webhook response times under 50ms by deferring all email and notification workflows to Celery workers via `transaction.on_commit()`.
- **Bilingual Transactional Receipts**: Deliver itemized receipt emails in Arabic or English based on `Order.locale` via SMTP over TLS within 30 seconds of payment.
- **Automated Drop Recovery**: Reconcile orders in `Pending_Payment` between 30 minutes and 24 hours via periodic Celery Beat polling with batch bounding (`[:50]`) and bulk expiration (`TRK-002`).
- **Zero Card Storage**: Maintain PCI-DSS SAQ A eligibility by delegating payment credential collection to Paymob's hosted checkout portal.

### 3.2 Non-Goals
- **Direct Card Inputs on UniGerman Domain**: Card fields hosted inside the React SPA are strictly out of scope to avoid PCI audit liabilities.
- **Stripe / Multi-Gateway Live Routing in v1**: Paymob is the sole active PSP in v1 (`ASM-002`).
- **Self-Service Refunds in SPA**: Refunds are executed exclusively by authorized staff inside Django Admin under Law 181/2018 per Constitution Principle IV.
- **Direct Currency Conversion**: All orders are processed and settled in Egyptian Pounds (EGP).

---

## 4. Alternatives Considered

| Dimension | Option Considered | Rejected In Favor Of | Rationale & Trade-offs |
| :--- | :--- | :--- | :--- |
| **Paymob Integration Pattern** | Legacy 3-Step Flow (`auth/tokens` -> `ecommerce/orders` -> `payment_keys`) | Unified Checkout Intention API (`/v1/intention/`) | Legacy flow requires 3 sequential HTTP roundtrips, increasing checkout latency and failure points. Unified Intention API provides a single atomic call supporting all Egyptian rails in one portal. |
| **Callback Idempotency** | Redis Distributed Lock / Cache TTL | PostgreSQL Unique Index on `gateway_transaction_id` (`models.PROTECT`) | Redis key expirations can permit duplicate webhook processing after TTL elapses. A database unique constraint guarantees permanent ACID idempotency and audit record retention. |
| **Email Dispatch Architecture** | Synchronous SMTP transmission in webhook handler | Asynchronous Celery Worker over Redis | Synchronous email dispatch introduces 1–3s latency, risking webhook timeout retries and violating the sub-50ms response SLA. Celery decouples external SMTP latency. |
| **Dropped Webhook Recovery** | Manual customer support intervention | Celery Beat periodic reconciliation (`reconcile_pending_orders`) | Manual reconciliation introduces operational resolution delays and staff intervention overhead. Periodic background polling automates fulfillment for dropped callbacks (`TRK-002`). |
| **HMAC Secret Sourcing** | Django `SECRET_KEY` | Dedicated `PAYMOB_HMAC_SECRET` environment variable | Using Django `SECRET_KEY` violates Constitution Principle IV and creates credential blast-radius risks. An isolated secret can be rotated independently. |

---

## 5. Technical Context

- **Language/Version**: Python 3.15.2 (Backend), TypeScript 5.9.3 / Node.js 26.13.1 LTS (Frontend)
- **Primary Dependencies**:
  - Backend: Django 6.1.3, Django REST Framework 3.15.2, Celery 5.x, Redis 7.x client, `requests`
  - Frontend: React 19.3.1, React Router DOM `^6.28.0`, TanStack Query, Tailwind CSS 3.x
- **Storage & State**: PostgreSQL 16+ via PgBouncer (`orders_payment_transaction` and `orders_order` tables); Redis (DB 0 for catalog cache, DB 1 for Celery broker, DB 2 for Celery results)
- **Monetary Representation**: Stored in PostgreSQL strictly as `NUMERIC(10, 2)`; serialized across APIs as fixed-scale decimal strings; converted to integer piasters (`cents = int(total * 100)`) for Paymob
- **Secrets Management**: Loaded exclusively from environment variables (`PAYMOB_API_KEY`, `PAYMOB_PUBLIC_KEY`, `PAYMOB_SECRET_KEY`, `PAYMOB_HMAC_SECRET`, `PAYMOB_INTEGRATION_ID`)
- **Testing**:
  - `pytest`: Unit and integration tests for gateway abstraction, HMAC signature generation/verification, idempotent webhook commits, and Celery task execution
  - Mocking: `responses` / `unittest.mock` for Paymob Intention API and Transaction Inquiry API
- **Target Platform**: Dedicated Two-Server Topology (Static SPA Frontend Server + Docker Compose 6-Service Backend Server: Nginx, Django, Celery Worker, PgBouncer, PostgreSQL, Redis). Celery Beat runs embedded within the worker container via `--beat`.
- **Performance Goals**: Webhook endpoint p95 latency `< 50ms`; receipt email enqueued in `< 5ms` and delivered in `< 30s`
- **Constraints**: Zero-storage policy for PAN and CVV; strict HMAC-SHA512 verification; transactional SMTP over TLS on free tier

---

## 6. Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked post-design.*

| Principle | Requirement | Compliance Analysis | Status |
| :--- | :--- | :--- | :--- |
| **Principle I** | Single-ORM PostgreSQL Persistence & Exact Monetary Integrity | Money modeled strictly as `NUMERIC(10, 2)` in PostgreSQL; converted to integer piasters for Paymob without float math; `PaymentTransaction` stored in PostgreSQL with `amount_egp`; Redis used only as broker/cache. | **PASS** |
| **Principle II** | Two-Server Architecture & API Boundary | Frontend and Backend communicate strictly via network REST APIs; Paymob checkout URL returned to SPA via JSON response; no shared storage. | **PASS** |
| **Principle III** | Security-First Authentication & Transport Hardening | Webhook signature authenticated via HMAC-SHA512; dedicated secret from environment; unauthenticated calls rejected with HTTP 401; HTTPS required; amount and currency verified server-side. | **PASS** |
| **Principle IV** | Abstracted Payment Gateway & Idempotent Async Processing | `PaymentGateway` ABC implemented; Paymob adapter decoupled; dedicated `PAYMOB_HMAC_SECRET` (never `SECRET_KEY`); zero PAN/CVV storage; ACID idempotency on `gateway_transaction_id`; webhooks older than 24h rejected; Celery receipt emails over TLS in customer language (`Order.locale`) with 3 exponential retries; refunds staff-only in Django Admin. | **PASS** |
| **Principle V** | Reproducible Two-Server Topology & Structured Logging | Secrets loaded from environment variables; Celery Worker running embedded `--beat` and Redis broker part of strict 6-service Docker Compose topology; structured JSON logging without sensitive credentials or card data. | **PASS** |
| **Principle VI** | Bilingual RTL-Ready UX & Screen States | Student receipt email rendered in English or Arabic based on `Order.locale`; confirmation view handles pending/paid states gracefully with payment retry action. | **PASS** |
| **Principle VII** | Modular Monolith & Clean Architecture per Module | `backend/orders/` organized into `domain/` (ports and value objects), `application/` (use case services), and `infrastructure/` (Paymob adapter, ORM models, views, Celery tasks); zero ORM/DRF imports in domain. | **PASS** |

---

## 7. Architecture & Component Boundaries

### 7.1 Component Interaction & Webhook Flow

```mermaid
flowchart TD
    subgraph Client ["Frontend SPA (React 19)"]
        CheckoutView["pages/CheckoutPage.tsx"]
        PaymobPortal["Paymob Hosted Checkout Portal\n(Cards, Meeza, Wallets, Fawry)"]
        ReturnView["pages/OrderConfirmationPage.tsx\n(Retry Payment Action)"]
    end

    subgraph APIPerimeter ["Network API Gateway (Nginx)"]
        API_Checkout["POST /api/v1/checkout/"]
        API_Retry["POST /api/v1/orders/{orderNumber}/pay/"]
        API_Webhook["POST /api/v1/webhooks/paymob/"]
    end

    subgraph OrderSubsystem ["Orders & Payment Subsystem (backend/orders/)"]
        subgraph Infrastructure ["Infrastructure Layer"]
            PaymobAdapter["gateways.paymob.PaymobGateway\n(implements PaymentGateway)"]
            WebhookView["views.PaymobWebhookView\n(HTTP Controller & HMAC Check)"]
            RetryView["views.OrderPaymentRetryView\n(Payment Intention Recovery)"]
            OrderModel[("PostgreSQL: orders_order\nStatus, locale, paid_at")]
            TxModel[("PostgreSQL: orders_payment_transaction\nUnique gateway_transaction_id")]
        end

        subgraph Application ["Application Layer"]
            CheckoutService["application.checkout_service.CheckoutService\n(Captures Order.locale)"]
            PaymentService["application.payment_service.PaymentService\n(Atomic Fulfillment & Amount Assertion)"]
        end

        subgraph Domain ["Domain Layer"]
            GatewayABC["domain.payment_gateway.PaymentGateway\n(Abstract Base Class)"]
            ValueObjects["domain.payment_gateway.PaymentIntentionResult\nPaymentTransactionResult"]
            StateMachine["domain.state_machine.OrderStateMachine\n(Paid, Expired, Failed)"]
        end
    end

    subgraph BackgroundWorkers ["Async Processing (Celery & Redis)"]
        RedisBroker[("Redis Broker\nDB 1")]
        CeleryWorker["Celery Worker Process\n(CMP-007, unigerman_celery with --beat)"]
        EmailTask["tasks.send_payment_receipt_email\n(SMTP over TLS in Order.locale)"]
        StaffTask["tasks.notify_staff_new_paid_order\n(Intake Advisor Alert)"]
        ReconcileTask["tasks.reconcile_pending_orders\n(Bulk Expire & [:50] Batch Polling)"]
    end

    subgraph ExternalServices ["External Services"]
        PaymobAPI["Paymob Intention & Transaction API"]
        SMTPGateway["Transactional SMTP Server (TLS)"]
    end

    CheckoutView -->|Submit Order with locale| API_Checkout
    API_Checkout --> CheckoutService
    CheckoutService --> PaymobAdapter
    PaymobAdapter -->|POST /v1/intention/| PaymobAPI
    PaymobAdapter -->|Return Checkout URL| CheckoutView
    CheckoutView -->|Redirect Student| PaymobPortal

    ReturnView -->|Retry Payment on Failure| API_Retry
    API_Retry --> RetryView
    RetryView --> PaymobAdapter

    PaymobPortal -->|Customer Pays| PaymobAPI
    PaymobAPI -->|POST /webhooks/paymob/?hmac=...| API_Webhook
    API_Webhook --> WebhookView
    WebhookView -->|Verify HMAC-SHA512| PaymobAdapter
    WebhookView -->|Delegate Fulfillment| PaymentService
    PaymentService -->|SELECT FOR UPDATE| OrderModel
    PaymentService -->|Assert amount_cents & currency| PaymentService
    PaymentService -->|Verify Not Exists| TxModel
    PaymentService -->|Update Status to Paid| OrderModel
    PaymentService -->|Record Transaction| TxModel
    PaymentService -->|transaction.on_commit| RedisBroker

    RedisBroker --> CeleryWorker
    CeleryWorker --> EmailTask
    CeleryWorker --> StaffTask
    EmailTask -->|Deliver Bilingual Receipt| SMTPGateway

    CeleryWorker -->|Periodic 15-min Schedule| ReconcileTask
    ReconcileTask -->|Bulk Update >24h to Expired| OrderModel
    ReconcileTask -->|Query Batch [:50] Pending Orders| OrderModel
    ReconcileTask -->|Query Status| PaymobAPI

    PaymobPortal -->|Redirect Customer Back| ReturnView
```

### 7.2 Webhook Sequence Diagram

```mermaid
sequenceDiagram
    autonumber
    actor Paymob as Paymob Payment Gateway
    participant Nginx as Nginx API Gateway
    participant View as PaymobWebhookView
    participant Gateway as PaymobGateway (Adapter)
    participant Service as PaymentService (Application)
    participant DB as PostgreSQL (ACID Tx)
    participant Redis as Redis Broker (DB 1)
    participant Celery as Celery Worker
    participant SMTP as Transactional SMTP

    Paymob->>Nginx: POST /api/v1/webhooks/paymob/?hmac={hash}
    Nginx->>View: Forward callback payload & query (CSRF exempt)
    View->>Gateway: verify_webhook(payload, hmac)
    Note over Gateway: Concatenate 20 attributes & HMAC-SHA512 with PAYMOB_HMAC_SECRET<br/>(amount_cents, created_at, currency, error_occured, has_parent_transaction,<br/>id, integration_id, is_3d_secure, is_auth, is_capture, is_refunded,<br/>is_standalone_payment, is_voided, order.id, owner, pending, source_data.pan,<br/>source_data.sub_type, source_data.type, success)
    alt HMAC Mismatch / Missing / Older than 24h
        Gateway-->>View: False
        View-->>Paymob: HTTP 401 Unauthorized (Log Warning)
    else HMAC Valid & Within 24h Window
        Gateway-->>View: True
        View->>Service: process_webhook(payload)
        Service->>DB: BEGIN transaction.atomic()
        Service->>DB: SELECT * FROM orders_payment_transaction WHERE gateway_transaction_id = id
        alt Duplicate Transaction ID
            DB-->>Service: Transaction Already Exists
            Service-->>View: Duplicate (Acknowledge)
            View-->>Paymob: HTTP 200 OK (Skip State Transitions)
        else New Transaction Callback
            Service->>DB: SELECT * FROM orders_order WHERE order_number = ref FOR UPDATE
            alt Amount or Currency Mismatch (Price Tampering)
                Service->>DB: INSERT INTO orders_payment_transaction (status='AMOUNT_MISMATCH', amount_egp)
                Service->>DB: COMMIT
                Service-->>View: Monetary Assertion Failed
                View-->>Paymob: HTTP 400 Bad Request (Log Security Alert)
            else Payment Declined by Gateway (success == False)
                Service->>DB: INSERT INTO orders_payment_transaction (status='FAILED', amount_egp)
                Service->>DB: COMMIT
                Service-->>View: Payment Failed (Order Remains Pending_Payment)
                View-->>Paymob: HTTP 200 OK
            else Order Locally Cancelled or Expired
                Service->>DB: INSERT INTO orders_payment_transaction (status='SUCCESS', amount_egp)
                Service->>DB: COMMIT
                Service->>Redis: Enqueue notify_staff_late_payment_alert
                Service-->>View: Late Payment Logged
                View-->>Paymob: HTTP 200 OK
            else Valid Settlement & Matching Order
                Service->>DB: UPDATE orders_order SET status='Paid', paid_at=NOW()
                Service->>DB: INSERT INTO orders_payment_transaction (status='SUCCESS', amount_egp, method, masked_pan)
                Service->>DB: COMMIT
                Service->>Redis: Enqueue send_payment_receipt_email(order.order_number) & notify_staff_new_paid_order(order.order_number)
                Service-->>View: Success
                View-->>Paymob: HTTP 200 OK (Target < 50ms)
                
                Redis->>Celery: Deliver task payload
                Celery->>SMTP: Deliver bilingual receipt in Order.locale
                Celery->>SMTP: Dispatch staff intake alert
            end
        end
    end
```

---

## 8. Risk Assessment & Mitigations

| Risk | Impact | Mitigation Strategy |
| :--- | :--- | :--- |
| **Price & Currency Tampering** | Critical | In `PaymentService.process_webhook()`, compare payload `amount_cents` against `int(order.total_egp * 100)` and `currency` against `'EGP'`. Any discrepancy records `AMOUNT_MISMATCH`, logs a security alert, and returns HTTP 400 without marking `Paid`. |
| **Callback Spoofing (`TM-002`)** | Critical | Strict HMAC-SHA512 verification using isolated `PAYMOB_HMAC_SECRET`. Any signature mismatch or missing signature immediately returns HTTP 401 Unauthorized with zero database mutations. |
| **Duplicate Delivery & Double Fulfillment (`TM-003`)** | High | PostgreSQL unique constraint on `PaymentTransaction.gateway_transaction_id` and row-locking (`select_for_update()`). Duplicate deliveries are recognized inside the transaction, commit zero updates, enqueue zero tasks, and return HTTP 200 OK. |
| **Dropped Webhooks & Network Partitions (`TRK-002`)** | High | Celery Beat periodic task `reconcile_pending_orders` runs every 15 minutes. It bulk-expires unpaid orders older than 24 hours and polls Paymob's Transaction Inquiry API for a bounded batch (`[:50]`) of pending orders between 30m and 24h old. |
| **Paymob Intention API Outage during Checkout** | Medium | If Paymob Intention API is unreachable, the order is persisted in `Pending_Payment` and the checkout endpoint returns a structured JSON error payload, enabling the React SPA to navigate to the payment retry route (`/orders/{orderNumber}/pay/`). |
| **PCI-DSS Scope & Cardholder Data Breach** | Critical | Strict zero-storage policy: raw PAN, CVV, and track data are never accepted, stored, or logged on platform servers. Hosted Paymob portal handles all sensitive card entry (SAQ A compliance). Mobile wallet phone numbers in `source_data.pan` are masked as `010****1234`. |
| **Webhook Latency Degradation (> 50ms)** | Medium | Webhook handler performs zero synchronous external I/O (no email, no remote API calls). All follow-up workflows are scheduled via `transaction.on_commit()` to Celery via Redis. |
| **Stale Replay / Webhook Clock Skew** | Low | Webhooks with provider timestamps older than 24 hours are rejected as expired per spec.md FR-009.3. |

---

## 9. Project Structure

### 9.1 Documentation Artifacts (this feature)
- [`spec.md`](file:///run/media/mahmoud-g-m/__Chaos__10011_11/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/008-paymob-celery-worker/spec.md): Feature specification with accepted clarifications
- [`plan.md`](file:///run/media/mahmoud-g-m/__Chaos__10011_11/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/008-paymob-celery-worker/plan.md): This implementation plan
- [`tasks.md`](file:///run/media/mahmoud-g-m/__Chaos__10011_11/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/008-paymob-celery-worker/tasks.md): Implementation task list and verification matrix
- [`research.md`](file:///run/media/mahmoud-g-m/__Chaos__10011_11/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/008-paymob-celery-worker/research.md): Technical research and architectural evaluations
- [`data-model.md`](file:///run/media/mahmoud-g-m/__Chaos__10011_11/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/008-paymob-celery-worker/data-model.md): Database schemas, models, constraints, and state transitions
- [`quickstart.md`](file:///run/media/mahmoud-g-m/__Chaos__10011_11/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/008-paymob-celery-worker/quickstart.md): Quickstart and validation guide
- [`requirements.md`](file:///run/media/mahmoud-g-m/__Chaos__10011_11/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/008-paymob-celery-worker/checklists/requirements.md): Specification quality validation checklist
- [`payment-api.yaml`](file:///run/media/mahmoud-g-m/__Chaos__10011_11/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/008-paymob-celery-worker/contracts/payment-api.yaml): OpenAPI contract for payment endpoints and webhook

### 9.2 Source Code Changes

#### Backend (`backend/orders/` & `backend/config/`)
```text
backend/
├── config/
│   ├── settings.py                       # [Modify] Add Paymob environment settings & Celery Beat schedule
│   └── celery.py                         # [Modify] Verify task discovery
└── orders/
    ├── domain/
    │   ├── __init__.py
    │   ├── payment_gateway.py            # [Create] PaymentGateway(ABC), PaymentIntentionResult, PaymentTransactionResult
    │   ├── state_machine.py              # [Modify] Add OrderStatus.FAILED, OrderStatus.EXPIRED, transitions & terminal states
    │   └── entities.py                   # [Modify] Domain models & immutable value objects
    ├── application/
    │   ├── __init__.py
    │   ├── checkout_service.py           # [Modify] Persist Order.locale, integrate PaymentGateway.create_intention
    │   └── payment_service.py            # [Create] Orchestrate webhook ingestion, monetary assertions, ACID commit, idempotency
    ├── infrastructure/
    │   ├── __init__.py
    │   ├── admin.py                      # [Modify] Register PaymentTransaction with read-only audit controls
    │   ├── models.py                     # [Modify] PaymentTransaction model; add locale, payment_intention_id to Order
    │   ├── gateways/
    │   │   ├── __init__.py
    │   │   └── paymob.py                 # [Create] PaymobGateway implementing PaymentGateway ABC with 20-attribute HMAC
    │   ├── tasks.py                      # [Create] Celery tasks: send_payment_receipt_email, notify_staff, reconcile
    │   ├── views.py                      # [Modify] PaymobWebhookView (CSRF exempt) and OrderPaymentRetryView
    │   └── urls.py                       # [Modify] Mount webhooks/paymob/ and orders/{orderNumber}/pay/
    ├── tasks.py                          # [Create] Re-export tasks from infrastructure/tasks.py for Celery autodiscovery
    ├── templates/
    │   └── emails/
    │       ├── receipt_en.html           # [Create] English itemized payment receipt email template
    │       ├── receipt_ar.html           # [Create] Arabic itemized payment receipt email template
    │       ├── receipt_en.txt            # [Create] English plaintext receipt alternative
    │       ├── receipt_ar.txt            # [Create] Arabic plaintext receipt alternative
    │       └── staff_notification.html   # [Create] Staff intake notification template
    └── migrations/
        └── 0004_payment_transaction_and_order_expired.py # [Create] Django migration for PaymentTransaction & Order extensions
```

#### Frontend (`frontend/src/`)
```text
frontend/src/
├── types/
│   └── payment.ts                        # [Create] TypeScript contracts for payment intentions, checkout responses, retry payloads
├── services/
│   └── orderService.ts                   # [Modify] Handle payment retry POST /api/v1/orders/{orderNumber}/pay/ and redirect logic
└── components/
    └── checkout/
        └── OrderConfirmationView.tsx     # [Modify] Add retry payment button and pending transaction polling state
```

---

## 10. Task Decomposition & Implementation Phases

### Phase 1: Domain Gateway Port, Paymob Adapter & Configuration
- `[Modify] backend/config/settings.py`: Configure Paymob settings (`PAYMOB_API_KEY`, `PAYMOB_PUBLIC_KEY`, `PAYMOB_SECRET_KEY`, `PAYMOB_HMAC_SECRET`, `PAYMOB_INTEGRATION_ID`) from environment variables.
- `[Create] backend/orders/domain/payment_gateway.py`: Define `PaymentGateway(ABC)`, `PaymentIntentionResult`, and `PaymentTransactionResult`.
- `[Create] backend/orders/infrastructure/gateways/paymob.py`: Implement `PaymobGateway` integrating Intention API, 20-attribute HMAC-SHA512 verification (alphabetical order: `amount_cents`, `created_at`, `currency`, `error_occured`, `has_parent_transaction`, `id`, `integration_id`, `is_3d_secure`, `is_auth`, `is_capture`, `is_refunded`, `is_standalone_payment`, `is_voided`, `order.id`, `owner`, `pending`, `source_data.pan`, `source_data.sub_type`, `source_data.type`, `success`), and mobile MSISDN masking (`010****1234`).
- `[Modify] backend/orders/domain/state_machine.py`: Add `OrderStatus.FAILED = "Failed"` and `OrderStatus.EXPIRED = "Expired"`; register `(PENDING_PAYMENT, PAID)`, `(PENDING_PAYMENT, EXPIRED)`, and `(PENDING_PAYMENT, FAILED)` in `ALLOWED_TRANSITIONS`; register `EXPIRED` and `FAILED` in `TERMINAL_STATES`.
- `[Create] frontend/src/types/payment.ts`: Define TypeScript types for payment intention responses, payment retry requests, and order confirmation payment status.

### Phase 2: Data Model, Migrations, Admin & Checkout Integration
- `[Modify] backend/orders/infrastructure/models.py`:
  - Add `PaymentTransaction` ORM model (`order` ForeignKey with `on_delete=models.PROTECT`, `gateway_transaction_id` unique `VARCHAR(64)`, `amount_egp` `NUMERIC(10, 2)`, `amount_cents` `models.BigIntegerField()`, `currency` `VARCHAR(3)`, `status` `VARCHAR(32)`, `payment_method` `VARCHAR(32)`, `masked_pan` `VARCHAR(32)`, `raw_payload` `JSONB`, constraints `chk_payment_tx_amount_non_negative` and `chk_payment_tx_cents_non_negative`).
  - Add `locale` (`models.CharField(max_length=5, choices=[("ar", "Arabic"), ("en", "English")], default="ar")`), `payment_intention_id` (`VARCHAR(128)`, null=True), and `EXPIRED` choice to `Order.Status`.
- `[Create] backend/orders/migrations/0004_payment_transaction_and_order_expired.py`: Generate and apply Django migration.
- `[Modify] backend/orders/infrastructure/admin.py`: Register `PaymentTransaction` with read-only controls (`has_add_permission=False`, `has_delete_permission=False`, `readonly_fields=[...]`).
- `[Modify] backend/orders/application/checkout_service.py`: Capture client `locale` during checkout, persist on `Order`, call `PaymentGateway.create_intention()`, attach `payment_intention_id`, and return the Paymob checkout URL.
- `[Modify] backend/orders/infrastructure/views.py`: Implement `OrderPaymentRetryView` (`POST /api/v1/orders/{orderNumber}/pay/`) to generate a fresh intention for unpaid orders.
- `[Modify] backend/orders/infrastructure/urls.py`: Mount `orders/{orderNumber}/pay/` route.
- `[Modify] frontend/src/services/orderService.ts` & `frontend/src/components/checkout/OrderConfirmationView.tsx`: Integrate client-side Paymob redirect and payment retry action button on unpaid orders.

### Phase 3: Webhook Endpoint, Security Assertions & Idempotent Fulfillment
- `[Modify] backend/orders/infrastructure/views.py`: Implement `PaymobWebhookView` (`POST /api/v1/webhooks/paymob/`) with explicit `authentication_classes = []`, `permission_classes = [AllowAny]`, and HMAC query signature extraction (`?hmac=`).
- `[Modify] backend/orders/infrastructure/urls.py`: Register `webhooks/paymob/` route.
- `[Create] backend/orders/application/payment_service.py`: Implement `PaymentService.process_webhook()`:
  - Acquire row lock on `Order` via `select_for_update()`.
  - Check idempotency against `PaymentTransaction.gateway_transaction_id` (return HTTP 200 if already processed).
  - Verify `payload.amount_cents == int(order.total_egp * 100)` and `payload.currency == "EGP"`. If mismatch, insert `PaymentTransaction(status='AMOUNT_MISMATCH')` and return HTTP 400.
  - If `payload.success is False`, insert `PaymentTransaction(status='FAILED')` and return HTTP 200.
  - If `order.status in ['Cancelled', 'Expired']`, insert `PaymentTransaction(status='SUCCESS')`, alert staff, and return HTTP 200.
  - On valid payment, update `Order.status = Paid` and `paid_at = NOW()`, record `PaymentTransaction(status='SUCCESS')`.
  - Defer Celery tasks via `transaction.on_commit(lambda: send_payment_receipt_email.delay(order.order_number))` and `notify_staff_new_paid_order.delay(order.order_number)`.

### Phase 4: Celery Background Tasks, Templates & Periodic Reconciliation
- `[Create] backend/orders/infrastructure/tasks.py`:
  - `send_payment_receipt_email(order_number)`: Render bilingual templates based on `locale` (resolved from `Order.locale`) and deliver via SMTP with exponential backoff (`retry_backoff=True`, `max_retries=3`).
  - `notify_staff_new_paid_order(order_number)`: Deliver staff intake alert.
  - `reconcile_pending_orders()`: First execute bulk `update(status='Expired')` for orders in `Pending_Payment` older than 24 hours. Query bounded batch `[:50]` of pending orders between 30m and 24h old, call Paymob Transaction Inquiry API, and fulfill confirmed orders.
- `[Create] backend/orders/tasks.py`: Import and re-export tasks from `infrastructure/tasks.py` for standard Celery autodiscovery.
- `[Create] backend/orders/templates/emails/`: Create `receipt_en.html`, `receipt_ar.html`, `receipt_en.txt`, `receipt_ar.txt`, and `staff_notification.html`.
- `[Modify] backend/config/settings.py`: Configure `CELERY_BEAT_SCHEDULE` for `reconcile_pending_orders` every 15 minutes.
- `[Modify] docker-compose.yml`: Configure `celery_worker` container command to run with embedded beat: `celery -A config worker --beat -l INFO --concurrency=2`.

### Phase 5: Verification, Tests & Documentation
- `[Create] backend/tests/test_paymob_gateway.py`: Unit tests mocking Intention API and testing 20-attribute HMAC-SHA512 calculation.
- `[Create] backend/tests/test_paymob_webhook_security.py`: Integration tests verifying HMAC signature checks, amount/currency tampering rejections (HTTP 400), and 24-hour replay rejections.
- `[Create] backend/tests/test_paymob_webhook_idempotency.py`: Integration tests verifying duplicate transaction handling (HTTP 200 without DB updates), failed transaction callbacks, and callbacks on cancelled orders.
- `[Create] backend/tests/test_celery_payment_tasks.py`: Celery worker tests verifying bilingual receipt generation using `Order.locale`, 3 exponential retries, and staff alerts.
- `[Create] backend/tests/test_payment_reconciliation.py`: Tests for bounded batch reconciliation with bulk expiration.
- Verify end-to-end execution against `quickstart.md`.

---

## 11. Complexity Tracking

Architecture aligns with project constitution constraints: all persistence uses PostgreSQL 16+ via Django ORM; monetary values use `NUMERIC(10, 2)`; gateway integrations decouple behind domain interfaces; secrets derive from environment variables; and background tasks run within the existing Docker Compose service topology.
