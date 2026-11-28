# Quickstart & Validation Guide: Two-Step Checkout Engine & Server-Side Order Recalculation

**Feature Branch**: `007-checkout-order-engine`  
**Feature Directory**: `specs/007-checkout-order-engine`  
**Date**: 2026-11-28  
**Status**: Ready for Verification  

---

## Prerequisites & Environment Setup

1. **Backend Environment**:
   - Python 3.15.2 with Django 6.1.3 and dependencies installed (`uv sync` or active virtualenv).
   - PostgreSQL 16+ running and accessible via PgBouncer or direct connection.
   - Run database migrations:
     ```bash
     cd backend
     python manage.py migrate
     ```
2. **Frontend Environment**:
   - Node.js 26.13.1 LTS with dependencies installed (`npm install` inside `frontend/`).
3. **Database Seeding**:
   - Ensure at least one active product exists in the catalog:
     ```bash
     python backend/manage.py shell -c "from catalog.infrastructure.models import Product, Category; cat = Category.objects.first() or Category.objects.create(name_en='Courses', name_ar='دورات', slug='courses'); Product.objects.get_or_create(slug='test-prep-pkg', defaults={'title_en': 'Test Prep Package', 'title_ar': 'باقة تحضير تجريبية', 'category': cat, 'price_egp': '45500.00', 'is_active': True})"
     ```

---

## Validation Scenario 1: Server-Side Price Recalculation & Tamper Rejection (STRIDE TM-001)

**Goal**: Verify that client-submitted prices are completely ignored and totals are recalculated from PostgreSQL `NUMERIC(10, 2)` columns.

1. **Execute Tampered Price POST**:
   ```bash
   # Obtain CSRF token
   curl -s -c cookies.txt http://localhost:8000/api/v1/auth/csrf/
   CSRF_TOKEN=$(grep csrftoken cookies.txt | awk '{print $7}')
   PRODUCT_ID=$(python backend/manage.py shell -c "from catalog.infrastructure.models import Product; print(Product.objects.filter(is_active=True).first().id)")

   # Attempt to submit 1.00 EGP for a 45,500.00 EGP product
   curl -i -X POST http://localhost:8000/api/v1/checkout/ \
     -b cookies.txt \
     -H "X-CSRFToken: $CSRF_TOKEN" \
     -H "Content-Type: application/json" \
     -d '{
       "customerFirstName": "Karim",
       "customerLastName": "El-Sayed",
       "customerEmail": "karim@example.com",
       "customerPhone": "+201001234567",
       "billingAddress": "123 El-Tahrir Street, Dokki",
       "billingCountry": "Egypt",
       "termsAgreed": true,
       "items": [
         {
           "productId": "'"$PRODUCT_ID"'",
           "quantity": 2,
           "price": "1.00",
           "total": "2.00"
         }
       ]
     }'
   ```
2. **Expected Outcome**:
   - HTTP 201 Created.
   - Response returns `totalAmountEgp: "91000.00"` (recalculated as `45500.00 * 2`), ignoring client-submitted `"1.00"`.
   - Returns a unique `orderNumber` (e.g. `UG-20261128-7A8K9MNP`) and `paymentUrl: "/orders/UG-20261128-7A8K9MNP/pay"`.
   - Returns a non-empty `guestOrderToken`.

---

## Validation Scenario 2: Mandatory Affirmative Legal Consent (Law 181/2018)

**Goal**: Verify that omitting or passing `termsAgreed: false` rejects order creation.

1. **Submit Checkout Without Agreement**:
   ```bash
   curl -i -X POST http://localhost:8000/api/v1/checkout/ \
     -b cookies.txt \
     -H "X-CSRFToken: $CSRF_TOKEN" \
     -H "Content-Type: application/json" \
     -d '{
       "customerFirstName": "Karim",
       "customerLastName": "El-Sayed",
       "customerEmail": "karim@example.com",
       "customerPhone": "+201001234567",
       "billingAddress": "123 El-Tahrir Street, Dokki",
       "billingCountry": "Egypt",
       "termsAgreed": false,
       "items": [{"productId": "'"$PRODUCT_ID"'", "quantity": 1}]
     }'
   ```
2. **Expected Outcome**:
   - HTTP 400 Bad Request.
   - Zero orders or line items persisted in PostgreSQL.

---

## Validation Scenario 3: Guest Order Retrieval with Signed `GuestOrderToken`

**Goal**: Prove that an unauthenticated caller can view their order using the 24-hour signed token, while unauthorized callers receive HTTP 401.

1. **Query Without Guest Token**:
   ```bash
   curl -i http://localhost:8000/api/v1/orders/UG-20261128-7A8K9MNP/
   ```
   *Expected Outcome*: HTTP 401 Unauthorized.

2. **Query With Valid Guest Token**:
   ```bash
   curl -i http://localhost:8000/api/v1/orders/UG-20261128-7A8K9MNP/ \
     -H "X-Guest-Order-Token: $GUEST_TOKEN"
   ```
   *Expected Outcome*: HTTP 200 OK with full order details, line items, and current status `Pending_Payment`.

---

## Validation Scenario 4: Student Self-Service Order Cancellation

**Goal**: Prove an authenticated student can cancel their unpaid order and that already paid orders cannot be cancelled.

1. **Authenticate as Student & Cancel Unpaid Order**:
   ```bash
   curl -i -X POST http://localhost:8000/api/v1/orders/$ORDER_NUMBER/cancel/ \
     -b student_session.txt \
     -H "X-CSRFToken: $STUDENT_CSRF"
   ```
   *Expected Outcome*: HTTP 200 OK, `status: "Cancelled"`.

2. **Attempt Repeat Cancellation**:
   ```bash
   curl -i -X POST http://localhost:8000/api/v1/orders/$ORDER_NUMBER/cancel/ \
     -b student_session.txt \
     -H "X-CSRFToken: $STUDENT_CSRF"
   ```
   *Expected Outcome*: HTTP 400 Bad Request (`"Only unpaid orders can be cancelled."`).

---

## Automated Test Suites

Run automated test suites covering backend recalculation, state machines, and frontend checkout wizards:

```bash
# 1. Backend pytest suite (Money, Recalculation, Orders API, Token Security)
docker exec unigerman_django pytest tests/test_checkout_submission.py tests/test_order_price_recalculation.py tests/test_order_status_and_cancellation.py tests/test_guest_checkout_token.py -v

# 2. Frontend Vitest suite (Zod schema validation, Cart-checkout synchronization)
npm run test:run --prefix frontend -- tests/unit/checkoutSchema.test.ts tests/components/cartCheckoutSync.test.tsx

# 3. Code formatting & linting gates
docker exec unigerman_django ruff check .
npm run build --prefix frontend
```
