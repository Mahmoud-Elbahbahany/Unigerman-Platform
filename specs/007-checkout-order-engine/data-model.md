# Data Model: Two-Step Checkout Engine & Server-Side Order Recalculation

**Feature Directory**: `specs/007-checkout-order-engine`  
**Date**: 2026-11-28  
**Status**: Completed  

---

## 1. Relational Entity-Relationship Diagram

```mermaid
erDiagram
    User ||--o{ Order : "places (nullable on guest or account deletion)"
    Order ||--|{ OrderItem : "contains (CASCADE)"
    Product ||--o{ OrderItem : "referenced by (PROTECT)"
    Order ||--o| OrderRefundRecord : "refunded via (staff admin only)"

    Order {
        uuid id PK
        string order_number UK "Unique indexed human-readable format UG-YYYYMMDD-XXXXXXXX"
        uuid user_id FK "Nullable reference to authentication_user"
        string status "Draft, Pending_Payment, Paid, Cancelled, Failed, Refunded"
        numeric total_egp "NUMERIC(10, 2) >= 0.00"
        string customer_first_name "2-50 chars, Arabic/Latin letters"
        string customer_last_name "2-50 chars, Arabic/Latin letters"
        string customer_email "RFC email address"
        string customer_phone "Normalized E.164 Egyptian mobile format (+20...)"
        string billing_name "Customer billing contact name (backward compatibility)"
        string billing_address "Street address, min 10 chars"
        string billing_country "Always 'Egypt' in v1"
        boolean terms_agreed "Affirmative consent under Law 181/2018"
        datetime created_at "Placement timestamp (Africa/Cairo)"
        datetime paid_at "Payment confirmation timestamp"
    }

    OrderItem {
        uuid id PK
        uuid order_id FK "Owning Order (CASCADE)"
        uuid product_id FK "Catalog Product (PROTECT)"
        integer quantity "Integer 1 <= quantity <= 10"
        numeric unit_price_egp "Historical unit price NUMERIC(10, 2) >= 0"
        numeric line_total_egp "Recalculated line total NUMERIC(10, 2) >= 0"
    }

    Product {
        uuid id PK
        string title_en
        string title_ar
        numeric price_egp "NUMERIC(10, 2)"
        boolean is_active
    }

    OrderRefundRecord {
        uuid id PK
        uuid order_id FK "Unique OneToOne to Order"
        numeric amount_egp "NUMERIC(10, 2)"
        string reason
        string settlement_type
        uuid refunded_by_id FK
        datetime created_at
    }
```

---

## 2. Model Definitions & Database Specifications

### 2.1 `Order` Model (`orders_order`)
- **Table Name**: `orders_order`
- **Primary Key**: `id` (`UUIDField`, default `uuid.uuid4`, non-editable)
- **Columns**:
  | Column Name | SQL Type | Nullable | Default | Description & Constraints |
  | :--- | :--- | :--- | :--- | :--- |
  | `id` | `UUID` | No | `uuid_generate_v4()` | Primary Key |
  | `order_number` | `VARCHAR(32)` | No | N/A | Unique, Indexed, Format `UG-YYYYMMDD-XXXXXXXX` |
  | `user_id` | `UUID` | Yes | `NULL` | FK to `authentication_user(id)`, `ON DELETE SET NULL` |
  | `status` | `VARCHAR(32)` | No | `'Pending_Payment'` | Choices: `Draft`, `Pending_Payment`, `Paid`, `Cancelled`, `Failed`, `Refunded` |
  | `total_egp` | `NUMERIC(10, 2)` | No | `0.00` | Constraint: `total_egp >= 0.00` |
  | `customer_first_name` | `VARCHAR(50)` | No | `''` | 2–50 chars, Arabic/Latin letters |
  | `customer_last_name` | `VARCHAR(50)` | No | `''` | 2–50 chars, Arabic/Latin letters |
  | `customer_email` | `VARCHAR(254)`| No | `''` | Valid RFC email |
  | `customer_phone` | `VARCHAR(32)` | No | `''` | E.164 standardized (+201...) |
  | `billing_name` | `VARCHAR(255)` | No | `''` | Customer billing name (backward compatibility) |
  | `billing_address` | `TEXT` | No | `''` | Physical address |
  | `billing_country` | `VARCHAR(64)` | No | `'Egypt'` | Customer country |
  | `terms_agreed` | `BOOLEAN` | No | `FALSE` | Affirmative consent flag |
  | `created_at` | `TIMESTAMPTZ` | No | `NOW()` | Indexed placement timestamp |
  | `paid_at` | `TIMESTAMPTZ` | Yes | `NULL` | Settlement timestamp |

- **Indexes & Constraints**:
  - `UNIQUE (order_number)` (`idx_orders_order_number`)
  - `CHECK (total_egp >= 0.00)` (`chk_order_total_non_negative`)
  - `INDEX (status, -created_at)` (`idx_orders_status_created`)
  - `INDEX (user_id, -created_at)` (`idx_orders_user_created`)

