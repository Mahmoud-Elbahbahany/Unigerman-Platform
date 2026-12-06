## What this proposes

This plan proposes three backend-only upgrades to the UniGerman Django modular monolith (`orders`, `authentication`, and `common` modules) with no frontend SPA changes:
1. **End-to-End Paymob Refunds**: Extend the `PaymentGateway` port and `PaymobGateway` adapter with `refund_transaction` and `inquire_transaction`. `OrderRefundService.process_full_refund` maintains one `OrderRefundRecord` per order, executes Paymob HTTP calls outside DB row locks using exact integer piaster amounts, and transitions an order to `Refunded` only upon a successful refund response or a staff retry inquiry confirming an already-refunded payment. Stale `Pending` rows unconfirmed after 2 minutes transition to `Failed` without issuing a second gateway call, and confirmed or terminal failed attempts are audited.
2. **Automated Bilingual Emails**: Add asynchronous Celery tasks (`send_order_refund_email`, `send_order_cancelled_email`) with English and RTL Arabic HTML/plain-text templates, dispatched via `transaction.on_commit(...)` after a confirmed refund or staff cancellation of an unpaid order.
3. **Staff TOTP Backup Recovery Codes**: Add an Argon2-hashed `StaffTOTPRecoveryCode` model (8 single-use `XXXX-XXXX` codes) displayed once on `/totp/setup/`, accepted only in a separate "Use a backup code" field after password login (under the existing 5-attempt/15-minute rate limit), displaying a remaining-count banner upon use, invalidated on `reset_totp_device`, and scrubbed from logs via `SENSITIVE_KEYS` in `backend/common/logging.py`.

## How the existing system works, per this document

The existing system is a backend modular monolith built with Python 3.15.2, Django 6.1.3, Django REST Framework, PostgreSQL 16+ (via Django ORM and PgBouncer), and Redis (for Celery and rate limiting), deployed on a 7-service Linux Docker Compose topology alongside a separate frontend SPA. It follows Clean Architecture per module (`domain/`, `application/`, `infrastructure/`), with `PaymentGateway` / `PaymobGateway` handling payments in `orders` (using `NUMERIC(10, 2)` EGP amounts) and `OrderRefundRecord` / `OrderRefundService` already existing in some form to be extended. Staff operations and TOTP 2FA live strictly in Django Admin, with an existing `/totp/setup/` view, a 5-attempt/15-minute rate limiter, a `reset_totp_device` CLI reset command, and centralized sensitive-key scrubbing in `backend/common/logging.py`.

---

## Findings

1. **Severity**: Major  
   **Affected Scope**: Summary (line 10), Technical Context (line 22), Constitution Check (line 35), Project Structure (line 68)  
   **Discrepancy Description & Rationale**: The plan states three times that a `Pending` refund row with no confirmation for 2 minutes becomes `Failed` with no second gateway call, and adds `pending_since` to `OrderRefundRecord`, but never explains *what* triggers or executes this state transition (e.g., a scheduled Celery Beat task, a lazy check during the next staff retry/admin view, or an inline timeout handler). Without naming the mechanism, a reader cannot tell how stale `Pending` records are actually transitioned or whether a background worker is required.

2. **Severity**: Nit  
   **Affected Scope**: Constitution Check (line 36)  
   **Discrepancy Description & Rationale**: The note states that extending `SENSITIVE_KEYS` in `backend/common/logging.py` scrubs plaintext recovery codes and tokens from "JSON logs and DB error rows." "DB error rows" is not defined anywhere in the document, leaving it unclear what database table stores error rows or how `logging.py` scrubs them.

3. **Severity**: Nit  
   **Affected Scope**: Summary (line 10)  
   **Discrepancy Description & Rationale**: The plan states "Confirmed and terminal Failed attempts are audited" without specifying or linking the audit mechanism (e.g., an existing audit log table, Django Admin `LogEntry`, or structured application log).

4. **Severity**: Nit  
   **Affected Scope**: Project Structure (line 69)  
   **Discrepancy Description & Rationale**: The inline comment for `orders/infrastructure/gateways/paymob.py` lists only `# PaymobGateway.refund_transaction`, omitting `inquire_transaction`, even though Summary (line 10) and Constitution Check (line 35) specify that `PaymobGateway` implements both methods.
