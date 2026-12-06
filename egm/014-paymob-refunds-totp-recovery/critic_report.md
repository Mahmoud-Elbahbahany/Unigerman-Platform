# Stage 7: Critic Review Report

- **Target**: `specs/014-paymob-refunds-totp-recovery/plan.md` (Lines 1–108)
- **Reviewers**: `egm-design`, `egm-structural`, `egm-style`

---

## Design Critic (`egm-design`)

No **Blockers** found in the overall architecture (all 7 Constitution Principles are respected). **5 Major** findings and **1 Nit**:

### 1. [Major] Single-Use Recovery Code Race Condition Under Concurrent Logins
- **Affected Scope**: `specs/014-paymob-refunds-totp-recovery/research.md` (line 42), `data-model.md` (line 51), `plan.md` (line 75).
- **Finding & Recommendation**: `research.md` specifies checking unused Argon2 hashes with `check_password` and then locking the matched row to set `is_used=True`. If two concurrent sign-in requests submit the same backup code simultaneously, both can pass `check_password` before either commits. If the second request acquires `select_for_update()` without re-verifying `is_used=False`, it will also authenticate, violating FR-010 and SC-005.
  - **Recommendation**: After finding a hash match in memory (without holding a DB lock during Argon2 verification), consume the code using an atomic conditional update: `StaffTOTPRecoveryCode.objects.filter(pk=matched.pk, is_used=False).update(is_used=True, used_at=timezone.now())` and require `updated == 1` before authenticating the user.

### 2. [Major] Race Condition Between `expire_stale_refund_attempts` and Phase C Commit
- **Affected Scope**: `specs/014-paymob-refunds-totp-recovery/research.md` (lines 14–16), `contracts/payment-gateway-refund.md` (lines 61, 79–82).
- **Finding & Recommendation**: Phase A releases the DB row lock before calling Paymob in Phase B. If `expire_stale_refund_attempts` (Celery Beat) runs concurrently with Phase C, or if two Beat ticks / a staff retry and Beat overlap:
  1. `expire_stale_refund_attempts` could overwrite a newly `Confirmed` record back to `Failed` or emit duplicate failed-refund audit entries.
  2. If `Pending` is expired to `Failed` while Paymob actually succeeded, Phase C must not discard the confirmed gateway refund.
  - **Recommendation**:
    - In `expire_stale_refund_attempts`, lock candidate rows with `select_for_update(skip_locked=True)` inside `transaction.atomic()`, re-check `status == "Pending"` and `pending_since < cutoff`, then update to `Failed` and write the audit entry.
    - In Phase C, lock the `Order` and `OrderRefundRecord` with `select_for_update()`. If the gateway returned `is_success=True` (or inquiry confirmed `already_refunded=True`), transition to `Confirmed` and `Order.status = Refunded` even if the record was concurrently flipped to `Failed`. Only transition `Pending -> Failed` if `status == "Pending"`.

### 3. [Major] `expire_stale_refund_attempts` and Celery Beat Schedule Missing from `plan.md`
- **Affected Scope**: `specs/014-paymob-refunds-totp-recovery/plan.md` (lines 10, 70–71, 91–97).
- **Finding & Recommendation**: `research.md` (line 16) and `contracts/payment-gateway-refund.md` (lines 79–82) define a new Celery Beat task `orders.expire_stale_refund_attempts` running once per minute. However, `plan.md` omits this task from the Summary, the `backend/orders/infrastructure/tasks.py` entry (line 70), the `CELERY_BEAT_SCHEDULE` configuration file (e.g., `backend/config/settings.py`), and the test plan.
  - **Recommendation**: Add `expire_stale_refund_attempts` to `plan.md` under `orders/infrastructure/tasks.py`, document the Celery Beat schedule configuration file in the Project Structure, and include Beat task tests in `test_celery_payment_tasks.py` or `test_staff_orders_refund.py`.

### 4. [Major] False-Positive `already_refunded` Risk in `inquire_transaction`
- **Affected Scope**: `specs/014-paymob-refunds-totp-recovery/contracts/payment-gateway-refund.md` (line 54).
- **Finding & Recommendation**: The contract defines `already_refunded=True` when `is_refunded` is true OR `refunded_amount_cents` equals the original captured amount. Because `inquire_transaction(transaction_id)` does not accept `expected_amount_cents`, if a malformed or partial Paymob response has missing/zero `amount_cents` and `refunded_amount_cents == 0`, `0 == 0` would falsely evaluate as `already_refunded=True` and mark an unrefunded order as `Refunded`.
  - **Recommendation**: Require `amount_cents > 0` and `refunded_amount_cents >= amount_cents` (or pass `expected_amount_cents: int` into `inquire_transaction`), and return `known=False` whenever `amount_cents` is missing or `<= 0`.

### 5. [Major] Unspecified Audit Actor for Background `expire_stale_refund_attempts`
- **Affected Scope**: `specs/014-paymob-refunds-totp-recovery/contracts/payment-gateway-refund.md` (line 81), `data-model.md` (line 33).
- **Finding & Recommendation**: FR-014 requires that a `Pending` refund aged to `Failed` after 2 minutes be written to the audit log with the acting staff member, timestamp, reason, and non-sensitive outcome. Because `expire_stale_refund_attempts` runs in Celery Beat without an HTTP request/user context, the design does not specify where the actor and reason come from.
  - **Recommendation**: Explicitly specify that `expire_stale_refund_attempts` attributes the audit log entry to `record.refunded_by` and copies `record.reason` from the `OrderRefundRecord`.

### 6. [Nit] `refunded_by` and `reason` Update Semantics on Staff Retry
- **Affected Scope**: `specs/014-paymob-refunds-totp-recovery/data-model.md` (line 28), `plan.md` (line 69).
- **Finding & Recommendation**:
  1. When Staff B retries a `Failed` refund originally initiated by Staff A, `data-model.md` should state explicitly that Phase A updates `refunded_by` and `reason` on the reused `OrderRefundRecord` to the retrying staff user and their submitted reason.
  2. `plan.md` line 69 (`gateways/paymob.py`) lists only `PaymobGateway.refund_transaction`; add `inquire_transaction` for consistency with line 64.

---

## Structural Critic (`egm-structural`)

**Verdict**: PASS (0 Blockers, 0 Majors, 2 Nits)

1. **Nit** — `## Summary` (lines 9–10): The ordered list (`1.`, `2.`, `3.`) begins on line 10 immediately after the lead-in paragraph on line 9 without a separating blank line. Adding a blank line improves Markdown portability across strict parsers.
2. **Nit** — `## Post-Design Constitution Check` (lines 102–104): `plan-template.md` does not define a separate `## Post-Design Constitution Check` H2 section (the post-Phase 1 re-check is expected under `## Constitution Check`). Folding it into `## Constitution Check` achieves 1:1 structural parity with the template.

---

## Style Critic (`egm-style`)

**Overall Assessment**: Clean, dry, and factual. 0 Blockers, 0 Majors, 2 Nits:

1. **Nit** — `Technical Context` (line 22, `Performance Goals`): `(< 1 min delivery under normal SMTP)` is an uncalibrated performance claim paired with a vague hedge ("normal SMTP"). Narrow the goal to what the system controls (asynchronous enqueueing via `transaction.on_commit` / Celery worker dispatch) or drop the external delivery estimate.
2. **Nit** — `Project Structure` (line 100, `Structure Decision`): In `strictly Django Admin features`, the intensifier `strictly` is filler. Replace with `Django Admin features` or `Django Admin-only features`.
