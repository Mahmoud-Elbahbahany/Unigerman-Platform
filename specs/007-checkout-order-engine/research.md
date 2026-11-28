# Research & Technical Decisions: Two-Step Checkout Engine & Server-Side Order Recalculation

**Feature Directory**: `specs/007-checkout-order-engine`  
**Date**: 2026-11-28  
**Status**: Completed  

---

## 1. Technical Context & Clarification Resolution

### 1.1 Server-Side Price Recalculation Engine & STRIDE `TM-001` Mitigation
- **Context**: Clients submit an array of `{ productId, quantity }` to `POST /api/v1/checkout/`. A compromised or malicious client might submit altered `price` or `total` fields.
- **Decision**: The backend service completely ignores any client-supplied `price`, `unit_price`, or `total` fields in the incoming payload. The application service loads active catalog products from PostgreSQL inside a `transaction.atomic()` block, multiplies `product.price_egp * quantity` using Python `Decimal`, and calculates the total order amount. If any product is inactive (`is_active = False`) or does not exist, the transaction aborts with HTTP 400 Bad Request.
- **Rationale**: Mitigates STRIDE threat `TM-001` (price tampering) completely at the domain and application boundary.
- **Alternatives Considered**:
  - *Client sends prices and backend verifies equality*: Rejected because it exposes internal comparison logic and introduces client float vs server Decimal rounding discrepancies.
  - *Signed cart tokens from catalog*: Unnecessary complexity; database query for up to 10 items in indexed PostgreSQL takes < 2 ms.

### 1.2 Guest Order Verification & Authorization via `GuestOrderToken`
- **Context**: Guests must be able to complete checkout without account friction, yet retrieve their placed order on `GET /api/v1/orders/{orderNumber}/` without enabling unauthorized strangers to enumerate guest orders.
- **Decision**: When an unauthenticated visitor completes checkout, the backend creates the order with `user = null` and generates a signed cryptographic token using `django.core.signing.TimestampSigner(salt='orders.guest_access')`. The token encodes `{ order_number: order.order_number, email: order.customer_email }` and is signed with HMAC-SHA256 using Django `SECRET_KEY`. It has a maximum age of 24 hours (86,400 seconds), matching the standard payment window. The client presents this token in the `X-Guest-Order-Token` HTTP header or `?token=` query parameter when querying `GET /api/v1/orders/{orderNumber}/`.
- **Rationale**: Stateless, zero database bloat, tamper-proof, and aligns with Constitution Principle III.
- **Alternatives Considered**:
  - *Database-stored random access key*: Requires extra database column, index, and storage cleanup.
  - *Public unauthenticated GET by orderNumber*: Rejected due to severe data leak vulnerability (exposing student name, phone, address).
  - *Email challenge / OTP*: Adds unnecessary friction for immediate post-checkout order review.

### 1.3 Collision-Resistant Human-Readable Order Numbers
- **Context**: Order numbers must be human-readable, unique, indexed, and formatted as `UG-YYYYMMDD-XXXXXXXX`.
- **Decision**: The backend generates order numbers as:
  `UG-{YYYYMMDD}-{SUFFIX}` where `{YYYYMMDD}` is the current date in Cairo time (`Africa/Cairo`) and `{SUFFIX}` is an 8-character string drawn from an unambiguous base32 alphabet (`23456789ABCDEFGHJKLMNPQRSTUVWXYZ`, excluding `0`, `1`, `O`, `I`).
  A database unique constraint (`unique=True` and `db_index=True`) protects the column. The service generates the candidate string and attempts persistence within a retry loop (up to 5 attempts). If 5 collisions occur consecutively, it aborts with HTTP 503 Service Unavailable.
- **Rationale**: 8 characters drawn from 32 symbols yields $32^8 \approx 1.09 \times 10^{12}$ combinations per day, making collisions practically zero while maintaining human readability on receipts.
- **Alternatives Considered**:
  - *Database sequence / autoincrement*: Leaks order volume to competitors and allows sequential probing.
  - *Full UUID4*: Unfriendly for human phone support or wire transfer reference codes.

