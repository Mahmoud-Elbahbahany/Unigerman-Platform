# ADR-003: Architecture Decision Record — Paymob Payment Gateway Integration, Gateway Abstraction & Asynchronous Celery Workers
- **Status:** Accepted (Updated per Product Tech Stack Specification)
- **Date:** 2026-11-23
- **Deciders:** Lead Solutions Architect, Product Owner, Backend Lead
- **Technical Domain:** Payment Rails, Gateway Abstraction, Celery Async Workers & Monetary Modeling

---

## Context
Online payment processing in Egypt requires support for local debit/credit cards (Visa, Mastercard, Meeza), mobile wallets (Vodafone Cash, Orange Money, Etisalat Cash, WE Pay, InstaPay), and cash collection outlets (Fawry). The architecture requires:
1. A **gateway boundary abstraction** so that a secondary payment provider can be introduced in the future without rewriting core order logic.
2. Complete elimination of floating-point arithmetic errors for monetary sums and refunds in Egyptian Pounds.
3. Asynchronous execution of post-payment follow-up workflows (e.g., student receipt emails, advisor dispatch) outside the synchronous HTTP request/response cycle.

## Decision

### 1. Payment Gateway Boundary
- Implement a pluggable `PaymentGateway` abstraction interface in Django:
  ```python
  class PaymentGateway(ABC):
      @abstractmethod
      def create_intention(self, order: Order) -> PaymentIntentionResult: ...
      @abstractmethod
      def verify_webhook(self, request_data: dict, hmac_header: str) -> bool: ...
      @abstractmethod
      def process_webhook_payload(self, payload: dict) -> TransactionUpdate: ...
  ```
- **Paymob** is configured as the primary gateway implementation (`PaymobGateway`).
- Switching or adding a secondary provider (e.g. FawryPay direct or international provider) requires only implementing this interface without modifying `Order` lifecycle logic.

### 2. Monetary Precision & Currency Handling
- **Database:** Money is strictly modeled as **`PostgreSQL NUMERIC(10, 2)`** (never `float`, never `double`). Egyptian Pounds and piasters remain completely precise across all sums, discounts, and refunds.
- **API Serializers:** Django REST Framework serializes monetary amounts as **decimal strings** (e.g., `"32800.00"`).
- **Client SPA:** The React SPA displays formatted currency strings directly and never performs currency math with JavaScript native numbers.

### 3. Asynchronous Post-Payment Processing via Celery & Redis
- Paymob webhooks are accepted **only after cryptographic HMAC validation** against the secret key in Django.
- Once the webhook is verified and the order is transitioned to `Paid` inside a PostgreSQL ACID transaction, follow-up operations are dispatched to **Celery workers** using **Redis** as the message broker.
- Customer payment receipt emails (dispatched via transactional SMTP over TLS) and staff notification tasks run entirely in the background Celery worker, keeping the webhook HTTP response latency under 50ms.

## Consequences
### Positive
- Strict separation between payment gateway specifics and core e-commerce order logic.
- Zero floating-point rounding bugs or lost piasters.
- High resilience: webhook acknowledgments are immediate; email service blips do not cause webhook timeouts.
- Idempotent transaction recording guarantees duplicate Paymob callbacks do not double-fulfill orders.

### Negative / Follow-ups
- Requires running and monitoring Celery worker processes alongside Django in Docker Compose.

## Related Traceability
- Implements: `BR-003`, `BR-004`
- Mitigates: `RSK-002`, `TRK-002`
- Components: `CMP-003` (Order & Payment Engine), `CMP-007` (Celery Async Worker)
- Erratum (2026-11-25): Corrected component identifier from `CMP-004` to `CMP-003` (Order & Payment Engine) to align with ADR-001, SDD, SRS, and Traceability Matrix.
