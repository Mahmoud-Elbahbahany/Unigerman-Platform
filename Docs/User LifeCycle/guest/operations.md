# Guest / Visitor — Operations Reference

Each operation below provides a **plain-language summary**, a **technical trace**, and a **Floorplan Answer Board** referencing real nodes and routes from `floorplan/architecture.json`.

---

## 1. Browse Catalog & View Course Details

### Plain-Language Summary
A visitor opens the course catalog or a single course page to explore German language courses and educational services. The server returns cached listings from Redis when available, or reads active items from Postgres.

### Technical Trace
- **Screens**: `frontend/src/pages/CatalogPage.tsx`, `frontend/src/pages/ProductDetailPage.tsx`
- **Client API**: `frontend/src/api/catalog.ts` (5-minute stale cache via `queryKeys.ts`)
- **Backend**: `backend/catalog/infrastructure/views.py` → `backend/catalog/infrastructure/cache.py` (Redis) → `backend/catalog/infrastructure/repositories.py` (Postgres)

### Floorplan Answer Board
| Card `ref` | Why it is on the board |
|---|---|
| `web.pages` | Renders the catalog and course detail screens. |
| `web.server_calls` | Sends catalog and image requests to the main server. |
| `api.catalog` | Serves active categories, filtered courses, details, and stored cover images. |
| `redis` | Serves cached catalog listings so pages load faster. |
| `postgres` | Stores the authoritative categories, courses, and binary cover images. |

**Walkthrough**: `web.pages` → `web.server_calls` → `api.catalog` → `redis` (cache hit) or `postgres` (cache miss).

---

## 2. Submit Contact Inquiry or Partnership Lead

### Plain-Language Summary
A visitor sends a contact message (choosing New Cairo or Maadi branch) or an institutional partnership inquiry. The server validates the input, enforces a 3-per-10-minute cap on contact messages, saves the record, and queues a background alert for staff.

```mermaid
sequenceDiagram
    actor Guest
    participant Web as ContactPage / PartnershipsPage
    participant API as api.inquiries
    participant DB as Postgres
    participant Queue as Redis / Celery Workers

    Guest->>Web: Fills form & clicks Submit
    Web->>API: POST /api/v1/contact (or /api/v1/leads)
    API->>API: Check rate limit (3 / 10 min per IP) & validate
    API->>DB: Save Inquiry / PartnershipLead
    API->>Queue: Enqueue staff notification task
    API-->>Web: 201 Created
    Queue->>Queue: Send staff alert email
```

### Floorplan Answer Board
| Card `ref` | Why it is on the board |
|---|---|
| `frontend/src/pages/contact/ContactPage.tsx` | Captures visitor contact details, branch, and service of interest. |
| `frontend/src/pages/PartnershipsPage.tsx` | Captures institutional partnership lead details. |
| `ANY /api/v1/contact` | Validates, rate-limits (3/10m), saves contact inquiry, and queues staff alert. |
| `ANY /api/v1/leads` | Validates and saves an institutional partnership lead. |
| `api.inquiries` | Runs inquiry rules (`submit_inquiry.py`, `submit_lead.py`) and writes to Postgres. |
| `workers` | Sends the background notification email to staff (`inquiries/infrastructure/tasks.py`). |

**Walkthrough**: `ContactPage.tsx` / `PartnershipsPage.tsx` → `web.server_calls` → `ANY /api/v1/contact` or `ANY /api/v1/leads` → `api.inquiries` → `postgres` + `redis` → `workers`.

---

## 3. Guest Checkout & Paymob Payment

### Plain-Language Summary
A guest reviews their cart, enters billing details, and places an order. The server verifies prices from the database, creates an unpaid order, starts a Paymob payment session, and returns a 24-hour signed access pass so the guest can track their order.

```mermaid
sequenceDiagram
    actor Guest
    participant Web as CheckoutPage
    participant API as api.orders
    participant DB as Postgres
    participant Paymob
    participant Workers as Celery Workers

    Guest->>Web: Submits billing info & cart
    Web->>API: POST /api/v1/checkout (max 5/min)
    API->>DB: Verify product prices & create Order (Pending_Payment)
    API->>Paymob: Request card/wallet payment session
    Paymob-->>API: Checkout URL / payment token
    API-->>Web: Order number + 24h signed token + Paymob URL
    Guest->>Paymob: Completes payment
    Paymob->>API: POST /api/v1/webhooks/paymob (HMAC signed)
    API->>API: Verify HMAC signature
    API->>DB: Mark Order = Paid
    API->>Workers: Queue bilingual receipt + staff alert emails
```

### Floorplan Answer Board
| Card `ref` | Why it is on the board |
|---|---|
| `frontend/src/pages/CheckoutPage.tsx` | Collects billing details and submits the guest cart. |
| `ANY /api/v1/checkout` | Creates the server-priced order (5/min guest cap) and starts Paymob checkout. |
| `api.orders` | Manages order rules, Paymob adapter (`paymob.py`), and 24-hour guest tokens (`tokens.py`). |
| `paymob` | Processes the card/wallet payment and sends the webhook confirmation. |
| `ANY /api/v1/webhooks/paymob` | Verifies Paymob's signature and updates the order to `Paid`. |
| `workers` | Emails the itemized receipt (`receipt_en.html` / `receipt_ar.html`) and alerts staff. |

**Walkthrough**: `CheckoutPage.tsx` → `web.server_calls` → `ANY /api/v1/checkout` → `api.orders` → `paymob` → `ANY /api/v1/webhooks/paymob` → `api.orders` → `postgres` + `redis` → `workers`.

---

## 4. View, Retry Payment, or Cancel a Guest Order

### Plain-Language Summary
Using the 24-hour signed access pass returned at checkout, a guest can inspect their order invoice, retry payment if it is still unpaid, or cancel an unpaid order.

### Floorplan Answer Board
| Card `ref` | Why it is on the board |
|---|---|
| `frontend/src/pages/OrderStatusPage.tsx` | Displays order invoice, status, retry-payment button, and cancel button. |
| `ANY /api/v1/orders/<str:orderNumber>` | Returns order details when presented with a valid 24-hour guest token. |
| `ANY /api/v1/orders/<str:orderNumber>/pay` | Refreshes or returns the Paymob link for an unpaid order. |
| `ANY /api/v1/orders/<str:orderNumber>/cancel` | Cancels an unpaid (`Pending_Payment`) order; rejects `Paid` orders. |
| `api.orders` | Validates the signed token (`tokens.py`) and enforces order state transitions. |

**Walkthrough**: `OrderStatusPage.tsx` → `web.server_calls` → `ANY /api/v1/orders/<str:orderNumber>` (or `/pay`, `/cancel`) → `api.orders` → `postgres`.
