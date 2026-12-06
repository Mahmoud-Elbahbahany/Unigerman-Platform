# Phase 0 Research: End-to-End Paymob Refunds, Customer Notifications & Staff TOTP Recovery

**Feature**: `014-paymob-refunds-totp-recovery` | **Date**: 2026-12-05

## 1. Paymob Refund API & Idempotent Execution

- **Decision**: Extend `PaymentGateway` with `refund_transaction(transaction_id, amount_cents) -> RefundTransactionResult` and `inquire_transaction(transaction_id) -> TransactionInquiryResult`. Implement both in `PaymobGateway`. Refund uses `POST {base_url}/api/acceptance/void_refund/refund` with `Authorization: Token {secret_key}`, body `transaction_id` and `amount_cents`, timeout `(3, 10)`. Inquiry uses `GET {base_url}/api/acceptance/transactions/{transaction_id}` with the same auth and timeout. The order becomes `Refunded` only when the refund POST returns success with a reference, or when a staff retry’s inquiry shows that payment is already refunded. Paymob’s refund endpoint does not provide a reliable idempotency key, so the header is not sent.
- **Rationale**:
  - The clarified spec treats the refund call’s own success response as confirmation. A later webhook must not start a second refund.
  - `amount_cents = int(Decimal(str(order.total_egp)) * 100)` keeps EGP exact (`NUMERIC(10, 2)` to integer piasters) with no floats (Principle I).
  - The database row lock is released before either HTTP call (Principles IV and VII).
  - Inquiry before a second POST is the duplicate-refund guard. If inquiry errors or does not say whether the payment was refunded, the record stays `Failed` and no POST is sent.
- **Lock-free flow**:
  1. **Phase A**: Lock the order. Require `Paid`. One `OrderRefundRecord` per order. `Confirmed` or fresh `Pending` (younger than 2 minutes) is rejected. `Pending` with `pending_since` older than 2 minutes is marked `Failed`, audited, and not sent to Paymob in this step. A missing record is created as `Pending`. A `Failed` record is set back to `Pending` on the same row. Set `pending_since` to now. Commit.
  2. **Phase B** (no row lock): If this attempt is a retry of a previous `Failed` row, call `inquire_transaction` first. If `already_refunded` and a non-empty reference is available, skip the POST. If inquiry is unknown, stop and mark `Failed` in Phase C without a POST. If inquiry says not refunded, or this is the first attempt, call `refund_transaction`.
  3. **Phase C**: Lock `Order` and `OrderRefundRecord` with `select_for_update()`. On POST success, or on inquiry that already shows a refund: set the same record `Confirmed` (even if concurrently flipped to `Failed` by Beat), store `gateway_refund_id`, set the order `Refunded`, audit via `log_admin_mutation`, and `transaction.on_commit` → `send_order_refund_email`. On decline, timeout, or 5xx: if still `Pending`, set `Failed`, keep the order `Paid`, audit the failure via `log_admin_mutation` with no secrets, and show staff a validation error. A `Pending` row still open after 2 minutes is expired by the next staff retry/open and by a 1-minute Celery Beat task (`orders.expire_stale_refund_attempts`) that locks rows with `select_for_update(skip_locked=True)`, re-checks `status == "Pending"` and `pending_since < cutoff`, flips `Pending` → `Failed`, and writes the audit attributed to `record.refunded_by` / `record.reason`. That beat task does not call Paymob.
- **Inquiry reference**: Prefer a distinct refund id from the inquiry payload when present. If the payload only reports `is_refunded` or a full `refunded_amount_cents` on the original transaction, store that transaction id so `gateway_refund_id` is non-empty.
- **Alternatives Considered**:
  - *Idempotency-Key header on the refund POST*: Rejected. Paymob’s void/refund API does not document or guarantee that header, so it cannot prevent a second refund.
  - *Automatic HTTP retries*: Rejected. Staff retries manually after `Failed`.
  - *Holding `select_for_update()` across the HTTP call*: Rejected. It holds a PgBouncer connection for up to 10 seconds.
  - *A `Refund_Pending` order status*: Rejected. The order stays `Paid` until confirmation.

