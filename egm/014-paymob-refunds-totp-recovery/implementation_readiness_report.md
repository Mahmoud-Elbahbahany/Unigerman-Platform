# Stage 9: Implementation Readiness Report

- **Target**: `specs/014-paymob-refunds-totp-recovery/plan.md` (Lines 1–108)
- **Reviewers**: `egm-implementation-readiness`, `egm-codebase-details`, `egm-style`

---

## Implementation Readiness (`egm-implementation-readiness`)

**Verdict**: Conditionally Ready (0 Blockers, 3 Major, 3 Nit)

1. **Major** — `plan.md` L60–L98 (`Project Structure — Source Code`): Several files required by `tasks.md` and `contracts/` are omitted from `plan.md`'s source-code change list:
   - `backend/config/settings.py` (required by `tasks.md` T011 to register `orders.expire_stale_refund_attempts` in `CELERY_BEAT_SCHEDULE`).
   - `backend/orders/infrastructure/admin.py` (required by `tasks.md` T012 to display `OrderRefundRecord.status` and `gateway_refund_id`).
   - `backend/authentication/management/commands/reset_totp_device.py` (required by `tasks.md` T023 to delegate to `reset_totp_for_user`).
   - Update `plan.md` L60–L98 to list these files explicitly.

2. **Major** — `plan.md` L78, L89–L90 (`admin_site.py / views`, `templates/admin/totp_setup.html`) and `contracts/staff-totp-recovery.md` §2: `plan.md` L78 uses the vague placeholder `admin_site.py / views` without naming the exact view module or the staff login template that renders the post-password "Use a backup code" toggle and `backup_code` input field. Specify the exact file paths (view module + login template) and the HTTP/form mechanism.

3. **Major** — `plan.md` L10, L66 (`refund_service.py`) and `data-model.md` L32–L33 (`Audit`): Both `plan.md` and `data-model.md` require writing an admin audit entry for confirmed refunds and terminal failed refunds (including 2-minute expiry in `expire_stale_refund_attempts`), but neither specifies the concrete audit mechanism (e.g., `log_admin_mutation` / `AuditLog` / `LogEntry`) or exact action-type constants/fields. Name the exact audit model/service and method signature to call from `refund_service.py` and `tasks.py`.

4. **Nit** — `plan.md` L69–L70 (`paymob.py`, `tasks.py`): Inline comments omit `inquire_transaction` (L69) and `expire_stale_refund_attempts` (L70).

5. **Nit** — `plan.md` L91–L97 (`backend/tests/`): `tasks.md` T005 adds a webhook non-interference test in `test_paymob_webhook_security.py` or `test_paymob_webhook_idempotency.py` (for FR-003), which is not listed in `plan.md`. Pick one concrete test file and list it in both `plan.md` and `tasks.md`.

6. **Nit** — `plan.md` L72 (`backend/orders/migrations/`): `data-model.md` L17 and `tasks.md` T008 specify that the migration must default existing `OrderRefundRecord` rows to `status="Confirmed"` (with blank `gateway_refund_id`) while new gateway attempts start as `Pending`. Note this two-step/default migration requirement in `plan.md` L72.

---

## Codebase Details Auditor (`egm-codebase-details`)

**Verification Summary**: All referenced existing files, models (`Order`, `OrderRefundRecord`, `PaymentTransaction`), domain ports (`PaymentGateway`), adapters (`PaymobGateway`), application services (`OrderRefundService`, `TOTPService`), Celery task modules (`orders/infrastructure/tasks.py`, `orders/tasks.py`), logging scrubber (`common/logging.py` `SENSITIVE_KEYS`), admin site (`StaffOTPAdminSite`), setup template (`templates/admin/totp_setup.html`), and all 6 `backend/tests/test_*.py` suites exist and accurately match the actual codebase under `backend/`. **0 Blockers** found.

1. **Major** — `plan.md` (lines 60–98, `### Source Code`): The `Source Code` tree lists both existing files to be modified and new files to be created without marking each path as `Create`, `Modify`, or `Delete`. Marking each entry's operation prevents ambiguity during implementation.

2. **Nit** — `plan.md` (line 78) vs. `backend/authentication/infrastructure/admin_views.py`: Line 78 refers to `admin_site.py / views`. In the codebase, the TOTP setup view (`staff_totp_setup_view`) lives in `backend/authentication/infrastructure/admin_views.py`. Name `admin_views.py` explicitly.

3. **Nit** — `plan.md` (line 69) vs. lines 10 & 35: The inline comment on `gateways/paymob.py` lists only `PaymobGateway.refund_transaction`, omitting `inquire_transaction`.

4. **Nit (Reuse & Locale Default Note)** — `backend/orders/infrastructure/tasks.py` (lines 25–98), `backend/orders/infrastructure/models.py` (line 130), `plan.md` (line 37): `send_payment_receipt_email` already establishes the exact Celery retry/backoff (`max_retries=3`, `default_retry_delay=60`, `retry_backoff=True`, `retry_backoff_max=600`) and `EmailMultiAlternatives` + `render_to_string` pattern that `send_order_refund_email` and `send_order_cancelled_email` should reuse. Note that `Order.locale` defaults to `"ar"` in `orders/infrastructure/models.py` (and `send_payment_receipt_email` falls back to `"ar"`), whereas `plan.md` line 37 specifies defaulting to `"en"` for the new refund/cancellation templates — ensure explicit fallback handling so `order.locale` is respected when set and defaults to `"en"` only when blank/invalid.

---

## Style Critic (`egm-style`)

*(Shared with Stage 7)*
1. **Nit** — `Technical Context` (line 22): Calibrate `(< 1 min delivery under normal SMTP)` to what the system controls.
2. **Nit** — `Project Structure` (line 100): Drop filler intensifier `strictly` in `strictly Django Admin features`.
