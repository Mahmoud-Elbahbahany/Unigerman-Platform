# UniGerman Backend Services

Django 6.1.3 + DRF + Celery 5.x + PostgreSQL (pgbouncer) + Redis backend powering the UniGerman educational platform.

---

## Payment Gateway Integration (Paymob) & Asynchronous Workers

The orders subsystem (`orders/`) implements **Clean Architecture** (Constitution Principle VII) with complete gateway abstraction behind `PaymentGateway(ABC)`. Payment processing is hosted via Paymob Unified Checkout (PCI-DSS SAQ A compliant; zero cardholder data touches UniGerman infrastructure).

### Required Environment Variables

Configure the following variables in your `.env` file:

```dotenv
# Paymob Unified Checkout Credentials
PAYMOB_API_KEY=your_paymob_api_key_here
PAYMOB_PUBLIC_KEY=your_paymob_public_key_here
PAYMOB_SECRET_KEY=your_paymob_secret_key_here
PAYMOB_HMAC_SECRET=your_dedicated_paymob_hmac_secret_here
PAYMOB_INTEGRATION_ID=123456
PAYMOB_API_BASE_URL=https://accept.paymob.com

# Asynchronous Email & Staff Alerts
STAFF_NOTIFICATION_EMAIL=staff-orders@unigerman.edu
DEFAULT_FROM_EMAIL=noreply@unigerman.edu

# Celery & Redis Task Broker (Isolated DBs)
CELERY_BROKER_URL=redis://redis:6379/1
CELERY_RESULT_BACKEND=redis://redis:6379/2
```

> **Security Note (Constitution Principle IV)**: `PAYMOB_HMAC_SECRET` must strictly remain isolated from Django's `SECRET_KEY`. Zero card numbers (PAN), CVVs, or gateway secrets are ever logged or persisted.

### Webhook & Payment Endpoints

- **`POST /api/v1/checkout/`**: Initiates order, recalculates pricing server-side against PostgreSQL `NUMERIC(10, 2)` columns, creates Paymob Intention, and returns Unified Checkout portal URL.
- **`POST /api/v1/orders/{orderNumber}/pay/`**: Retrieves or refreshes Unified Checkout URL for pending orders.
- **`POST /api/v1/webhooks/paymob/?hmac={signature}`**: Public webhook callback authenticated via HMAC-SHA512 over Paymob's 20 fields. Commits transactions with PostgreSQL ACID row-locking (`select_for_update()`) and idempotency enforcement (< 50ms SLA).

### Celery Asynchronous Tasks & Beat Schedule

- **`orders.send_payment_receipt_email`**: Dispatches itemized bilingual HTML and plain-text receipts over TLS in customer's chosen language (`ar` or `en`).
- **`orders.notify_staff_new_paid_order`**: Dispatches intake advisor alerts in English.
- **`orders.reconcile_pending_orders`**: Scheduled every 15 minutes via Celery Beat:
  - Bulk-expires pending orders older than 24 hours to `Expired`.
  - Queries Paymob Transaction Inquiry API for unconfirmed orders between 30 minutes and 24 hours (`[:50]` batch) to recover from dropped webhooks (`TRK-002`).

### Running Tests

Execute unit and integration tests inside the Docker container:

```bash
docker exec unigerman_django pytest tests/test_paymob_gateway.py
docker exec unigerman_django pytest tests/test_paymob_webhook_security.py
docker exec unigerman_django pytest tests/test_paymob_webhook_idempotency.py
docker exec unigerman_django pytest tests/test_celery_payment_tasks.py
docker exec unigerman_django pytest tests/test_payment_reconciliation.py
docker exec unigerman_django pytest tests/test_payment_gateway_abstraction.py
```