## 2. Automated Bilingual Refund & Cancellation Emails

- **Decision**: Add two Celery tasks in `backend/orders/infrastructure/tasks.py` (re-exported in `backend/orders/tasks.py`), mirroring `send_payment_receipt_email`:
  - `orders.send_order_refund_email(order_number: str)` → renders `emails/refund_en.html` / `emails/refund_en.txt` or `emails/refund_ar.html` / `emails/refund_ar.txt`.
  - `orders.send_order_cancelled_email(order_number: str, reason: str)` → renders `emails/cancelled_en.html` / `emails/cancelled_en.txt` or `emails/cancelled_ar.html` / `emails/cancelled_ar.txt`.
- **Rationale**:
  - Reuses the existing `EmailMultiAlternatives` TLS SMTP path, `max_retries=3`, `default_retry_delay=60`, `retry_backoff=True`, `retry_backoff_max=600` (Constitution Principle IV).
  - Dispatched via `transaction.on_commit(...)` from `process_full_refund` after `Confirmed`, and from `cancel_order` only after an unpaid order becomes `Cancelled`. `cancel_order` already rejects `Paid` orders. A paid order produces the refund email only. The student order API and SPA do not gain refund amount, reason, or gateway reference fields.
  - Locale defaults to `en` when `order.locale` is missing or unrecognized (per spec Edge Cases & Constitution Principle VI).
- **Alternatives Considered**:
  - *Synchronous SMTP inside Django Admin view*: Rejected — blocks staff UI and violates Constitution Principle IV.

## 3. Staff TOTP Single-Use Backup Recovery Codes

- **Decision**: Add a `StaffTOTPRecoveryCode` Django model in `backend/authentication/infrastructure/models.py` (re-exported in `authentication/models.py`) storing `user` (FK), `code_hash` (Django `make_password` using the project's configured Argon2 hasher), `is_used` (bool), `used_at` (DateTimeField nullable), and `created_at`.
- **Rationale**:
  - Format: 8 uppercase alphanumeric characters grouped as `XXXX-XXXX` drawn via `secrets.choice` from a 32-character Crockford-like alphabet excluding `0`, `O`, `1`, `I` (`23456789ABCDEFGHJKLMNPQRSTUVWXYZ`), yielding $32^8 = 2^{40}$ (~1.1 trillion) possibilities per code — immune to brute force under the 5-attempt / 15-minute Redis rate limiter.
  - Normalization on input: strip whitespace, uppercase, and remove hyphens before hashing/verifying so `ABCD-EFGH` and `abcdefgh` both match cleanly.
  - Sign-in keeps the 6-digit authenticator field as it is. A separate “Use a backup code” action posts `backup_code` instead of `otp_token`. `TOTPService.consume_recovery_code(user, backup_code)` normalizes that value, checks unused hashes with `check_password` outside any row lock, and on match consumes it with an atomic conditional update (`StaffTOTPRecoveryCode.objects.filter(pk=matched.pk, is_used=False).update(is_used=True, used_at=now())`, requiring `updated == 1`) before returning the remaining unused count. A recovery code typed into the authenticator field is rejected as an invalid authenticator code.
  - Post-login banner: Django `messages.warning(request, ...)` on `StaffOTPAdminSite.login` when authenticated via recovery code, displaying the exact remaining unused code count.
  - Emergency reset: `TOTPService.reset_totp_for_user` deletes all `StaffTOTPRecoveryCode` rows for the user alongside `TOTPDevice` rows.
  - Log scrubbing: extend `SENSITIVE_KEYS` in `backend/common/logging.py` with `"recovery_code"` and `"backup_code"` (`"token"` is already present and substring-matches `"totp_token"` / `"otp_token"`).
- **Alternatives Considered**:
  - *`django-otp` StaticDevice*: Rejected — `StaticDevice` stores tokens in plaintext in the database, violating FR-009 (irreversible cryptographic hash storage).