### 2.2 `OrderItem` Model (`orders_order_item`)
- **Table Name**: `orders_order_item`
- **Primary Key**: `id` (`UUIDField`, default `uuid.uuid4`, non-editable)
- **Columns**:
  | Column Name | SQL Type | Nullable | Default | Description & Constraints |
  | :--- | :--- | :--- | :--- | :--- |
  | `id` | `UUID` | No | `uuid_generate_v4()` | Primary Key |
  | `order_id` | `UUID` | No | N/A | FK to `orders_order(id)`, `ON DELETE CASCADE` |
  | `product_id` | `UUID` | No | N/A | FK to `catalog_product(id)`, `ON DELETE PROTECT` |
  | `quantity` | `INTEGER` | No | `1` | Constraint: `1 <= quantity <= 10` |
  | `unit_price_egp` | `NUMERIC(10, 2)` | No | N/A | Unit price at checkout `NUMERIC(10, 2) >= 0` |
  | `line_total_egp` | `NUMERIC(10, 2)` | No | N/A | Computed line total `quantity * unit_price_egp` |

- **Indexes & Constraints**:
  - `CHECK (quantity >= 1 AND quantity <= 10)` (`chk_order_item_quantity_range`)
  - `CHECK (unit_price_egp >= 0.00)` (`chk_order_item_price_non_negative`)
  - `CHECK (line_total_egp >= 0.00)` (`chk_order_item_line_total_non_negative`)

---

## 3. Order Lifecycle State Transitions

```mermaid
stateDiagram-v2
    [*] --> Pending_Payment : POST /api/v1/checkout/ (Server Recalculated)
    
    Pending_Payment --> Cancelled : POST /api/v1/orders/{orderNumber}/cancel/ (Student Self-Service)
    Pending_Payment --> Cancelled : Staff Admin Action (Django Admin)
    Pending_Payment --> Paid : Paymob Payment Webhook (Step 08)
    
    Paid --> Refunded : Staff Ledger Refund (Law 181/2018 in Django Admin)
    
    Cancelled --> [*] : Terminal State
    Refunded --> [*] : Terminal State
```

### State Transition Validation Rules:
1. **Creation**: Order initializes in `Pending_Payment`.
2. **Cancellation by Student**: Allowed ONLY from `Pending_Payment` to `Cancelled`. If status is `Paid`, `Cancelled`, or `Refunded`, transition is rejected with HTTP 400.
3. **Payment**: Allowed ONLY via Payment Webhook (Step 08).
4. **Refund**: Allowed ONLY in Django Admin by staff for `Paid` orders (Step 06).
5. **Terminal States**: `Cancelled` and `Refunded` cannot be altered.

---

## 4. Value Objects & Ephemeral Data Contracts

### 4.1 `GuestOrderToken` (Signed Token)
- **Format**: Signed string containing URL-safe base64 payload signed with HMAC-SHA256 (`django.core.signing.TimestampSigner`).
- **Payload Contents**:
  ```json
  {
    "order_number": "UG-20261128-7A8K9MNP",
    "email": "karim@example.com"
  }
  ```
- **Max Age / TTL**: 86,400 seconds (24 hours).
- **Transport**: Returned in `CheckoutResponse` payload as `guestOrderToken`. Transmitted by client in HTTP header `X-Guest-Order-Token: <token>` or query parameter `?token=<token>`.

### 4.2 Zod Client Validation Schemas (`frontend/src/schemas/checkoutSchema.ts`)
- **Step 1 Schema**:
  ```typescript
  const egyptianPhoneRegex = /^(?:\+20|0)?1[0125]\d{8}$/;
  const nameRegex = /^[\p{L}\s'-]{2,50}$/u;

  export const step1ContactSchema = z.object({
    firstName: z.string().trim().regex(nameRegex, "Invalid first name format"),
    lastName: z.string().trim().regex(nameRegex, "Invalid last name format"),
    email: z.string().trim().email("Invalid email format"),
    phone: z.string().trim().regex(egyptianPhoneRegex, "Invalid Egyptian mobile number"),
  });
  ```
- **Step 2 Schema**:
  ```typescript
  export const step2BillingSchema = z.object({
    billingAddress: z.string().trim().min(10, "Address must be at least 10 characters"),
    billingCountry: z.literal("Egypt", {
      errorMap: () => ({ message: "Only Egypt is supported in billing country" }),
    }),
    termsAgreed: z.literal(true, {
      errorMap: () => ({ message: "You must affirmatively agree to the terms and refund policy" }),
    }),
  });
  ```
- **Complete Submission Schema**:
  ```typescript
  export const checkoutPayloadSchema = step1ContactSchema.merge(step2BillingSchema).extend({
    items: z.array(
      z.object({
        productId: z.string().uuid(),
        quantity: z.number().int().min(1).max(10),
      })
    ).min(1, "Cart cannot be empty"),
  });
  ```
