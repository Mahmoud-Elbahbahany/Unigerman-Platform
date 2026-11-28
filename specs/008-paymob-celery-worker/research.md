# Research & Technical Decisions: Paymob Gateway, HMAC Webhooks & Celery Worker

**Feature**: `008-paymob-celery-worker`  
**Date**: 2026-11-28  
**Status**: Completed  
**Spec Reference**: [spec.md](file:///run/media/mahmoud-g-m/__Chaos__10011_11/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/008-paymob-celery-worker/spec.md)

---

## 1. Paymob Integration Architecture: Unified Checkout Intention API

### Decision
Integrate with **Paymob's Unified Checkout Intention API** (`POST https://accept.paymob.com/v1/intention/`) as the primary integration mechanism in `PaymobGateway`.

The API request passes:
- `amount`: Exact total converted from `NUMERIC(10, 2)` EGP to integer piasters (`int(order.total_egp * 100)`).
- `currency`: Fixed to `"EGP"`.
- `payment_methods`: Configured integration IDs covering Credit/Debit Cards (Visa, Mastercard), Meeza cards, Mobile Wallets (Vodafone Cash, Orange Money, Etisalat Cash, WE Pay, InstaPay), and Fawry.
- `billing_data`: Customer first name, last name, email, phone, street address, and country (`"Egypt"`).
- `special_reference`: Platform order number (e.g. `UG-YYYYMMDD-XXXXXXXX`).
- `notification_url`: Webhook endpoint URL (`https://<domain>/api/v1/webhooks/paymob/`).
- `redirection_url`: Client return URL (`https://<domain>/en/orders/{orderNumber}/`).

The response provides a client token and unified redirection checkout URL (`https://accept.paymob.com/unifiedcheckout/?publicKey={public_key}&clientSecret={client_secret}`).

### Rationale
- **Single Atomic Operation**: The Intention API replaces Paymob's legacy 3-step authentication, order registration, and payment key request workflow with a single HTTP call, reducing checkout initiation latency by ~60%.
- **All Rails in One Portal**: Automatically activates Cards, Meeza, Wallets, and Fawry within a single responsive hosted payment UI without custom frontend SDK complexity.
- **Strict Monetary Precision**: Converts EGP to piasters via integer multiplication (`int(order.total_egp * 100)`), avoiding Python floating-point imprecision per Constitution Principle I.
- **Failure Resilience**: If Paymob's Intention API is temporarily unreachable during checkout, the order is safely persisted in `Pending_Payment` and the checkout endpoint returns a relative payment retry URL (`/orders/{orderNumber}/pay/`), allowing the student to initiate payment without re-entering checkout forms.

### Alternatives Considered
- **Legacy 3-Step Paymob Workflow** (`auth/tokens` -> `ecommerce/orders` -> `acceptance/payment_keys`): Rejected because it requires three sequential HTTP roundtrips, introduces multiple points of failure during checkout, and is deprecated in Paymob's latest SDK specifications.
- **Direct Card Fields / Custom Hosted Elements**: Rejected to maintain 100% PCI-DSS SAQ A compliance (Constitution Principle IV); hosting card inputs on UniGerman servers or iframes increases security audit scope and compliance liability.

---

## 2. Webhook HMAC-SHA512 Cryptographic Verification Algorithm

### Decision
Verify all incoming webhook notifications at `POST /api/v1/webhooks/paymob/` using **HMAC-SHA512** computed against `PAYMOB_HMAC_SECRET` from environment variables.

The verification algorithm extracts transaction attributes from the Paymob payload and sorts/concatenates them in the exact order required by Paymob:
```python
def calculate_paymob_hmac(data: dict, secret: str) -> str:
    """Concatenate Paymob transaction callback fields and compute HMAC-SHA512."""
    concatenated_values = (
        str(data.get("amount_cents", ""))
        + str(data.get("created_at", ""))
        + str(data.get("currency", ""))
        + str(data.get("error_occured", ""))
        + str(data.get("has_parent_transaction", ""))
        + str(data.get("id", ""))
        + str(data.get("integration_id", ""))
        + str(data.get("is_3d_secure", ""))
        + str(data.get("is_auth", ""))
        + str(data.get("is_capture", ""))
        + str(data.get("is_refunded", ""))
        + str(data.get("is_standalone_payment", ""))
        + str(data.get("is_voided", ""))
        + str(data.get("order", {}).get("id", ""))
        + str(data.get("owner", ""))
        + str(data.get("pending", ""))
        + str(data.get("source_data", {}).get("pan", ""))
        + str(data.get("source_data", {}).get("sub_type", ""))
        + str(data.get("source_data", {}).get("type", ""))
        + str(data.get("success", ""))
    )
    return hmac.new(
        secret.encode("utf-8"),
        concatenated_values.encode("utf-8"),
        hashlib.sha512,
    ).hexdigest()
```

Extraction Rail:
- Primarily extracted from query parameter `request.GET.get('hmac')`.
- Fallback to HTTP header `HTTP_X_PAYMOB_HMAC` or JSON body key `hmac`.
- Compared using `hmac.compare_digest()` to eliminate timing attacks.

### Rationale
- **Mitigates STRIDE TM-002 (Callback Spoofing)**: Guarantees that only callbacks signed by Paymob's private HMAC secret can mark orders as `Paid`.
- **Dedicated Environment Secret**: `PAYMOB_HMAC_SECRET` is decoupled from Django's `SECRET_KEY`, strictly satisfying Constitution Principle IV.
- **Replay Protection**: Webhook payloads with provider timestamps older than 24 hours are rejected.

### Alternatives Considered
- **HMAC-SHA256**: Rejected because Paymob's modern API uses HMAC-SHA512.
- **IP Address Allowlisting**: Rejected as sole defense because Paymob IP ranges frequently change and can be spoofed behind reverse proxies; cryptographic HMAC provides mathematical proof of authenticity.

---

## 3. Webhook Idempotency, Database Transactions & sub-50ms SLA

### Decision
Webhook ingestion executes inside a PostgreSQL ACID transaction (`transaction.atomic()`):
1. Extract `gateway_transaction_id = str(payload.get("id"))`.
2. Inspect `PaymentTransaction.objects.filter(gateway_transaction_id=gateway_transaction_id).exists()`.
3. If duplicate: log structured notice and immediately return HTTP 200 OK without state transitions or task enqueuing.
4. If new and `success is True`:
   - Acquire order lock (`select_for_update()`).
   - Transition `Order.status` to `Paid`, record `paid_at = timezone.now()`.
   - Create `PaymentTransaction` record with `on_delete=models.PROTECT`.
   - On commit (`transaction.on_commit()`): enqueue Celery tasks (`send_payment_receipt_email`, `notify_staff_new_paid_order`).
5. Return HTTP 200 OK immediately (< 50ms).

### Rationale
- **Mitigates STRIDE TM-003 (Repudiation & Duplicate Fulfillment)**: Network retries or duplicate webhook dispatches cannot create multiple payment records or trigger duplicate customer emails.
- **Guaranteed Sub-50ms Response Time**: Zero synchronous external network calls (such as SMTP email transmission or third-party CRM calls) occur inside the webhook view; all post-payment processing is deferred via `transaction.on_commit()` to Celery.
- **Data Protection via `models.PROTECT`**: Orders linked to audited financial transactions cannot be accidentally hard-deleted from PostgreSQL.

### Alternatives Considered
- **Redis Lock / Cache Deduplication**: Rejected in favor of PostgreSQL database uniqueness constraints. A Redis key TTL expiration could allow duplicate callbacks after key expiration, whereas PostgreSQL unique index on `gateway_transaction_id` provides permanent idempotency.

---

## 4. Asynchronous Celery Worker & Redis Broker Topology

### Decision
Utilize **Celery 5.x** with **Redis** as the message broker within the existing 6-service Docker Compose topology on the backend server (`CMP-007`):
- Broker URL: `CELERY_BROKER_URL = env("CELERY_BROKER_URL", default="redis://redis:6379/1")`.
- Result Backend: `CELERY_RESULT_BACKEND = env("CELERY_RESULT_BACKEND", default="redis://redis:6379/2")`.
- Tasks:
  - `send_payment_receipt_email(order_id, locale)`: Generates localized itemized HTML and plain-text receipt and sends via Django `send_mail` over TLS. Retries up to 3 times with exponential backoff on `SMTPException`.
  - `notify_staff_new_paid_order(order_id)`: Generates English summary email for student intake advisors with customer contact details and a direct link to the order in Django Admin.

### Rationale
- **Isolation of Faults**: Mail server downtime or rate limiting never degrades webhook responses or checkout availability.
- **Constitutional Compliance**: Principle IV mandates Celery async workers via Redis broker and transactional SMTP over TLS using credentials on the free tier. Principle V mandates Celery as part of the 6-service Docker Compose topology.

### Alternatives Considered
- **Django Channels / Background Threads**: Rejected because in-process background threads lack persistent queuing, task monitoring, retry backoff, and process crash survival.
- **External SaaS Task Queues (AWS SQS / Google Cloud Tasks)**: Rejected because Constitution Principle I & V restrict infrastructure to the self-hosted Docker Compose topology.

---

## 5. Periodic Reconciliation via Celery Beat (`reconcile_pending_orders`)

### Decision
Implement a scheduled Celery Beat task `reconcile_pending_orders` running every 15 minutes:
1. Query PostgreSQL for orders where `status == Order.Status.PENDING_PAYMENT` and `created_at <= now() - 30 minutes` and `created_at >= now() - 24 hours`.
2. For each pending order, query Paymob's Transaction Inquiry API (`GET https://accept.paymob.com/api/acceptance/transactions/{transaction_id}` or filter by order reference).
3. If Paymob confirms a successful transaction: execute the idempotent fulfillment logic, transitioning order to `Paid` and triggering Celery receipt delivery.
4. For orders where `created_at < now() - 24 hours` and no successful payment exists: transition order status to `Expired` per `spec.md` Clarification Q4.

### Rationale
- **Mitigates TRK-002 (Dropped Webhooks)**: Public internet routing failures between Paymob and the backend server cannot leave students indefinitely stuck in an unpaid state.
- **Bounded Polling Window**: Enforces a strict 30-minute to 24-hour lookback window, preventing unbounded queries against Paymob's API for ancient abandoned checkouts.

### Alternatives Considered
- **Cron Shell Script**: Harder to orchestrate and monitor across containerized Docker environments compared to Celery Beat.
- **Client-Side Polling**: Burdens student browsers with repeated polling requests and fails if the student closes their tab immediately after paying on Paymob.

---

## 6. Clean Architecture Modular Decoupling (`PaymentGateway` ABC)

### Decision
Organize the payment subsystem within `backend/orders/` following Clean Architecture (Constitution Principle VII):
- **Domain Layer (`backend/orders/domain/payment_gateway.py`)**:
  - `PaymentGateway(ABC)`: Defines ports `create_intention()`, `verify_webhook()`, `process_webhook_payload()`.
  - Value Objects: `PaymentIntentionResult`, `PaymentTransactionResult`.
  - Pure Python; zero imports of Django ORM, DRF, or Celery.
- **Application Layer (`backend/orders/application/payment_service.py`)**:
  - Orchestrates payment intention creation, webhook verification, and status updates.
- **Infrastructure Layer (`backend/orders/infrastructure/`)**:
  - `gateways/paymob.py`: `PaymobGateway` adapter implementing `PaymentGateway`.
  - `models.py`: `PaymentTransaction` ORM model.
  - `tasks.py`: Celery tasks (`send_payment_receipt_email`, `notify_staff_new_paid_order`, `reconcile_pending_orders`).
  - `views.py`: `PaymobWebhookView` (`POST /api/v1/webhooks/paymob/`).

### Rationale
- **Extensibility**: Adding future payment rails (e.g., FawryPay direct, bank transfer, or international PSP) requires only implementing `PaymentGateway` without touching core `Order` domain models or database tables (`ADR-003`, `ASM-002`).
- **Testability**: Facilitates 100% unit test coverage using mock gateways without network calls.

---

## Summary of Technical Decisions

| Dimension | Decision | Reference |
| :--- | :--- | :--- |
| **Gateway Protocol** | Paymob Unified Checkout Intention API | `ADR-003`, `FR-008` |
| **Monetary Integrity** | `NUMERIC(10, 2)` EGP converted to exact integer piasters | Principle I |
| **Signature Algorithm** | HMAC-SHA512 via `PAYMOB_HMAC_SECRET` | Principle IV, `TM-002` |
| **Idempotency** | PostgreSQL unique index on `gateway_transaction_id` + `select_for_update()` | Principle I, `TM-003` |
| **Task Queue** | Celery 5.x + Redis broker (DB 1) | Principle V, `CMP-007` |
| **Periodic Recovery** | Celery Beat 15-min interval (30m–24h window) | `TRK-002`, `FR-010` |
| **PCI Scope** | Zero card storage (SAQ A hosted portal) | Principle IV, `RSK-002` |
| **Code Structure** | Clean Architecture ABC in `orders/domain/` | Principle VII |