### 1.4 Student Self-Service Order Cancellation
- **Context**: Constitution Principle IV mandates: "A student MAY cancel an order only while it is unpaid. Refunds MUST be performed by staff in Django Admin. The SPA MUST NOT offer a refund action in v1."
- **Decision**: Implement `POST /api/v1/orders/{orderNumber}/cancel/`. The endpoint:
  1. Enforces student authentication (`IsAuthenticated`).
  2. Verifies that `order.user == request.user`.
  3. Uses `select_for_update()` inside `transaction.atomic()`.
  4. Checks `order.status == Order.Status.PENDING_PAYMENT`. If status is `Paid`, `Cancelled`, or `Refunded`, returns HTTP 400 with `"Only unpaid orders can be cancelled."`
  5. Transitions status to `Order.Status.CANCELLED`.
  In the React SPA, a cancellation button is exposed on the order detail view, guarded by a destructive confirmation modal requiring affirmative confirmation before dispatching the request (Constitution Principle VI).
- **Rationale**: Full compliance with Constitution Principle IV and VI.
- **Alternatives Considered**:
  - *Allowing guest cancellation*: Rejected; unauthenticated cancellations could cause denial-of-service or dispute issues. Guests must contact support to cancel.

### 1.5 Client Form Architecture: React Hook Form + Zod & Dynamic Cart Sync
- **Context**: Two-step checkout with complex phone, email, and affirmative legal consent validation across step boundaries.
- **Decision**: 
  - Single React Hook Form instance with a multi-step wizard controller.
  - Zod schemas:
    - `step1ContactSchema`: validates `firstName`, `lastName` (2-50 chars, regex allowing Arabic and Latin letters, spaces, hyphens, apostrophes; rejecting digits), `email` (RFC format), `phone` (Egyptian mobile regex: `/^(?:\+20|0)?1[0125]\d{8}$/`).
    - `step2BillingSchema`: validates `billingAddress` (min 10 chars), `billingCountry` (literal "Egypt"), `termsAgreed` (literal `true`).
    - `checkoutFormSchema`: combination of both steps.
  - Step 1 advances only when `form.trigger(['firstName', 'lastName', 'email', 'phone'])` passes.
  - When cart items change in `cartStore`, the checkout review table re-renders dynamically. If the cart becomes empty, it displays `EmptyCartView`.
  - Upon receiving HTTP 201 Created from `/api/v1/checkout/`, `cartStore.clearCart()` is invoked immediately to purge state and `localStorage`.
- **Rationale**: High performance, zero unnecessary re-renders, seamless multi-step navigation without state loss.

### 1.6 CSRF Protection for Guest & Authenticated Checkouts
- **Context**: The frontend and backend run on separate origins / ports. CSRF must be enforced on `POST /api/v1/checkout/` and `POST /api/v1/orders/{orderNumber}/cancel/`.
- **Decision**: The existing frontend API client interceptor (`frontend/src/api/client.ts`) handles CSRF token extraction from `csrftoken` cookies and dispatches `X-CSRFToken` headers. For guests visiting `/create-order` without an existing cookie, the checkout page automatically calls `GET /api/v1/auth/csrf/` on mount if no cookie is present, ensuring subsequent POST requests succeed without 403 CSRF failures.
- **Rationale**: Enforces Constitution Principle III transport hardening across all state-changing endpoints.

---

## 2. Summary of Key Architectural Decisions

| Area | Decision | Technology / Mechanism |
| :--- | :--- | :--- |
| **Monetary Types** | Exact Decimal | PostgreSQL `NUMERIC(10, 2)`, Python `Decimal`, string serialization (`"45500.00"`) |
| **Price Validation** | Recalculate from DB | PostgreSQL `catalog_product.price_egp`, ignore client prices |
| **Order Number** | Structured Human-Readable | `UG-YYYYMMDD-XXXXXXXX` (Base32, collision backoff max 5) |
| **Guest Security** | Signed Token | `django.core.signing.TimestampSigner`, 24-hour expiration |
| **Client Form** | Multi-step RHF + Zod | React Hook Form, Zod schema validation, 44px touch targets |
| **Cancellation** | Self-Service Unpaid Only | `POST /orders/{orderNumber}/cancel/` with confirmation modal |
| **Cart Lifecycle** | Immediate Purge | `cartStore.clearCart()` on HTTP 201 Created |
