# Consolidated EGM Review Report: `specs/014-paymob-refunds-totp-recovery/plan.md`

- **Target Document**: `specs/014-paymob-refunds-totp-recovery/plan.md` (Lines 1–108, full file)
- **Pipeline Mode**: Uninterrupted Full Flow (Stages 5, 6, 7, 8, 9)
- **Overall Verdict**: **Conditionally Ready — 0 🔴 Blockers, 7 🟡 Majors, 10 🟢 Nits**
- **Stage Reports**:
  - Stage 5: `zoom_out_report.md`
  - Stage 6: `comprehension_report.md`
  - Stage 7: `critic_report.md`
  - Stage 8: `intermediate_zoom_out_report.md`
  - Stage 9: `implementation_readiness_report.md`

---

## Executive Summary

All 7 Constitution Principles pass, no false technical compromises were detected, and all existing backend file paths, models, services, templates, and test suites referenced in `plan.md` match the actual codebase. The primary gap is an undocumented stale-`Pending` expiration mechanism (`expire_stale_refund_attempts` Celery Beat job vs. lazy expiry), along with two concurrency/correctness edge cases in supporting design contracts and several missing file paths in the `plan.md` source tree.

---

## Consolidated Action Items

### 🔴 Blockers (0)

None.

---

### 🟡 Majors (7)

- **[ACT-01] Resolve and document the 2-minute stale `Pending` refund expiry mechanism**
  - **Scope**: `plan.md` L10, L22, L35, L68, L70–L71; `research.md` §1; `contracts/payment-gateway-refund.md` L61, L79–L82; `data-model.md` L33
  - **Issue**: `plan.md` states that a `Pending` refund with no confirmation for 2 minutes becomes `Failed`, but never specifies *what* executes that transition. Meanwhile, `research.md`, `contracts/`, and `tasks.md` T011 introduce a 1-minute Celery Beat task (`orders.expire_stale_refund_attempts`) that introduces Beat-vs-Phase-C race conditions and loses the HTTP request user context for auditing.
  - **Action**: Choose one path and document it consistently across `plan.md` and supporting docs:
    - *Option A (Autonomous Beat)*: Add `expire_stale_refund_attempts` to `plan.md` (`orders/infrastructure/tasks.py` and `backend/config/settings.py`), lock rows with `select_for_update(skip_locked=True)` + re-check `status == "Pending"` & `pending_since < cutoff`, ensure Phase C `Confirmed` always wins over a concurrent `Failed` flip, and attribute Beat audit entries to `record.refunded_by` / `record.reason`.
    - *Option B (Simpler lazy expiry, if FR-004/FR-014 permits)*: Drop the 1-minute Beat task and rely on inline timeout handling plus lazy expiry (`pending_since < now - 2m`) on admin view/retry.

- **[ACT-02] Eliminate concurrent single-use recovery code replay race**
  - **Scope**: `research.md` L42; `data-model.md` L51; `plan.md` L75
  - **Issue**: Checking Argon2 hashes and then acquiring `select_for_update()` without re-checking `is_used=False` allows two concurrent logins with the same backup code to both authenticate.
  - **Action**: Consume matched codes with an atomic conditional update: `StaffTOTPRecoveryCode.objects.filter(pk=matched.pk, is_used=False).update(is_used=True, used_at=timezone.now())` and require `updated == 1` before authenticating.

- **[ACT-03] Guard `inquire_transaction` against malformed `0 == 0` false-positive `already_refunded`**
  - **Scope**: `contracts/payment-gateway-refund.md` L54
  - **Issue**: Comparing `refunded_amount_cents == amount_cents` without verifying `amount_cents > 0` (or passing `expected_amount_cents: int`) could evaluate `0 == 0` as `already_refunded=True` on a malformed Paymob response.
  - **Action**: Require `amount_cents > 0` and `refunded_amount_cents >= amount_cents` (or pass `expected_amount_cents`), returning `known=False` whenever `amount_cents` is missing or `<= 0`.

- **[ACT-04] Complete the `plan.md` Source Code file inventory**
  - **Scope**: `plan.md` L60–L98
  - **Issue**: `plan.md` omits files required by `tasks.md` and `contracts/`: `backend/config/settings.py` (if Beat task is kept), `backend/orders/infrastructure/admin.py`, and `backend/authentication/management/commands/reset_totp_device.py`.
  - **Action**: Add these missing paths to `plan.md` L60–L98.

- **[ACT-05] Specify exact staff TOTP login view, template, and backup-code form contract**
  - **Scope**: `plan.md` L78, L89–L90; `contracts/staff-totp-recovery.md` §2
  - **Issue**: `plan.md` L78 uses the placeholder `admin_site.py / views` (the actual setup view is `backend/authentication/infrastructure/admin_views.py`) and omits the staff login template path and form/toggle mechanism for the post-password "Use a backup code" field.
  - **Action**: Name `admin_views.py`, the exact login template path, and the form field/branch contract in `StaffOTPAdminSite.login`.

