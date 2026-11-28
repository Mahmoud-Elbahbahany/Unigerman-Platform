# Data Model: Paymob Payment Gateway Integration, HMAC Webhooks & Asynchronous Celery Processing

**Feature Directory**: `specs/008-paymob-celery-worker`  
**Date**: 2026-11-28  
**Status**: Completed  
**Spec Reference**: [spec.md](file:///run/media/mahmoud-g-m/__Chaos__10011_11/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/008-paymob-celery-worker/spec.md)

---

## 1. Relational Entity-Relationship Diagram

```mermaid
erDiagram
    User ||--o{ Order : "places (nullable on guest or account deletion)"
    Order ||--|{ OrderItem : "contains (CASCADE)"
    Order ||--o{ PaymentTransaction : "settled via (PROTECT)"
    Order ||--o| OrderRefundRecord : "refunded via (staff admin only)"
    Product ||--o{ OrderItem : "referenced by (PROTECT)"

    Order {
        uuid id PK
        string order_number UK "Unique Base32 identifier UG-YYYYMMDD-XXXXXXXX"
        uuid user_id FK "Nullable reference to authentication_user"
        string status "Draft, Pending_Payment, Paid, Cancelled, Failed, Expired, Refunded"
        numeric total_egp "NUMERIC(10, 2) >= 0.00"
        string payment_intention_id "Paymob intention reference token"
        string locale "ar, en (default ar) for bilingual customer receipts"
        string customer_first_name "2-50 chars"
        string customer_last_name "2-50 chars"
        string customer_email "RFC email address"
        string customer_phone "Normalized E.164 (+20...)"
        string billing_address "Street address"
        string billing_country "Always 'Egypt'"
        boolean terms_agreed "Affirmative consent under Law 181/2018"
        datetime created_at "Placement timestamp (Africa/Cairo)"
        datetime paid_at "Payment settlement timestamp (nullable)"
    }

    PaymentTransaction {
        uuid id PK
        uuid order_id FK "Target Order (PROTECT)"
        string gateway_provider "PAYMOB"
        string gateway_transaction_id UK "Provider transaction ID (unique index)"
        numeric amount_egp "NUMERIC(10, 2) >= 0.00"
        bigint amount_cents "Amount in Egyptian piasters >= 0"
        string currency "Always 'EGP'"
        string payment_method "CARD, MEEZA, WALLET, FAWRY"
        string masked_pan "Masked card or wallet identifier (e.g. **** 1234)"
        string status "SUCCESS, PENDING, FAILED, CANCELLED, REFUNDED, AMOUNT_MISMATCH"
        boolean is_refund "Indicates if transaction is a refund"
        jsonb raw_payload "Sanitized webhook or inquiry payload"
        datetime created_at "Webhook ingestion timestamp (Africa/Cairo)"
    }

    OrderItem {
        uuid id PK
        uuid order_id FK "Owning Order (CASCADE)"
        uuid product_id FK "Catalog Product (PROTECT)"
        integer quantity "Integer 1 <= quantity <= 10"
        numeric unit_price_egp "Historical unit price NUMERIC(10, 2)"
        numeric line_total_egp "Recalculated line total NUMERIC(10, 2)"
    }

    OrderRefundRecord {
        uuid id PK
        uuid order_id FK "Unique OneToOne to Order (PROTECT)"
        numeric amount_egp "NUMERIC(10, 2)"
        string reason "Administrative justification"
        string settlement_type "ledger, paymob"
        uuid refunded_by_id FK "Staff user"
        datetime created_at "Refund execution timestamp"
    }
```

---

## 2. Model Definitions & Database Specifications

### 2.1 `PaymentTransaction` Model (`orders_payment_transaction`)
Represents an audited financial callback or inquiry record received from an external payment gateway.

- **Table Name**: `orders_payment_transaction`
- **Primary Key**: `id` (`UUIDField`, default `uuid.uuid4`, non-editable)
- **Columns**:
  | Column Name | SQL Type | Nullable | Default | Description & Constraints |
  | :--- | :--- | :--- | :--- | :--- |
  | `id` | `UUID` | No | `uuid_generate_v4()` | Primary Key |
  | `order_id` | `UUID` | No | N/A | FK to `orders_order(id)`, `ON DELETE PROTECT` |
  | `gateway_provider` | `VARCHAR(32)` | No | `'PAYMOB'` | Gateway provider identifier |
  | `gateway_transaction_id`| `VARCHAR(128)`| No | N/A | Unique, Indexed external transaction ID |
  | `amount_egp` | `NUMERIC(10, 2)`| No | `0.00` | Transacted amount in EGP (`>= 0.00`) |
  | `amount_cents` | `BIGINT` | No | `0` | Transacted amount in piasters (`>= 0`) |
  | `currency` | `VARCHAR(8)` | No | `'EGP'` | ISO currency code (fixed to `'EGP'`) |
  | `payment_method` | `VARCHAR(32)` | No | `'CARD'` | Rail: `'CARD'`, `'MEEZA'`, `'WALLET'`, `'FAWRY'` |
  | `masked_pan` | `VARCHAR(64)` | No | `''` | Masked identifier (e.g. `**** 1234`), NO raw PAN |
  | `status` | `VARCHAR(32)` | No | `'PENDING'` | `'SUCCESS'`, `'PENDING'`, `'FAILED'`, `'CANCELLED'`, `'REFUNDED'`, `'AMOUNT_MISMATCH'` |
  | `is_refund` | `BOOLEAN` | No | `FALSE` | Indicates if transaction is a refund |
  | `raw_payload` | `JSONB` | No | `'{}'` | Sanitized gateway callback payload |
  | `created_at` | `TIMESTAMPTZ` | No | `NOW()` | Audit record creation timestamp |

- **Indexes & Constraints**:
  - `UNIQUE (gateway_transaction_id)` (`idx_payment_tx_gateway_id`) — Enforces global callback idempotency.
  - `CHECK (amount_egp >= 0.00)` (`chk_payment_tx_amount_non_negative`)
  - `CHECK (amount_cents >= 0)` (`chk_payment_tx_cents_non_negative`)
  - `INDEX (order_id, -created_at)` (`idx_payment_tx_order_created`)
  - `INDEX (gateway_provider, status)` (`idx_payment_tx_provider_status`)

---

### 2.2 `Order` Model Updates (`orders_order`)
The existing `Order` model is extended to incorporate payment gateway intention references and the `Expired` state:

- **New / Updated Columns**:
  | Column Name | SQL Type | Nullable | Default | Description & Constraints |
  | :--- | :--- | :--- | :--- | :--- |
  | `status` | `VARCHAR(32)` | No | `'Pending_Payment'` | Choice expanded to include `'Expired'` |
  | `payment_intention_id` | `VARCHAR(128)`| No | `''` | External payment intention token |
  | `locale` | `VARCHAR(5)` | No | `'ar'` | Customer checkout language (`'ar'`, `'en'`) |

- **Updated Status Enum Choices**:
  - `Draft`: Cart draft before checkout submission.
  - `Pending_Payment`: Order placed; awaiting customer payment via Paymob.
  - `Paid`: Confirmed payment transaction committed via webhook or reconciliation.
  - `Cancelled`: Self-service cancellation by student within the 24-hour unpaid window.
  - `Failed`: Explicit payment decline or fatal gateway processing failure.
  - `Expired`: Unpaid order past the 24-hour intention lifetime, retired by Celery Beat.
  - `Refunded`: Staff administrative refund issued via Django Admin.

---

## 3. Order Lifecycle State Transitions

```mermaid
stateDiagram-v2
    [*] --> Pending_Payment : POST /api/v1/checkout/ (Creates Intention)
    
    Pending_Payment --> Paid : Valid HMAC Webhook (Success) OR Celery Reconciliation
    Pending_Payment --> Cancelled : POST /orders/{number}/cancel/ (Student within 24h)
    Pending_Payment --> Failed : Gateway Payment Declined Webhook
    Pending_Payment --> Expired : Celery Beat (Order age > 24 hours)

    Paid --> Refunded : Staff Django Admin (Law 181/2018)
    
    Cancelled --> [*]
    Failed --> [*]
    Expired --> [*]
    Refunded --> [*]
```

### Transition Validation Rules:
1. **`Pending_Payment` -> `Paid`**: Executed only within an atomic database transaction verifying HMAC-SHA512 signature or authenticated Paymob Transaction Inquiry. Sets `paid_at = timezone.now()`, creates `PaymentTransaction` record with `status = 'SUCCESS'`, and schedules Celery receipt tasks.
2. **`Pending_Payment` -> `Cancelled`**: Permitted only for authenticated students owning the order while still in `Pending_Payment`. Does not contact Paymob API; allows intention to expire naturally.
3. **`Pending_Payment` -> `Expired`**: Executed automatically by Celery Beat `reconcile_pending_orders` when order creation age exceeds 24 hours without confirmed payment.
4. **`Paid` -> `Refunded`**: Permitted only for staff administrators inside Django Admin. Records an `OrderRefundRecord` and creates a compensating `PaymentTransaction` with `is_refund = True`.
5. **Terminal States**: `Paid`, `Cancelled`, `Failed`, `Expired`, and `Refunded` cannot be cancelled by students.

---

## 4. Domain Layer Abstraction & Value Objects

### 4.1 `PaymentGateway` Abstract Base Class (`backend/orders/domain/payment_gateway.py`)
```python
from abc import ABC, abstractmethod
from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal


@dataclass(frozen=True)
class PaymentIntentionResult:
    """Value object returned when initiating payment intention with gateway."""
    intention_id: str
    checkout_url: str
    client_token: str
    amount_cents: int


@dataclass(frozen=True)
class PaymentTransactionResult:
    """Value object produced after parsing and verifying webhook payload."""
    gateway_transaction_id: str
    order_number: str
    is_success: bool
    amount_egp: Decimal
    amount_cents: int
    currency: str
    payment_method: str
    masked_pan: str
    timestamp: datetime
    raw_payload: dict


class PaymentGateway(ABC):
    """Abstract port for payment gateway adapters adhering to Principle IV & VII."""

    @abstractmethod
    def create_intention(self, order) -> PaymentIntentionResult:
        """Initiate payment session and obtain unified checkout URL."""
        pass

    @abstractmethod
    def verify_webhook(self, request_data: dict, hmac_signature: str) -> bool:
        """Cryptographically verify callback authenticity using HMAC-SHA512."""
        pass

    @abstractmethod
    def process_webhook_payload(self, payload: dict) -> PaymentTransactionResult:
        """Normalize external webhook payload into standardized domain result."""
        pass
```
