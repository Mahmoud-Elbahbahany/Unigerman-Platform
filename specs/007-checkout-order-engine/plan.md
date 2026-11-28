# Implementation Plan: Two-Step Checkout Engine & Server-Side Order Recalculation

**Branch**: `007-checkout-order-engine` | **Date**: 2026-11-28 | **Spec**: [spec.md](file:///run/media/mahmoud-g-m/__Chaos__10011_11/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/007-checkout-order-engine/spec.md)

---

## 1. Summary

Implement the client-side two-step checkout experience (`CMP-001`: Client Checkout Component) and the backend order recalculation subsystem (`CMP-003`: Server Recalculation Engine & Order Lifecycle Subsystem).

The client checkout interface at `/create-order` is built using React 19, React Hook Form, and Zod schema validation. It structures user data collection into a two-step flow:
- **Step 1 (Applicant Identification & Contact)**: Captures first name, last name, RFC-compliant email, and Egyptian mobile phone (`+20 1[0125][0-9]{8}`, normalized to canonical E.164). Prefills existing student email and phone via `useAuth()` when authenticated.
- **Step 2 (Billing Address, Affirmative Legal Consent & Order Review)**: Captures billing address, defaults country to "Egypt", renders a Law 181/2018 refund terms accordion, enforces an affirmative consent checkbox (unchecked by default), and composes the itemized order review table (`CheckoutReviewTable.tsx`) alongside the existing order summary component (`CheckoutSummary.tsx`).

The backend order subsystem exposes `POST /api/v1/checkout/`, `GET /api/v1/orders/{orderNumber}/`, and `POST /api/v1/orders/{orderNumber}/cancel/`. It ignores client-supplied unit prices and totals, recalculating all line items and order totals against PostgreSQL `NUMERIC(10, 2)` product records inside an atomic transaction (mitigating STRIDE threat `TM-001`). Per `spec.md` Clarification Q25, the order completes at the current PostgreSQL database price, returning the updated total in the HTTP 201 Created response.

Orders receive unique human-readable identifiers (`UG-YYYYMMDD-XXXXXXXX`). Unauthenticated guest callers receive a signed 24-hour cryptographic token (`GuestOrderToken`) in the `guestOrderToken` response property, which must be presented via the `X-Guest-Order-Token` HTTP header for order inspection. Authenticated students can cancel their unpaid orders.

---

## 2. Problem Statement

Allowing client-supplied prices to dictate order totals creates a financial tampering vulnerability (`TM-001`), where attackers can purchase expensive university packages (e.g. 45,500.00 EGP) for 1.00 EGP by intercepting HTTP requests.

Furthermore, compliance with Egyptian Consumer Protection Law No. 181 of 2018 requires explicit, affirmative statutory consent regarding non-refundable services once operational fulfillment begins. The checkout flow requires client-side bilingual validation, real-time cart synchronization, and guest checkout support, while maintaining horizontal user data isolation to prevent unauthorized order enumeration across student accounts.

---

## 3. Goals & Non-Goals

### 3.1 Goals
- **Server-Side Recalculation Engine**: Independently recalculate all order item prices and totals from PostgreSQL `NUMERIC(10, 2)` columns using Python `Decimal`, ignoring client-submitted price fields.
- **Statutory Consent**: Require an unchecked-by-default legal consent checkbox in Step 2 with Law 181/2018 disclosures before permitting order placement.
- **Two-Step Checkout Flow**: Provide a mobile-first, responsive (375px+), bilingual (English & Arabic RTL) two-step form using React Hook Form and Zod with minimum 44px touch targets.
- **Collision-Resistant Order Numbers**: Generate unique human-readable order numbers in the format `UG-YYYYMMDD-XXXXXXXX` (Base32 suffix, nested savepoint retry up to 5 attempts).
- **Stateless Guest Authorization**: Issue a 24-hour cryptographically signed HMAC token (`GuestOrderToken`) in `guestOrderToken`, validated via `X-Guest-Order-Token` header on `GET /api/v1/orders/{orderNumber}/`.
- **Student Order Cancellation**: Allow authenticated students to cancel their own `PENDING_PAYMENT` orders via `POST /api/v1/orders/{orderNumber}/cancel/` with explicit modal confirmation and `select_for_update()` row locking.
- **Unauthenticated Request Throttling**: Rate-limit guest checkout submissions to 5 checkouts/minute per IP using DRF `AnonRateThrottle` to mitigate repetitive submission abuse.
- **Immediate Cart Clearance**: Purge client cart state and local storage immediately upon receiving HTTP 201 Created from `/checkout/`.

### 3.2 Non-Goals
- **Payment Gateway Execution (Feature 08)**: Paymob iframe generation, payment intention requests, and incoming HMAC webhooks are implemented in Feature 08. Feature 07 establishes the `Pending_Payment` order and prepares the handoff route (`/orders/{orderNumber}/pay`).
- **Post-Payment Email Notification (Feature 08)**: Asynchronous Celery receipt emails are dispatched in Feature 08 upon confirmed payment.
- **Account Auto-Linking on Signup**: Guest orders store a null user; automatic retroactive account linking upon later student registration is out of scope for v1.
- **Server-Side Guest Token Persistence**: Guest session state is not stored in database tables or Redis caches; guest authorization uses stateless HMAC tokens.

---

## 4. Alternatives Considered

| Dimension | Option Considered | Rejected In Favor Of | Rationale & Trade-offs |
| :--- | :--- | :--- | :--- |
| **Guest Authorization** | Database session tables or Redis token cache | Stateless HMAC `TimestampSigner` (`X-Guest-Order-Token`) | Avoids database sprawl, schema migrations, and TTL cleanup cron jobs. Trade-off: guest tokens cannot be revoked before the 24-hour expiration window. |
| **Price Recalculation Architecture** | Client sends prices for backend equality verification | Authoritative server-side recalculation | Client price verification exposes internal comparison logic and introduces client float vs server Decimal rounding discrepancies (`research.md §1.1`). Server-side recalculation inside `transaction.atomic()` commits at current DB rates and returns the total in HTTP 201 Created (`spec.md` Q25). |
| **Order Number Generation** | PostgreSQL `SERIAL` / Sequences (`UG-1001`) | Cryptographic Base32 suffix (`UG-YYYYMMDD-XXXXXXXX`) with nested savepoint | Sequential IDs leak business volume metrics and enable easy order guessing. Base32 provides $>10^{12}$ combinations/day with negligible collision probability. |
| **Checkout Workflow Architecture** | Asynchronous order draft saga with queue reservation | Synchronous `transaction.atomic()` recalculation (<40ms) | Projected checkout volume does not require asynchronous queue processing. A synchronous database transaction avoids distributed state reconciliation complexity and worker queue maintenance. |
| **Guest Checkout Flood Protection** | Celery beat scheduler periodic pruning task | Django REST Framework `AnonRateThrottle` (5/min) | Asynchronous workers for guest order pruning add unnecessary operational complexity for v1. DRF's `AnonRateThrottle` limits unauthenticated checkout requests to 5/minute per IP at the view boundary using the existing cache backend. |

---

## 5. Technical Context

- **Language/Version**: Python 3.15.2 (Backend), TypeScript 5.9.3 / Node.js 26.13.1 LTS (Frontend)
- **Primary Dependencies**:
  - Backend: Django 6.1.3, Django REST Framework 3.15.2, `django-cors-headers`
  - Frontend: React 19.3.1, React Router DOM `^6.28.0`, React Hook Form `^7.x`, Zod `^4.6.7`, `react-i18next`, Lucide React, Tailwind CSS 3.x
- **Storage & State**: PostgreSQL 16+ via PgBouncer; frontend native singleton cart store via React 19 `useSyncExternalStore` and `localStorage` (`frontend/src/store/cartStore.ts`)
- **Authentication**: React Context `useAuth()` hook (`frontend/src/context/AuthContext.tsx`) managing user session state (`email`, `phone`)
- **HTTP Client**: Centralized `apiClient` (`frontend/src/api/client.ts`) wrapping native `fetch` with automated CSRF extraction and credential management
- **Reverse Proxy**: Nginx forwards client IP headers (`X-Forwarded-For`) to Django (`SECURE_PROXY_SSL_HEADER`, `NUM_PROXIES = 1`) to ensure DRF `AnonRateThrottle` accurately identifies client IP addresses rather than the internal proxy IP.
- **Testing**:
  - Backend: `pytest` (`backend/tests/test_checkout_submission.py`, `backend/tests/test_order_price_recalculation.py`, `backend/tests/test_order_status_and_cancellation.py`, `backend/tests/test_guest_checkout_token.py`)
  - Frontend: `vitest` + `@testing-library/react` (`frontend/tests/unit/checkoutSchema.test.ts` for Zod validation, `frontend/tests/components/cartCheckoutSync.test.tsx` for dynamic cart sync and empty state)
  - E2E: `playwright` (checkout multi-step journey verification)
- **Target Platform**: Dedicated Two-Server Topology (Nginx Static SPA Frontend Server + Docker Compose Backend Server)
- **Performance Goals**: Order creation and recalculation in `< 40ms` for carts up to 10 items
- **Constraints**: All monetary amounts in EGP stored as `NUMERIC(10, 2)`; string serialization; no client-side floating-point currency arithmetic; 44px touch targets; strict CSRF enforcement; DRF `AnonRateThrottle` (5/min per IP)

---

## 6. Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked post-design.*

| Principle | Requirement | Compliance Analysis | Status |
| :--- | :--- | :--- | :--- |
| **Principle I** | Single-ORM PostgreSQL Persistence & Exact Monetary Integrity | All monetary amounts stored as `NUMERIC(10, 2)` in PostgreSQL; calculations executed with Python `Decimal`; serialized as strings (`"45500.00"`); no float/double types; atomic database transactions. | **PASS** |
| **Principle II** | Two-Server Architecture & API Boundary | Frontend (React 19) and Backend (Django DRF) decoupled; client uses React Hook Form + Zod; DRF independently validates payloads; REST JSON APIs only. | **PASS** |
| **Principle III** | Security-First Authentication & Transport Hardening | CSRF tokens enforced; horizontal user isolation enforced (HTTP 403 on foreign orders); guests use 24h signed HMAC tokens (`X-Guest-Order-Token`); DRF rate throttling enforced with Nginx proxy header support. | **PASS** |
| **Principle IV** | Abstracted Payment & Lifecycle Governance | Order status defaults to `Pending_Payment`; student can cancel only while unpaid; refunds remain staff-only in Django Admin; SPA has no refund control. | **PASS** |
| **Principle V** | Reproducible Topology & Structured Logging | Errors logged without credentials or secrets; structured logging; environment variable configuration. | **PASS** |
| **Principle VI** | Bilingual RTL-Ready UX & Screen States | English and Arabic supported with RTL mirroring; mobile-first 375px design; touch targets $\ge 44$px; affirmative consent unchecked by default; confirmation modal required for cancellation. | **PASS** |
| **Principle VII** | Modular Monolith & Clean Architecture | `backend/orders/` organized into `domain/`, `application/`, and `infrastructure/`; no cross-app domain coupling or boundary-violating imports; `OrderStateMachine` transitions reused. | **PASS** |

---

## 7. Architecture & Component Boundaries

```mermaid
flowchart TD
    subgraph Client ["Frontend Single-Page Application (React 19)"]
        Cart["cartStore (useSyncExternalStore)"]
        Auth["useAuth() (AuthContext.tsx)"]
        CheckoutView["pages/CheckoutPage.tsx"]
        Wizard["components/checkout/CheckoutWizard.tsx"]
        Step1["components/checkout/ContactStep.tsx\n(Zod step1ContactSchema, Prefill from useAuth)"]
        Step2["components/checkout/BillingStep.tsx\n(Zod step2BillingSchema)"]
        Consent["components/checkout/LegalConsentAccordion.tsx\n(Law 181/2018 Terms)"]
        Summary["components/cart/CheckoutSummary.tsx\n(Itemized EGP Summary Reuse)"]
        OrderConfirm["components/checkout/OrderConfirmationView.tsx\n(Conditional Cancel Button)"]
        CancelModal["components/checkout/OrderCancelModal.tsx\n(Confirmation Modal)"]
        OrderAPI["services/orderService.ts\n(Wraps apiClient)"]
    end

    subgraph APIPerimeter ["Network API Boundary (Nginx & DRF Throttling)"]
        CSRF["CSRF Verification & CORS Allowlist"]
        Throttle["DRF AnonRateThrottle (5/min per IP, X-Forwarded-For)"]
    end

    subgraph DjangoBackend ["Django REST API (backend/orders/)"]
        CheckoutViewDRF["infrastructure.views.CheckoutView\n(POST /api/v1/checkout/)"]
        OrderDetailViewDRF["infrastructure.views.OrderDetailView\n(GET /api/v1/orders/{orderNumber}/)"]
        OrderCancelViewDRF["infrastructure.views.OrderCancelView\n(POST /api/v1/orders/{orderNumber}/cancel/)"]
        
        CheckoutService["application.checkout_service.CheckoutService\n(Recalculation & Placement)"]
        OrderNumberGen["application.order_number_generator.OrderNumberGenerator\n(Base32 & Nested Savepoint)"]
        OrderService["application.order_service.OrderService\n(Lookup Permission & Cancellation)"]
        TokenService["infrastructure.tokens.GuestOrderTokenService\n(HMAC TimestampSigner)"]
        StateMachine["domain.state_machine.OrderStateMachine\n(Transition Guards)"]
        
        OrderModel[("PostgreSQL: orders_order\nNUMERIC(10, 2)")]
        OrderItemModel[("PostgreSQL: orders_order_item\nNUMERIC(10, 2)")]
        CatalogModel[("PostgreSQL: catalog_product\nPrice & Active Check")]
    end

    Cart -->|Cart Items| CheckoutView
    Auth -->|Email & Phone| Step1
    CheckoutView --> Wizard
    Wizard --> Step1
    Wizard --> Step2
    Step2 --> Consent
    Step2 --> Summary
    
    Wizard -->|Submit Form| OrderAPI
    OrderAPI -->|POST /checkout/ with X-CSRFToken| CSRF
    CSRF --> Throttle
    Throttle --> CheckoutViewDRF
    
    CheckoutViewDRF --> CheckoutService
    CheckoutService --> CatalogModel
    CheckoutService --> OrderNumberGen
    CheckoutService -->|transaction.atomic()| OrderModel
    CheckoutService -->|transaction.atomic()| OrderItemModel
    CheckoutService --> TokenService
    
    CheckoutViewDRF -->|HTTP 201 Created + guestOrderToken| OrderAPI
    OrderAPI -->|Clear Cart| Cart
    OrderAPI -->|Render In-Place| OrderConfirm
    
    OrderConfirm -->|GET /orders/{num}/ with X-Guest-Order-Token| OrderDetailViewDRF
    OrderConfirm -.->|If Authenticated Student: Click Cancel| CancelModal
    CancelModal -->|POST /orders/{num}/cancel/| OrderCancelViewDRF
    
    OrderDetailViewDRF --> OrderService
    OrderCancelViewDRF --> OrderService
    OrderService --> StateMachine
    OrderService -->|select_for_update()| OrderModel
```

---

## 8. Risk Assessment & Mitigations

| Risk | Impact | Mitigation Strategy |
| :--- | :--- | :--- |
| **Price Tampering Attack (`TM-001`)** | High | Complete server-side recalculation against PostgreSQL records in `transaction.atomic()`; client prices are strictly dropped; order commits at current database prices and returns updated total in HTTP 201 Created (`spec.md` Q25). |
| **Order Number Unique Index Collision** | Medium | 8-character Base32 suffix ($> 10^{12}$ combinations/day) with nested savepoints (`with transaction.atomic(): order.save()`) and automated retry loop (max 5); raises `OrderNumberCollisionExhaustedError` resulting in HTTP 503 Service Unavailable if exhausted. |
| **Guest Checkout Flood & DoS** | High | DRF `AnonRateThrottle` restricted to 5 checkouts/min per IP at the view layer (backed by Nginx `X-Forwarded-For` header parsing) mitigates single-origin automated request flooding. |
| **Guest Data Exposure** | High | Cryptographically signed HMAC `TimestampSigner` token (`guestOrderToken`, 24h TTL) required via `X-Guest-Order-Token` header for guest order retrieval; prevents brute-force enumeration. |
| **Guest Cancellation UI Failure** | Low | `OrderConfirmationView.tsx` conditionally hides cancellation controls for guest orders, rendering them only when `isAuthenticated && user?.email === order.customerEmail`. |
| **Concurrent Double Submissions** | Low | Submit button disabled with loading state during request flight mitigates accidental client double-clicks; database transaction ensures atomic insertion per request. |

---

## 9. Project Structure

### 9.1 Documentation Artifacts (this feature)
- [`specs/007-checkout-order-engine/spec.md`](file:///run/media/mahmoud-g-m/__Chaos__10011_11/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/007-checkout-order-engine/spec.md): Feature specification with accepted clarifications
- [`specs/007-checkout-order-engine/plan.md`](file:///run/media/mahmoud-g-m/__Chaos__10011_11/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/007-checkout-order-engine/plan.md): This implementation plan
- [`specs/007-checkout-order-engine/research.md`](file:///run/media/mahmoud-g-m/__Chaos__10011_11/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/007-checkout-order-engine/research.md): Technical research and architectural trade-off evaluations
- [`specs/007-checkout-order-engine/data-model.md`](file:///run/media/mahmoud-g-m/__Chaos__10011_11/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/007-checkout-order-engine/data-model.md): Database schemas, models, constraints, and state machine
- [`specs/007-checkout-order-engine/quickstart.md`](file:///run/media/mahmoud-g-m/__Chaos__10011_11/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/007-checkout-order-engine/quickstart.md): Validation and test execution guide
- [`specs/007-checkout-order-engine/checklists/requirements.md`](file:///run/media/mahmoud-g-m/__Chaos__10011_11/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/007-checkout-order-engine/checklists/requirements.md): Specification quality validation checklist
- [`specs/007-checkout-order-engine/contracts/checkout-api.yaml`](file:///run/media/mahmoud-g-m/__Chaos__10011_11/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/007-checkout-order-engine/contracts/checkout-api.yaml): OpenAPI contract for checkout and order routes

### 9.2 Source Code Changes

#### Backend (`backend/orders/`)
```text
backend/orders/
├── domain/
│   ├── [EXISTING] __init__.py
│   ├── [CREATE]   entities.py             # Pure domain entities (Order, OrderItem)
│   └── [EXISTING] state_machine.py        # OrderStatus state machine transitions
├── application/
│   ├── [EXISTING] __init__.py
│   ├── [CREATE]   order_number_generator.py # Base32 generator with nested atomic savepoints
│   ├── [CREATE]   checkout_service.py     # Recalculation & placement use case
│   ├── [CREATE]   order_query_service.py  # Student & guest token inspection use case (T023)
│   ├── [CREATE]   cancellation_service.py # Student self-service cancellation use case (T024)
│   ├── [CREATE]   order_service.py        # Consolidated facade over query & cancellation
│   └── [EXISTING] refund_service.py       # (From Feature 06: staff admin refunds)
├── infrastructure/
│   ├── [EXISTING] __init__.py
│   ├── [MODIFY]   models.py               # Updated Order & OrderItem ORM models
│   ├── [CREATE]   serializers.py          # DRF serializers (Checkout, OrderDetail, OrderItem)
│   ├── [CREATE]   views.py                # DRF views (CheckoutView, OrderDetailView, OrderCancelView)
│   ├── [CREATE]   tokens.py               # GuestOrderToken HMAC signing & validation
│   ├── [MODIFY]   admin.py                # Staff Django admin interfaces
│   └── [CREATE]   urls.py                 # Endpoint routing configuration
└── migrations/
    └── [CREATE]   0003_checkout_order_enhancements.py # Schema enhancements and constraints

backend/tests/
├── [CREATE] test_checkout_submission.py
├── [CREATE] test_order_price_recalculation.py
├── [CREATE] test_order_status_and_cancellation.py
└── [CREATE] test_guest_checkout_token.py
```

#### Frontend (`frontend/`)
```text
frontend/
├── src/
│   ├── schemas/
│   │   └── [CREATE]   checkoutSchema.ts       # Zod schemas for Step 1, Step 2, and combined payload
│   ├── services/
│   │   └── [CREATE]   orderService.ts         # apiClient wrapper for checkout and order endpoints
│   ├── components/checkout/
│   │   ├── [CREATE]   CheckoutWizard.tsx      # Step 1 / Step 2 coordinator
│   │   ├── [CREATE]   ContactStep.tsx         # Applicant identification inputs & useAuth prefill
│   │   ├── [CREATE]   BillingStep.tsx         # Billing address, Egypt selector, terms agreement
│   │   ├── [CREATE]   CheckoutReviewTable.tsx # Itemized cart review with dynamic stepper
│   │   ├── [CREATE]   LegalConsentAccordion.tsx # Law 181/2018 refund terms accordion
│   │   ├── [CREATE]   OrderCancelModal.tsx    # Confirmation modal for student cancellation
│   │   └── [CREATE]   OrderConfirmationView.tsx # Post-checkout success display with conditional cancel
│   ├── pages/
│   │   └── [MODIFY]   CheckoutPage.tsx        # Integration of wizard, cart syncing, empty state
│   └── locales/
│       ├── [MODIFY]   en/translation.json     # English translations for checkout steps & terms
│       └── [MODIFY]   ar/translation.json     # Arabic translations for checkout steps & terms
└── tests/
    ├── unit/
    │   └── [CREATE]   checkoutSchema.test.ts  # Vitest tests for form validation
    └── components/
        └── [CREATE]   cartCheckoutSync.test.tsx # Vitest tests for real-time cart sync
```

---

## 10. Implementation Tasks

### Task 1: Database Model & Migration Enhancements
- **Target File**: `[MODIFY] backend/orders/infrastructure/models.py`
- Add `order_number` (`CharField(max_length=32, unique=True, db_index=True)`).
- Add new customer fields: `customer_first_name` (`CharField(max_length=50)`), `customer_last_name` (`CharField(max_length=50)`), `customer_email` (`EmailField(max_length=254)`), `customer_phone` (`CharField(max_length=32)`), and `billing_address` (`TextField()`). (Note: `user` is already nullable, `billing_country` already exists with `max_length=64`, `terms_agreed` already exists, and existing `billing_name` is retained as optional/deprecated).
- Add `OrderItem.line_total_egp` (`DecimalField(max_digits=10, decimal_places=2)`).
- Add constraints: `chk_order_item_quantity_range` ($1 \le quantity \le 10$, replacing `chk_order_item_quantity_positive`), `chk_order_item_line_total_non_negative` (`line_total_egp >= 0.00`). (Retain existing `chk_order_total_non_negative` on `Order`).
- Generate and apply Django migration `[CREATE] backend/orders/migrations/0003_checkout_order_enhancements.py`.

### Task 2: Order Number Generation & Guest Token Signing
- **Target Files**: `[CREATE] backend/orders/application/order_number_generator.py`, `[CREATE] backend/orders/infrastructure/tokens.py`
- Implement `OrderNumberGenerator`: generates `UG-YYYYMMDD-XXXXXXXX` (Base32 suffix). Wrap insertion in an explicit nested atomic savepoint (`with transaction.atomic(): order.save()`) with a retry loop (max 5 attempts) to prevent `IntegrityError` transaction abortion. If all 5 attempts fail, raise `OrderNumberCollisionExhaustedError`.
- Implement `GuestOrderTokenService` using `django.core.signing.TimestampSigner`: signs `order_number` with 24-hour expiration (`max_age=86400`). Return HTTP 401 Unauthorized if token is tampered, expired, or mismatched.

### Task 3: Application Services & Price Recalculation Engine
- **Target Files**: `[CREATE] backend/orders/application/checkout_service.py`, `[CREATE] backend/orders/application/order_query_service.py`, `[CREATE] backend/orders/application/cancellation_service.py`, `[CREATE] backend/orders/application/order_service.py`
- Implement `CheckoutService`:
  - Accepts `customer_first_name`, `customer_last_name`, `customer_email`, `customer_phone`, `billing_address`, `billing_country`, `terms_agreed`, and `items: [{product_id, quantity}]`.
  - Executes inside `transaction.atomic()`. Loads catalog products for given IDs. If any product is missing or inactive (`is_active=False`), aborts with HTTP 400 Bad Request.
  - Recalculates line totals ($unit\_price \times quantity$) and order total using Python `Decimal` directly from database records.
  - Generates unique order number via `OrderNumberGenerator`, commits `Order` and `OrderItem` records, issues `guestOrderToken` if unauthenticated, and commits transaction, returning the updated total in the HTTP 201 Created response (`spec.md` Q25).
- Implement modular application services and consolidated facade `OrderService`:
  - `OrderQueryService` (`order_query_service.py`): verifies user ownership if authenticated (`order.user == request.user`), or validates `X-Guest-Order-Token` header if guest; returns HTTP 403 Forbidden or HTTP 401 Unauthorized otherwise.
  - `OrderCancellationService` (`cancellation_service.py`): strictly restricted to authenticated student owner or staff per `spec.md` FR-007.11 and `research.md` §1.4; executes inside `transaction.atomic()` with `Order.objects.select_for_update(of=("self",)).get(...)`; validates `order.status == Pending_Payment`, transitions to `Cancelled`, and persists.
  - `OrderService` (`order_service.py`): provides a unified application facade exposing `get_order_detail` and `cancel_order`.

### Task 4: DRF Serializers, Views & URL Routing
- **Target Files**: `[CREATE] backend/orders/infrastructure/serializers.py`, `[CREATE] backend/orders/infrastructure/views.py`, `[CREATE] backend/orders/infrastructure/urls.py`, `[MODIFY] backend/config/urls.py`, `[MODIFY] backend/config/settings.py`
- Implement `CheckoutRequestSerializer`: validates input structure and formats; normalizes `customer_phone` to canonical E.164 (`+201...`); mandates `terms_agreed=True`.
- Implement `CheckoutView` (`POST /api/v1/checkout/`):
  - Applies DRF `AnonRateThrottle` (5 checkouts/min per IP with `X-Forwarded-For` support).
  - Catches `OrderNumberCollisionExhaustedError` and returns HTTP 503 Service Unavailable.
  - Returns HTTP 201 Created with `{ "orderNumber": "...", "paymentUrl": "...", "totalAmountEgp": "...", "guestOrderToken": "..." }` (omitting token if authenticated).
- Implement `OrderDetailView` (`GET /api/v1/orders/{orderNumber}/`):
  - Extracts token from `X-Guest-Order-Token` header or verifies user session; returns HTTP 200 OK with itemized order details.
- Implement `OrderCancelView` (`POST /api/v1/orders/{orderNumber}/cancel/`):
  - Restricts to authenticated users (`IsAuthenticated`); returns HTTP 200 OK upon cancellation or HTTP 400 if order is not `OrderStatus.PENDING_PAYMENT`.
- Configure custom DRF exception handler in `backend/config/` to normalize all API errors (including throttles and validation failures) into the contract envelope `{"error": "<string>", "details": {...}}` matching `contracts/checkout-api.yaml`.
- Wire `backend/orders/infrastructure/urls.py` into `backend/config/urls.py` under path `api/v1/`.

### Task 5: Frontend Form Validation & Zod Schemas
- **Target Files**: `[CREATE] frontend/src/schemas/checkoutSchema.ts`, `[CREATE] frontend/src/services/orderService.ts`
- Implement `checkoutSchema.ts` with Zod:
  - Step 1: `firstName` (min 2, max 50, trimmed), `lastName` (min 2, max 50, trimmed), `email` (RFC format), `phone` (`+20 1[0125][0-9]{8}`, normalizing local `01...`).
  - Step 2: `billingAddress` (min 10 chars), `billingCountry` (default "Egypt"), `termsAgreed` (`z.literal(true)`).
- Implement `orderService.ts` wrapping `apiClient`: provides typed methods `createOrder(payload)`, `getOrder(orderNumber, guestToken?)`, and `cancelOrder(orderNumber)`. Automatically sets `X-Guest-Order-Token` header when a guest token is present.

### Task 6: Frontend Two-Step Checkout UI Components
- **Target Files**:
  - `[CREATE] frontend/src/components/checkout/CheckoutWizard.tsx`
  - `[CREATE] frontend/src/components/checkout/ContactStep.tsx`
  - `[CREATE] frontend/src/components/checkout/BillingStep.tsx`
  - `[CREATE] frontend/src/components/checkout/CheckoutReviewTable.tsx`
  - `[CREATE] frontend/src/components/checkout/LegalConsentAccordion.tsx`
  - `[CREATE] frontend/src/components/checkout/OrderConfirmationView.tsx`
  - `[CREATE] frontend/src/components/checkout/OrderCancelModal.tsx`
  - `[MODIFY] frontend/src/pages/CheckoutPage.tsx`
  - `[MODIFY] frontend/src/locales/en/translation.json`
  - `[MODIFY] frontend/src/locales/ar/translation.json`
- Build `ContactStep.tsx`: input fields with visible labels and validation error messages; prefill available `email` and `phone` from `useAuth()` (`frontend/src/context/AuthContext.tsx`) when student is logged in.
- Build `BillingStep.tsx`: address inputs, Egypt country selector, and `LegalConsentAccordion.tsx` displaying Law 181/2018 refund terms.
- Build `CheckoutReviewTable.tsx`: provides itemized cart line review with dynamic stepper manipulation, composed alongside `CheckoutSummary.tsx` on `CheckoutPage.tsx` for bilingual RTL/LTR order total presentation.
- Build `CheckoutWizard.tsx`: coordinates Step 1 and Step 2 navigation; touch targets $\ge 44$px; disables submit button with loading state while submitting.
- Update `pages/CheckoutPage.tsx`:
  - Fetches CSRF token before submission.
  - On receiving HTTP 201 Created from `/checkout/`, invokes `cartStore.clearCart()` and renders `OrderConfirmationView.tsx` in-place.
- Build `OrderConfirmationView.tsx`: displays order number, total, status, and payment transition placeholder (`/orders/{orderNumber}/pay` deferred to Feature 08). Conditionally renders "Cancel Order" button and `OrderCancelModal.tsx` strictly when `isAuthenticated && user?.email === order.customerEmail` per `spec.md` FR-007.11. Guests see a read-only payment prompt.
- Synchronize English and Arabic translation keys across `frontend/src/locales/en/translation.json` and `frontend/src/locales/ar/translation.json` to satisfy `frontend/tests/unit/i18n-audit.test.ts`.

### Task 7: Automated Test Coverage
- **Target Files**:
  - `[CREATE] backend/tests/test_checkout_submission.py`
  - `[CREATE] backend/tests/test_order_price_recalculation.py`
  - `[CREATE] backend/tests/test_order_status_and_cancellation.py`
  - `[CREATE] backend/tests/test_guest_checkout_token.py`
  - `[CREATE] frontend/tests/unit/checkoutSchema.test.ts`
  - `[CREATE] frontend/tests/components/cartCheckoutSync.test.tsx`
- Backend `pytest`:
  - `test_order_price_recalculation.py`: Asserts client-tampered prices are ignored and order completes with recalculated database totals per `spec.md` Q25.
  - `test_checkout_submission.py`: Asserts order creation, format, uniqueness, mandatory terms agreement, and DRF `AnonRateThrottle` returning HTTP 429 after 5 checkouts/min per IP.
  - `test_guest_checkout_token.py`: Validates guest order creation, token issuance, verification, tampering rejection, and 24h expiration.
  - `test_order_status_and_cancellation.py`: Asserts student owner can cancel unpaid orders with row-locking, cannot cancel paid orders, stranger students return HTTP 403, and unauthenticated guests receive HTTP 401.
- Frontend `vitest`:
  - `checkoutSchema.test.ts`: Asserts form validation errors for invalid Egyptian phone, short address, and missing statutory consent.
  - `cartCheckoutSync.test.tsx`: Verifies dynamic cart quantity changes, subtotal recalculation, and automatic transition to `EmptyCartView` upon cart empty.
