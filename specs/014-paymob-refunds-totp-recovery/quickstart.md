# Quickstart Validation Guide: End-to-End Paymob Refunds, Customer Notifications & Staff TOTP Recovery

**Feature**: `014-paymob-refunds-totp-recovery` | **Date**: 2026-12-05

## Prerequisites
- Backend virtual environment active with Django migrations applied (`python manage.py migrate`).
- Existing test suite passes before changes.

## Validation Scenarios

### 1. End-to-End Paymob Refund & Idempotency
```bash
cd backend
pytest tests/test_staff_orders_refund.py tests/test_paymob_gateway.py tests/test_payment_gateway_abstraction.py -v
```
**Expected Outcomes**:
- Refunding a `Paid` order calls `PaymentGateway.refund_transaction` with exact `amount_cents` (`int(Decimal(str(order.total_egp)) * 100)`). The refund POST’s success response sets the single `OrderRefundRecord` to `Confirmed` with `gateway_refund_id`, sets `Order.status` to `Refunded`, and writes an audit entry.
- A timeout, HTTP 5xx, or decline sets that same record to `Failed`, keeps the order `Paid`, and writes a failed-refund audit entry. No second Paymob call runs automatically.
- A staff retry of `Failed` calls `inquire_transaction` first. Already refunded stores the reference and confirms without POST. An unknown inquiry stays `Failed` and does not POST.
- A `Pending` row whose `pending_since` is older than 2 minutes becomes `Failed` with no gateway call.
- A second submission while the record is `Pending` or `Confirmed` is rejected.

### 2. Automated Bilingual Refund & Cancellation Emails
```bash
cd backend
pytest tests/test_celery_payment_tasks.py tests/test_staff_orders_refund.py -v
```
**Expected Outcomes**:
- Staff refund dispatches `orders.send_order_refund_email` after DB commit in English (`en`) or Arabic (`ar`), including order number, refund amount in EGP, reason, and `gateway_refund_id`.
- Staff cancellation of an unpaid order dispatches `orders.send_order_cancelled_email` after DB commit in English (`en`) or Arabic (`ar`), including order number and cancellation reason. Cancelling a paid order is rejected and sends no cancellation email.
- Transient SMTP failures schedule up to 3 retries with backoff without rolling back the refund or cancellation.

### 3. Staff TOTP Single-Use Backup Recovery Codes & Log Scrubbing
```bash
cd backend
pytest tests/test_staff_totp_auth.py tests/test_logging.py -v
```
**Expected Outcomes**:
- Confirming TOTP at `/totp/setup/` generates and displays 8 `XXXX-XXXX` recovery codes once and stores only Argon2 hashes in `StaffTOTPRecoveryCode`.
- Signing in through the separate “Use a backup code” field with an unused recovery code authenticates the staff user, consumes that code (`is_used=True`), and displays a warning banner with the remaining code count. The same code in the 6-digit authenticator field does not authenticate.
- Reusing a consumed recovery code fails and increments the 5-attempt / 15-minute Redis rate limiter.
- Running `python manage.py reset_totp_device <email>` deletes all `TOTPDevice` and `StaffTOTPRecoveryCode` rows for that user.
- Structured JSON logs and PostgreSQL error logs redact `recovery_code` / `recovery_codes` / `backup_code` / `totp_token` to `[REDACTED]`.

### 4. Lint & Full Regression Gate
```bash
cd backend
ruff check .
pytest
```
