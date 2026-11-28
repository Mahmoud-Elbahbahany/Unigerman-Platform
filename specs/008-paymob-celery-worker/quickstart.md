# Quickstart & Validation Guide: Paymob Payment Gateway Integration, HMAC Webhooks & Celery Worker

**Feature Branch**: `008-paymob-celery-worker`  
**Feature Directory**: `specs/008-paymob-celery-worker`  
**Date**: 2026-11-28  
**Status**: Ready for Verification  
**Spec Reference**: [spec.md](file:///run/media/mahmoud-g-m/__Chaos__10011_11/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/008-paymob-celery-worker/spec.md)

---

## Prerequisites & Environment Setup

1. **Environment Variables**:
   Ensure the following variables are exported in `.env` on the backend server:
   ```bash
   PAYMOB_API_KEY="test_api_key_..."
   PAYMOB_PUBLIC_KEY="pk_test_..."
   PAYMOB_SECRET_KEY="sec_test_..."
   PAYMOB_HMAC_SECRET="test_hmac_secret_abcdef1234567890"
   PAYMOB_INTEGRATION_ID="123456"
   REDIS_URL="redis://localhost:6379/0"
   CELERY_BROKER_URL="redis://localhost:6379/1"
   CELERY_RESULT_BACKEND="redis://localhost:6379/2"
   ```

2. **Run Migrations**:
   ```bash
   cd backend
   python manage.py migrate
   ```

3. **Start Redis & Celery Worker**:
   ```bash
   # In Docker Compose (embedded Beat per 6-service topology):
   docker compose up -d redis celery_worker

   # Or in local development:
   redis-server
   cd backend
   celery -A config worker --beat -l info --concurrency=2
   ```

---

## Validation Scenario 1: Checkout Intention Initialization & Paymob Redirection

**Goal**: Verify that placing an order via `POST /api/v1/checkout/` calls Paymob Intention API and returns the Unified Checkout URL.

1. **Dispatch Checkout Request**:
   ```bash
   # Obtain CSRF token
   curl -s -c cookies.txt http://localhost:8000/api/v1/auth/csrf/
   CSRF_TOKEN=$(grep csrftoken cookies.txt | awk '{print $7}')
   PRODUCT_ID=$(python backend/manage.py shell -c "from catalog.infrastructure.models import Product; print(Product.objects.filter(is_active=True).first().id)")

   # Place order
   curl -i -X POST http://localhost:8000/api/v1/checkout/ \
     -b cookies.txt \
     -H "X-CSRFToken: $CSRF_TOKEN" \
     -H "Content-Type: application/json" \
     -d '{
       "customerFirstName": "Ahmed",
       "customerLastName": "Hassan",
       "customerEmail": "ahmed@example.com",
       "customerPhone": "+201012345678",
       "billingAddress": "15 Nile Corniche, Maadi",
       "billingCountry": "Egypt",
       "termsAgreed": true,
       "items": [{"productId": "'"$PRODUCT_ID"'", "quantity": 1}]
     }'
   ```

2. **Expected Outcome**:
   - HTTP 201 Created.
   - Response contains:
     - `orderNumber`: e.g. `UG-20261128-4K9W2M7P`
     - `paymentUrl`: Unified checkout URL e.g. `https://accept.paymob.com/unifiedcheckout/?publicKey=...` (or fallback retry route `/orders/{orderNumber}/pay/` if mock mode)
     - `totalAmountEgp`: Calculated amount e.g. `"45500.00"`
   - Database record created with `status = 'Pending_Payment'`.

---

## Validation Scenario 2: Webhook HMAC-SHA512 Verification & Spoofing Rejection

**Goal**: Verify that unauthorized or tampered webhook callbacks are rejected with HTTP 401 Unauthorized (`TM-002`), while validly signed callbacks transition orders to `Paid` in < 50ms.

1. **Send Tampered / Invalid Webhook**:
   ```bash
   curl -i -X POST "http://localhost:8000/api/v1/webhooks/paymob/?hmac=invalid_signature_hash" \
     -H "Content-Type: application/json" \
     -d '{
       "id": 99887711,
       "pending": false,
       "success": true,
       "amount_cents": 4550000,
       "currency": "EGP",
       "order": {"id": 1234, "merchant_order_id": "UG-20261128-4K9W2M7P"}
     }'
   ```
   **Expected Outcome**:
   - HTTP 401 Unauthorized.
   - Order remains in `Pending_Payment`.
   - Security audit warning emitted in structured JSON logs.

2. **Send Valid HMAC Webhook**:
   ```bash
   # Generate valid HMAC-SHA512 hash using test secret and deliver:
   python backend/manage.py shell -c "
   import hmac, hashlib, requests
   secret = 'test_hmac_secret_abcdef1234567890'
   payload = {
       'id': 12345678,
       'pending': False,
       'success': True,
       'is_voided': False,
       'is_refunded': False,
       'amount_cents': 4550000,
       'currency': 'EGP',
       'created_at': '2026-11-28T12:00:00Z',
       'order': {'id': 5678, 'merchant_order_id': 'UG-20261128-4K9W2M7P'},
       'source_data': {'pan': '1234', 'sub_type': 'MasterCard', 'type': 'card'}
   }
   # Concatenate Paymob attributes
   concat_str = '4550000' + '2026-11-28T12:00:00Z' + 'EGP' + 'false' + 'false' + '12345678' + '123456' + 'true' + 'false' + 'false' + 'false' + 'false' + 'false' + '5678' + '100' + 'false' + '1234' + 'MasterCard' + 'card' + 'true'
   signature = hmac.new(secret.encode(), concat_str.encode(), hashlib.sha512).hexdigest()
   res = requests.post(f'http://localhost:8000/api/v1/webhooks/paymob/?hmac={signature}', json=payload)
   print('Status:', res.status_code, res.json())
   "
   ```
   **Expected Outcome**:
   - HTTP 200 OK returned in `< 50ms`.
   - `Order.status` transitioned to `Paid` in PostgreSQL.
   - `PaymentTransaction` record created with `gateway_transaction_id = '12345678'` and `status = 'SUCCESS'`.

---

## Validation Scenario 3: Idempotency & Duplicate Callback Protection

**Goal**: Verify that duplicate webhook dispatches commit zero changes and trigger zero duplicate emails (`TM-003`).

1. **Re-send Identical Valid Webhook**:
   - Execute the same POST request from Scenario 2.
2. **Expected Outcome**:
   - HTTP 200 OK returned immediately.
   - Zero duplicate `PaymentTransaction` rows.
   - Zero duplicate Celery tasks enqueued in Redis.
   - Structured audit log acknowledges duplicate callback.

---

## Validation Scenario 4: Asynchronous Receipt Delivery via Celery

**Goal**: Verify that Celery picks up post-payment tasks and sends itemized receipt emails over TLS in the customer's language.

1. **Inspect Celery Worker Logs**:
   - Check Celery logs: `Task orders.infrastructure.tasks.send_payment_receipt_email[...] succeeded in 0.45s`.
   - For an Arabic checkout, verify Arabic HTML receipt rendering.
   - For an English checkout, verify English HTML receipt rendering.
2. **Verify Staff Notification**:
   - Verify `notify_staff_new_paid_order` dispatches an English email to the intake team with student details and direct Django Admin order link.

---

## Validation Scenario 5: Celery Beat Periodic Reconciliation

**Goal**: Verify that orders in `Pending_Payment` > 30 minutes are automatically queried and reconciled (`TRK-002`).

1. **Backdate a Pending Order**:
   ```bash
   python backend/manage.py shell -c "
   from datetime import timedelta
   from django.utils import timezone
   from orders.infrastructure.models import Order
   o = Order.objects.filter(status='Pending_Payment').first()
   if o:
       o.created_at = timezone.now() - timedelta(minutes=45)
       o.save(update_fields=['created_at'])
       print('Backdated order:', o.order_number)
   "
   ```
2. **Run Reconciliation Task**:
   ```bash
   python backend/manage.py shell -c "
   from orders.infrastructure.tasks import reconcile_pending_orders
   res = reconcile_pending_orders()
   print('Reconciliation result:', res)
   "
   ```
3. **Expected Outcome**:
   - The task detects the backdated order, queries Paymob, and fulfills the order if confirmed paid.
   - If older than 24 hours without payment, order status is updated to `Expired`.

---

## Automated Test Suite Execution

Run the complete payment and worker test suite with `pytest`:

```bash
cd backend
pytest tests/test_payment_gateway.py \
       tests/test_paymob_webhook.py \
       tests/test_celery_payment_tasks.py \
       tests/test_payment_reconciliation.py \
       -v
```
