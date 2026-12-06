# Stage 5: Initial Zoom Out Review Report

- **Target**: `specs/014-paymob-refunds-totp-recovery/plan.md` (Lines 1–108)
- **Reviewers**: `egm-zoom-out`, `egm-inventive-catalyst`

---

## Zoom Out Review (`egm-zoom-out`)

**Overall Assessment**: `plan.md` is well-scoped, stays at an appropriate architectural altitude without dropping into implementation weeds, and reuses existing modular monolith components (`PaymentGateway`, `OrderRefundService`, `OrderRefundRecord`, `TOTPService`, `StaffTOTPRateLimiter`, `log_admin_mutation`, and the Celery email pattern). No Blocker issues found; 1 Major architectural/simplicity discrepancy and 2 Nits identified.

### Finding 1 — Major
- **Affected Scope**: `Summary` (line 10) and `Project Structure -> Source Code` (lines 60–98)
- **Simplicity Rationale**: `research.md` §1, `contracts/payment-gateway-refund.md`, and `tasks.md` (T011) introduce a new 1-minute Celery Beat polling task (`orders.expire_stale_refund_attempts` in `backend/orders/infrastructure/tasks.py` and `CELERY_BEAT_SCHEDULE` in `backend/config/settings.py`), yet `plan.md` omits both the beat task and `settings.py` entirely. From a simplicity standpoint, because the Paymob HTTP call is bounded by a `(3, 10)`s timeout and handled inline, a `Pending` row can only remain open past 2 minutes if the worker process crashes/SIGKILLs mid-request—meaning a 1-minute polling job runs 1,440 times/day for a rare crash edge case that Phase A already expires lazily on next staff access/retry. Either simplify by removing the 1-minute beat task (relying on inline timeout handling + lazy expiry on admin view/retry) or, if autonomous expiry of crash-orphaned rows is strictly required to satisfy FR-004/FR-014, explicitly document `expire_stale_refund_attempts` and `backend/config/settings.py` in `plan.md`.

### Finding 2 — Nit
- **Affected Scope**: `Project Structure -> Source Code` (line 82: `backend/common/logging.py`)
- **Simplicity Rationale**: `backend/common/logging.py` (`sanitize_value`, lines 44–47) already performs substring matching against `SENSITIVE_KEYS`, which already includes `"token"` (line 20). As a result, `"totp_token"` and `"otp_token"` are already redacted without any change, and adding `"recovery_code"` and `"backup_code"` alone will also substring-match `"recovery_codes"` and `"backup_codes"`. Keep `SENSITIVE_KEYS` minimal by adding only `"recovery_code"` and `"backup_code"`.

### Finding 3 — Nit
- **Affected Scope**: `Project Structure -> Source Code` (lines 68–70)
- **Simplicity Rationale**: Minor source-tree omissions relative to the design: `orders/infrastructure/gateways/paymob.py` only notes `PaymobGateway.refund_transaction` (omitting `inquire_transaction`), and `orders/infrastructure/admin.py` (exposing `OrderRefundRecord.status` and `gateway_refund_id` in Django Admin) is omitted from the file tree.

---

## Inventive Catalyst Review (`egm-inventive-catalyst`)

**Verdict**: No false compromise detected.

**Rationale**:
- **Paymob Refunds**: The plan already resolves the primary concurrency/latency contradiction (DB row-lock contention vs. external gateway latency) via a 3-phase lock-free state machine (`Pending` → lock-free HTTP `inquire_transaction` / `refund_transaction` → `Confirmed`/`Failed`), and resolves duplicate-refund risk without an unsupported provider idempotency header via inquiry-before-retry plus bounded 2-minute stale `Pending` expiration.
- **Bilingual Notifications**: Email delivery is already decoupled from order state transitions via `transaction.on_commit(...)` and Celery (Intermediary) with bounded retries and backoff.
- **Staff TOTP Recovery Codes**: Argon2 verification over at most 8 unused codes is bounded by the 5-attempt/15-minute staff rate limiter, and plaintext exposure is eliminated via one-time display and `SENSITIVE_KEYS` log scrubbing.

All remaining constraints (synchronous staff admin feedback, manual-only retries, single refund record per order, no self-service code regeneration in v1) are explicit product/constitutional bounds rather than unexamined technical compromises.
