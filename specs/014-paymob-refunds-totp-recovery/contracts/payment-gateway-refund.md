# Contract: Payment Gateway Refund Port & Celery Email Tasks

**Feature**: `014-paymob-refunds-totp-recovery`

## 1. Domain Port: `PaymentGateway.refund_transaction` and `inquire_transaction`

File: `backend/orders/domain/payment_gateway.py`

```python
@dataclass(frozen=True)
class RefundTransactionResult:
    gateway_refund_id: str
    is_success: bool
    amount_cents: int
    raw_status: str
    error_message: str = ""
```

```python
@dataclass(frozen=True)
class TransactionInquiryResult:
    known: bool
    already_refunded: bool
    gateway_refund_id: str = ""
    error_message: str = ""
```

Method signatures on `PaymentGateway(ABC)`:

```python
@abstractmethod
def refund_transaction(self, transaction_id: str, amount_cents: int) -> RefundTransactionResult:
    """Execute a full refund. Confirmation is this call's own success response."""

@abstractmethod
def inquire_transaction(self, transaction_id: str) -> TransactionInquiryResult:
    """Report whether the settled payment is already refunded. Unknown must not be treated as not refunded."""
```

### Paymob Adapter Behavior

`refund_transaction`:
- **Endpoint**: `POST {base_url}/api/acceptance/void_refund/refund`
- **Headers**: `Authorization: Token {secret_key}`, `Content-Type: application/json`. Do not send `Idempotency-Key`.
- **Body**: `{"transaction_id": transaction_id, "amount_cents": amount_cents}`
- **Timeout**: `(3, 10)` seconds
- **Success**: HTTP 200/201 with a non-empty `id` and a truthy `success` or `is_refunded` → `is_success=True`, `gateway_refund_id=str(data["id"])`.
- **Failure / Timeout**: `is_success=False`, empty `gateway_refund_id`, non-sensitive `error_message`. Network errors stay inside the result. They do not escape as unhandled exceptions.

`inquire_transaction`:
- **Endpoint**: `GET {base_url}/api/acceptance/transactions/{transaction_id}`
- **Headers**: `Authorization: Token {secret_key}`
- **Timeout**: `(3, 10)` seconds
- **Already refunded**: HTTP 200 and (`is_refunded` is true, or `amount_cents > 0` and `refunded_amount_cents >= amount_cents`). `known=True`, `already_refunded=True`. Use a nested refund id when the payload has one; otherwise the transaction id. If `amount_cents` is missing or `<= 0` and `is_refunded` is not explicitly true, return `known=False`.
- **Not refunded**: HTTP 200 and the flags above are false. `known=True`, `already_refunded=False`.
- **Unknown**: Timeout, non-200, or a body that does not say. `known=False`. The caller must not POST a refund.

### Application Rules
- First staff attempt: Phase A creates or reuses the single row as `Pending`, then POSTs. No inquiry.
- Staff retry of `Failed`: inquire first. Already refunded → `Confirmed` without POST. Not refunded → POST. Unknown → stay `Failed`, no POST.
- `Pending` with `pending_since` older than 2 minutes → `Failed` plus a failed-refund audit, and no gateway call, whether the flip is done on the next staff action or by the beat task.
- A later Paymob webhook must not create a second refund or change a `Confirmed` reference.

## 2. Celery Tasks (`backend/orders/infrastructure/tasks.py`)

### `orders.send_order_refund_email`
- **Arguments**: `(order_number: str)`
- **Templates**: `emails/refund_en.html`, `emails/refund_en.txt`, `emails/refund_ar.html`, `emails/refund_ar.txt`
- **Required Context**: `order`, `refund_record` (`amount_egp`, `reason`, `gateway_refund_id`), `locale` (`en` or `ar`, defaulting to `en`)
- **Retry Policy**: `max_retries=3`, `default_retry_delay=60`, `retry_backoff=True`, `retry_backoff_max=600`

### `orders.send_order_cancelled_email`
- **Arguments**: `(order_number: str, reason: str = "")`
- **When**: Only after staff cancels an unpaid (`Pending_Payment`) order. Not sent for paid orders and not sent for student self-cancel in this feature.
- **Templates**: `emails/cancelled_en.html`, `emails/cancelled_en.txt`, `emails/cancelled_ar.html`, `emails/cancelled_ar.txt`
- **Required Context**: `order`, `reason`, `locale` (`en` or `ar`, defaulting to `en`)
- **Retry Policy**: `max_retries=3`, `default_retry_delay=60`, `retry_backoff=True`, `retry_backoff_max=600`

### `orders.expire_stale_refund_attempts`
- **Arguments**: none
- **Behavior**: Inside `transaction.atomic()`, lock candidate `OrderRefundRecord` rows with `select_for_update(skip_locked=True)`, re-check `status == "Pending"` and `pending_since` older than 2 minutes, set each to `Failed` with a non-sensitive failure reason, leave the order `Paid`, and write the failed-refund audit via `log_admin_mutation` attributed to `record.refunded_by` and `record.reason`. Do not call Paymob.
- **Schedule**: Celery beat, once per minute.
