# Guest / Visitor — Full Lifecycle

## Stage 1: Arrival & Language Selection
1. **Trigger**: Visitor opens the website at `/` or a localized path (`/en/...`, `/ar/...`).
2. **Behavior**: `frontend/src/routes/index.tsx` matches the URL to the target screen and wraps it in the shared layout (header, navigation, footer, language switcher).
3. **State**: Language preference (English LTR or Arabic RTL) and cart state are managed client-side in `web.state` (`frontend/src/i18n/`, `frontend/src/store/`).

## Stage 2: Exploration & Discovery
1. Visitor browses:
   - **Home** (`HomePage.tsx`): Hero banner, featured courses, services, testimonials, FAQs.
   - **Catalog** (`CatalogPage.tsx`) & **Course Detail** (`ProductDetailPage.tsx`): Fetches active categories and courses from `api.catalog` (backed by Redis cache in `backend/catalog/infrastructure/cache.py`).
   - **Services** (`ServicesPage.tsx`), **About** (`AboutPage.tsx`), **Partnerships** (`PartnershipsPage.tsx`), and **Legal** (`PrivacyPage.tsx`, `RefundPage.tsx`, `TermsPage.tsx`).
2. **Dead-End / Unknown URL**: Any unmatched route renders `NotFoundPage.tsx` with a navigation link back to safety.

## Stage 3: Engagement (Inquiries & Leads)
1. **Contact Inquiry**: Visitor selects a branch (New Cairo or Maadi) and service of interest on `ContactPage.tsx` and submits a message to `POST /api/v1/contact`.
   - Server cleans the phone number, validates name/message (`backend/inquiries/domain/inquiry.py`), enforces the **3 submissions / 10 minutes per IP** cap, saves to Postgres, and queues a Celery notification to staff.
2. **Institutional Partnership Lead**: University or school representative submits an inquiry on `PartnershipsPage.tsx` to `POST /api/v1/leads`.

## Stage 4: Guest Checkout & Payment
1. Visitor adds one or more courses/services to the cart (`web.checkout`) and opens `CheckoutPage.tsx`.
2. Visitor enters billing details and submits `POST /api/v1/checkout` (rate-limited to **5 tries/minute** for guests).
3. Server verifies prices directly from Postgres (never trusting client totals), creates an `Order` in `Pending_Payment`, requests a payment session from **Paymob**, and returns the Paymob checkout URL plus a **24-hour signed guest access token**.
4. Visitor completes payment on Paymob. Paymob sends an asynchronous webhook to `POST /api/v1/webhooks/paymob`.
5. Server verifies the HMAC signature, marks the order `Paid`, and queues Celery tasks to email the bilingual receipt (`receipt_en.html` / `receipt_ar.html`) and notify staff (`staff_notification.html`).

## Stage 5: Post-Checkout Order Management
1. Visitor views order status on `OrderStatusPage.tsx` (`GET /api/v1/orders/<orderNumber>`) using their 24-hour signed token.
2. If unpaid (`Pending_Payment`), the guest can:
   - **Retry payment** via `POST /api/v1/orders/<orderNumber>/pay` (refreshes/returns Paymob link).
   - **Cancel order** via `POST /api/v1/orders/<orderNumber>/cancel` (transitions to terminal `Cancelled` state).
3. If already `Paid`, cancellation is blocked (refunds are staff-only under Law 181/2018).

## Stage 6: Conversion to Student
- At any point, the guest can navigate to `RegisterPage.tsx` and create a Student account (`POST /api/v1/auth/register`), transitioning into the [Student Lifecycle](../student/lifecycle.md).

---

## Edge Cases & Failure Paths

| Scenario | System Behavior |
|---|---|
| **Inquiry spam (>3 in 10 min from same IP)** | `backend/inquiries/infrastructure/rate_limit.py` rejects the request with HTTP `429`. |
| **Guest checkout burst (>5/min)** | `backend/orders/infrastructure/views.py` throttles the request with HTTP `429`. |
| **Expired guest order token (>24h)** | `backend/orders/infrastructure/tokens.py` rejects the token; guest cannot view/cancel the order without contacting staff. |
| **Paymob webhook delayed or missed** | A periodic Celery Beat task (`backend/orders/infrastructure/tasks.py`) checks unpaid orders every 15 minutes to reconcile payment status. |
| **Guest tries to cancel a `Paid` order** | Rejected by `OrderStateMachine`; paid orders can only be refunded by Staff in the admin panel. |
| **Guest visits `/admin` or `/wp-admin`** | `generic_probe_trap` in `backend/config/urls.py` immediately returns HTTP `404`. |