- **[ACT-06] Name the concrete admin audit mechanism and signature**
  - **Scope**: `plan.md` L10, L66; `data-model.md` L32–L33
  - **Issue**: Both documents require auditing confirmed and terminal failed refunds without naming the concrete model/helper (e.g., `log_admin_mutation` / `AuditLog`) or action constants/fields.
  - **Action**: Explicitly name the audit helper/model and parameters called from `refund_service.py` (and `tasks.py` if Beat expiry is retained).

- **[ACT-07] Mark `Create` / `Modify` / `Delete` operations in `plan.md` Source Code tree**
  - **Scope**: `plan.md` L60–L98
  - **Issue**: Existing files to modify and new files to create are mixed in the tree without operation labels.
  - **Action**: Annotate each path in `plan.md` L60–L98 with `[Create]` or `[Modify]`.

---

### 🟢 Nits (10)

- **[NIT-01] Add `inquire_transaction` to `paymob.py` inline comment** (`plan.md` L69) — currently lists only `PaymobGateway.refund_transaction`.
- **[NIT-02] Keep `SENSITIVE_KEYS` minimal in `backend/common/logging.py`** (`plan.md` L82) — `"token"` is already in `SENSITIVE_KEYS` and substring-matches `"totp_token"`; only `"recovery_code"` and `"backup_code"` need to be added.
- **[NIT-03] Clarify "DB error rows" in Constitution Check** (`plan.md` L36) — define or remove the undefined phrase "DB error rows".
- **[NIT-04] Document `OrderRefundRecord` migration default** (`plan.md` L72) — note that existing rows migrate to `status="Confirmed"` while new attempts start as `Pending`.
- **[NIT-05] Pick one concrete webhook non-interference test file** (`plan.md` L91–L97; `tasks.md` T005) — choose either `test_paymob_webhook_security.py` or `test_paymob_webhook_idempotency.py` and list it in both files.
- **[NIT-06] Clarify `refunded_by` / `reason` update semantics on staff retry** (`data-model.md` L28) — state that Phase A updates `refunded_by` and `reason` to the retrying staff member and reason.
- **[NIT-07] Note `Order.locale` fallback difference (`"ar"` vs. `"en"`)** (`plan.md` L37; `orders/infrastructure/tasks.py`) — `Order.locale` defaults to `"ar"` in the model, whereas new refund/cancellation templates default to `"en"` when blank/invalid; document explicit fallback handling while reusing `send_payment_receipt_email`'s retry/backoff pattern.
- **[NIT-08] Add blank line before ordered list in `## Summary`** (`plan.md` L9–L10) — improves Markdown portability.
- **[NIT-09] Fold `## Post-Design Constitution Check` into `## Constitution Check`** (`plan.md` L102–L104) — matches `plan-template.md` 1:1.
- **[NIT-10] Tighten two style phrasings** (`plan.md` L22, L100) — calibrate `(< 1 min delivery under normal SMTP)` to system-controlled enqueue/dispatch, and drop filler `strictly` in `strictly Django Admin features`.

---

## Traceability Matrix

| Consolidated ID | Severity | Source Stage(s) & Raw Findings |
|---|---|---|
| ACT-01 | 🟡 Major | Stage 5 Zoom Out #1; Stage 6 Comprehension #1; Stage 7 Design #2, #3, #5; Stage 8 Intermediate Zoom Out #1; Stage 9 Impl Readiness #1, #4 |
| ACT-02 | 🟡 Major | Stage 7 Design #1; Stage 8 Intermediate Zoom Out #2 |
| ACT-03 | 🟡 Major | Stage 7 Design #4; Stage 8 Intermediate Zoom Out #2 |
| ACT-04 | 🟡 Major | Stage 5 Zoom Out #3; Stage 8 Intermediate Zoom Out #3; Stage 9 Impl Readiness #1 |
| ACT-05 | 🟡 Major | Stage 9 Impl Readiness #2; Stage 9 Codebase Details #2 |
| ACT-06 | 🟡 Major | Stage 6 Comprehension #3; Stage 8 Intermediate Zoom Out #3; Stage 9 Impl Readiness #3 |
| ACT-07 | 🟡 Major | Stage 9 Codebase Details #1 |
| NIT-01 | 🟢 Nit | Stage 5 Zoom Out #3; Stage 6 Comprehension #4; Stage 7 Design #6; Stage 8 Intermediate Zoom Out #3; Stage 9 Impl Readiness #4; Stage 9 Codebase Details #3 |
| NIT-02 | 🟢 Nit | Stage 5 Zoom Out #2; Stage 8 Intermediate Zoom Out #3 |
| NIT-03 | 🟢 Nit | Stage 6 Comprehension #2; Stage 8 Intermediate Zoom Out #3 |
| NIT-04 | 🟢 Nit | Stage 9 Impl Readiness #6 |
| NIT-05 | 🟢 Nit | Stage 9 Impl Readiness #5 |
| NIT-06 | 🟢 Nit | Stage 7 Design #6 |
| NIT-07 | 🟢 Nit | Stage 9 Codebase Details #4 |
| NIT-08 | 🟢 Nit | Stage 7 Structural #1 |
| NIT-09 | 🟢 Nit | Stage 7 Structural #2; Stage 8 Intermediate Zoom Out #3 |
| NIT-10 | 🟢 Nit | Stage 7 & 9 Style #1, #2 |
