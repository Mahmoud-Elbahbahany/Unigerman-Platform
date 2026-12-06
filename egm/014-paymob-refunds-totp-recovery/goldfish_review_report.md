Status: resolved

# Goldfish Annotated Review Report

**Target:** `specs/014-paymob-refunds-totp-recovery/plan.md` (`full file`, plus companion design artifacts `research.md`, `data-model.md`, `contracts/payment-gateway-refund.md`, `contracts/staff-totp-recovery.md`)  
**Resolution Mode:** Auto Accept  
**Summary:** 17 `PROPOSE FIX` applied (7 Majors, 10 Nits) | 0 `CONTEST` | 0 `ESCALATE` | 0 `DECLINE` | 0 remaining unaddressed issues.

---

## Prioritized Findings & Applied Fixes

### [ACT-01] [`egm-zoom-out`, `egm-comprehension`, `egm-design`, `egm-implementation-readiness`] - Severity: Major
* **Affected Scope:** `plan.md` (Summary, Technical Context, Constitution Check, Project Structure), `research.md`, `contracts/payment-gateway-refund.md`, `data-model.md`
* **AI Suggestion:** `PROPOSE FIX` (Applied)
* **Justification:** Documented `orders.expire_stale_refund_attempts` (1-minute Celery Beat task + lazy check) in `plan.md` and `backend/config/settings.py`, added `select_for_update(skip_locked=True)` + Phase C `Confirmed` precedence to eliminate Beat-vs-Phase-C races, and attributed background Beat audit entries to `record.refunded_by` and `record.reason`.

### [ACT-02] [`egm-design`] - Severity: Major
* **Affected Scope:** `research.md`, `data-model.md`, `contracts/staff-totp-recovery.md`, `plan.md`
* **AI Suggestion:** `PROPOSE FIX` (Applied)
* **Justification:** Replaced `select_for_update()` consumption with an atomic conditional update (`StaffTOTPRecoveryCode.objects.filter(pk=matched.pk, is_used=False).update(is_used=True, used_at=timezone.now())` requiring `updated == 1`) to eliminate concurrent single-use replay races.

### [ACT-03] [`egm-design`] - Severity: Major
* **Affected Scope:** `contracts/payment-gateway-refund.md`
* **AI Suggestion:** `PROPOSE FIX` (Applied)
* **Justification:** Added `amount_cents > 0` and `refunded_amount_cents >= amount_cents` guard (returning `known=False` if `amount_cents` is missing or `<= 0` and `is_refunded` is not true) to prevent `0 == 0` false positives.

### [ACT-04] [`egm-implementation-readiness`, `egm-zoom-out`] - Severity: Major
* **Affected Scope:** `plan.md` (Source Code tree)
* **AI Suggestion:** `PROPOSE FIX` (Applied)
* **Justification:** Added `backend/config/settings.py`, `backend/orders/infrastructure/admin.py`, and `backend/authentication/management/commands/reset_totp_device.py` to `plan.md`.

### [ACT-05] [`egm-implementation-readiness`, `egm-codebase-details`] - Severity: Major
* **Affected Scope:** `plan.md`, `contracts/staff-totp-recovery.md`
* **AI Suggestion:** `PROPOSE FIX` (Applied)
* **Justification:** Replaced `admin_site.py / views` with explicit `admin_site.py`, `admin_views.py`, and `templates/admin/login.html` override for the post-password "Use a backup code" toggle and `backup_code` input field.

### [ACT-06] [`egm-implementation-readiness`, `egm-comprehension`] - Severity: Major
* **Affected Scope:** `plan.md`, `research.md`, `data-model.md`, `contracts/payment-gateway-refund.md`
* **AI Suggestion:** `PROPOSE FIX` (Applied)
* **Justification:** Explicitly named `authentication.infrastructure.audit.log_admin_mutation` as the audit helper called from `refund_service.py` and `expire_stale_refund_attempts`.

### [ACT-07] [`egm-codebase-details`] - Severity: Major
* **Affected Scope:** `plan.md` (Source Code tree)
* **AI Suggestion:** `PROPOSE FIX` (Applied)
* **Justification:** Annotated every file in the `plan.md` Source Code tree with `[Create]` or `[Modify]`.

### [NIT-01]–[NIT-10] [`egm-zoom-out`, `egm-comprehension`, `egm-design`, `egm-structural`, `egm-style`, `egm-implementation-readiness`, `egm-codebase-details`] - Severity: Nit
* **AI Suggestion:** `PROPOSE FIX` (All 10 Applied)
* **Changes Applied:**
  - `NIT-01`: Added `inquire_transaction` to `paymob.py` comment in `plan.md`.
  - `NIT-02`: Trimmed `SENSITIVE_KEYS` additions to `"recovery_code"` and `"backup_code"` across `plan.md`, `research.md`, and `contracts/staff-totp-recovery.md`.
  - `NIT-03`: Replaced undefined "DB error rows" with "persisted audit/error payloads" in `plan.md`.
  - `NIT-04`: Noted `OrderRefundRecord` migration default (`Confirmed` for legacy rows, `Pending` for new attempts) in `plan.md`.
  - `NIT-05`: Selected `test_paymob_webhook_idempotency.py` for FR-003 webhook non-interference in `plan.md`.
  - `NIT-06`: Documented `refunded_by` and `reason` update on staff retry in `data-model.md`.
  - `NIT-07`: Clarified `order.locale` respected when set and falling back to `"en"` when blank/unrecognized in `plan.md`.
  - `NIT-08`: Added blank line before ordered list in `plan.md` `## Summary`.
  - `NIT-09`: Folded `## Post-Design Constitution Check` into `## Constitution Check` in `plan.md`.
  - `NIT-10`: Calibrated `Performance Goals` email wording and removed filler `strictly` in `plan.md`.
