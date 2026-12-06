---
description: "Task list for end-to-end Paymob refunds, bilingual notifications, and staff TOTP recovery"
---

# Tasks: End-to-End Payment Refunds, Customer Notifications & Staff 2FA Recovery

**Input**: Design documents from `/specs/014-paymob-refunds-totp-recovery/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Included. Write each story's tests first and confirm they fail before implementation (project TDD rule).

**Organization**: Tasks are grouped by user story so each story can be implemented and tested on its own.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: User story label (`US1`, `US2`, `US3`)
- Setup, Foundational, and Polish tasks have no story label

## Path Conventions

- Backend modular monolith under `backend/`
- Tests under `backend/tests/`

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Keep secrets out of logs before story work adds new sensitive fields

- [X] T001 [P] Add failing redaction assertions for `recovery_code`, `recovery_codes`, `backup_code`, `backup_codes`, `totp_token`, and `otp_token` in `backend/tests/test_logging.py`
- [X] T002 Extend `SENSITIVE_KEYS` in `backend/common/logging.py` with `"recovery_code"` and `"backup_code"` (`"token"` already substring-matches `totp_token`/`otp_token`) so all keys in `T001` redact to `[REDACTED]` and `backend/tests/test_logging.py` passes

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: No new shared framework is required. Existing Django, Celery, Paymob adapter, and staff admin login stay the base for every story.

**Checkpoint**: `backend/tests/test_logging.py` passes. User story work can start.

---

## Phase 3: User Story 1 - End-to-End Payment Gateway Refund Execution (Priority: P1) MVP

**Goal**: Staff full refund calls Paymob outside the row lock, confirms from that call's success response or from a retry inquiry, keeps one refund record per order, and audits both confirmed and failed attempts.

**Independent Test**: Refund a paid order and see `Refunded` plus `gateway_refund_id` only after the refund call succeeds. A timeout stays `Paid` and `Failed`. A retry inquires first. A `Pending` row older than 2 minutes becomes `Failed` with no second Paymob call.

### Tests for User Story 1

- [X] T003 [P] [US1] Add failing gateway-port tests for `refund_transaction` and `inquire_transaction` in `backend/tests/test_payment_gateway_abstraction.py`
- [X] T004 [P] [US1] Add failing Paymob adapter tests for the refund POST and transaction GET, including unknown inquiry, in `backend/tests/test_paymob_gateway.py`
- [X] T005 [P] [US1] Add failing staff-refund tests for success confirmation, decline or timeout audit, inquiry-before-retry, unknown inquiry with no second POST, the 2-minute `Pending` expiry, and rejection of a second submission while `Pending` or `Confirmed` in `backend/tests/test_staff_orders_refund.py`. In `backend/tests/test_paymob_webhook_idempotency.py`, add a failing test that a refund-shaped Paymob webhook does not create a second refund and does not change an existing `Confirmed` `gateway_refund_id` (spec.md FR-003).

### Implementation for User Story 1

- [X] T006 [US1] Add `RefundTransactionResult`, `TransactionInquiryResult`, `refund_transaction`, and `inquire_transaction` to `PaymentGateway` in `backend/orders/domain/payment_gateway.py` per `contracts/payment-gateway-refund.md`
- [X] T007 [US1] Add `OrderRefundRecord.status`, `OrderRefundRecord.gateway_refund_id`, `OrderRefundRecord.pending_since`, `OrderRefundRecord.failure_reason`, and `OrderRefundRecord.updated_at` in `backend/orders/infrastructure/models.py` per `data-model.md` (`OrderRefundRecord.status`, `OrderRefundRecord.gateway_refund_id`, `OrderRefundRecord.pending_since`, `OrderRefundRecord.failure_reason`, `OrderRefundRecord.updated_at`)
- [X] T008 [US1] Create the Django migration for those `OrderRefundRecord` fields under `backend/orders/migrations/`. Existing rows MUST default `OrderRefundRecord.status` to `Confirmed` per `data-model.md` (`OrderRefundRecord.status`). Leave `OrderRefundRecord.gateway_refund_id` blank on those historical rows. New gateway attempts still start as `Pending`.
- [X] T009 [US1] Implement `PaymobGateway.refund_transaction` and `PaymobGateway.inquire_transaction` in `backend/orders/infrastructure/gateways/paymob.py` per `contracts/payment-gateway-refund.md`
- [X] T010 [US1] Refactor `OrderRefundService.process_full_refund` in `backend/orders/application/refund_service.py` to the lock-free flow in `research.md` §1, reusing the single `OrderRefundRecord` row per `data-model.md` (`OrderRefundRecord.order`), keeping `OrderRefundRecord.reason` at the existing minimum of 5 characters per `data-model.md` (`OrderRefundRecord.reason`), setting `OrderRefundRecord.amount_egp` to the order total per `data-model.md` (`OrderRefundRecord.amount_egp`), and writing confirmed and failed audit entries
- [X] T011 [US1] Add `orders.expire_stale_refund_attempts` in `backend/orders/infrastructure/tasks.py`, re-export it from `backend/orders/tasks.py`, and schedule it every minute in `CELERY_BEAT_SCHEDULE` in `backend/config/settings.py` so it only flips stale `OrderRefundRecord.pending_since` rows per `data-model.md` (`OrderRefundRecord.pending_since`) and does not call Paymob
- [X] T012 [US1] Show `OrderRefundRecord.status` and `OrderRefundRecord.gateway_refund_id` on the refund admin in `backend/orders/infrastructure/admin.py`

**Checkpoint**: User Story 1 tests pass. No student API or SPA refund-detail fields are added.

---

## Phase 4: User Story 2 - Automated Bilingual Refund and Cancellation Emails (Priority: P2)

**Goal**: After a confirmed refund, email the student in English or Arabic with order number, EGP amount, reason, and gateway reference. After staff cancels an unpaid order, email order number and reason. Delivery retries up to 3 times and does not roll back the order change.

**Independent Test**: Confirm a refund and cancel an unpaid order for English and Arabic students. Each gets the matching email. A paid-order cancel is rejected and sends no cancellation email. A failed SMTP attempt retries without undoing the refund or cancellation.

### Tests for User Story 2

- [X] T013 [P] [US2] Add failing Celery tests for locale selection, required refund and cancellation context, and 3-retry backoff in `backend/tests/test_celery_payment_tasks.py`
- [X] T014 [US2] Add failing dispatch tests in `backend/tests/test_staff_orders_refund.py` that the refund email is scheduled only after commit of a confirmed refund, and the cancellation email is scheduled only after staff cancels an unpaid order

### Implementation for User Story 2

- [X] T015 [P] [US2] Add `emails/refund_en.html`, `emails/refund_en.txt`, `emails/refund_ar.html`, `emails/refund_ar.txt`, `emails/cancelled_en.html`, `emails/cancelled_en.txt`, `emails/cancelled_ar.html`, and `emails/cancelled_ar.txt` under `backend/templates/`. Set `dir="rtl"` on `emails/refund_ar.html` and `emails/cancelled_ar.html`.
- [X] T016 [US2] Implement `orders.send_order_refund_email` and `orders.send_order_cancelled_email` in `backend/orders/infrastructure/tasks.py` and re-export them from `backend/orders/tasks.py` per `contracts/payment-gateway-refund.md`. Use the same free-tier deferral as the existing receipt task: if sending would bill the project, wait instead of sending (Constitution Principle IV).
- [X] T017 [US2] Schedule the refund email with `transaction.on_commit` from `process_full_refund`, and the cancellation email from `cancel_order` only for an unpaid cancellation, in `backend/orders/application/refund_service.py`

**Checkpoint**: User Story 2 tests pass without changing the student order screen.

---

## Phase 5: User Story 3 - Staff Two-Factor Backup Recovery Codes (Priority: P3)

**Goal**: Enrollment shows 8 single-use `XXXX-XXXX` codes once and stores only Argon2 hashes. Sign-in accepts a backup code only in a separate field. Use consumes the code and shows how many remain. Emergency reset deletes them.

**Independent Test**: Finish `/totp/setup/`, sign in with one backup code through “Use a backup code”, confirm that code cannot be reused, confirm the authenticator field rejects that format, and confirm `reset_totp_device` invalidates the rest.

### Tests for User Story 3

- [X] T018 [P] [US3] Add failing enrollment, separate-field login, consumption, rate-limit, and reset tests in `backend/tests/test_staff_totp_auth.py` per `contracts/staff-totp-recovery.md`

### Implementation for User Story 3

- [X] T019 [US3] Add `StaffTOTPRecoveryCode` with `StaffTOTPRecoveryCode.user`, `StaffTOTPRecoveryCode.code_hash`, `StaffTOTPRecoveryCode.is_used`, `StaffTOTPRecoveryCode.used_at`, and `StaffTOTPRecoveryCode.created_at` in `backend/authentication/infrastructure/models.py` per `data-model.md` (`StaffTOTPRecoveryCode.user`, `StaffTOTPRecoveryCode.code_hash`, `StaffTOTPRecoveryCode.is_used`, `StaffTOTPRecoveryCode.used_at`, `StaffTOTPRecoveryCode.created_at`) and re-export it from `backend/authentication/models.py`
- [X] T020 [US3] Create the Django migration for `StaffTOTPRecoveryCode` under `backend/authentication/migrations/`
- [X] T021 [US3] Generate and hash exactly 8 codes on successful `verify_and_confirm_device`, add `consume_recovery_code`, and delete that user's codes in `reset_totp_for_user` in `backend/authentication/application/totp_service.py` per `data-model.md` §2
- [X] T022 [US3] Show the 8 codes once via `staff_totp_setup_view` in `backend/authentication/infrastructure/admin_views.py` and `backend/templates/admin/totp_setup.html`, and accept backup codes only from a separate post-password field via `backend/authentication/infrastructure/admin_site.py` and `backend/templates/admin/login.html` per `contracts/staff-totp-recovery.md`
- [X] T023 [US3] Verify `backend/authentication/infrastructure/management/commands/reset_totp_device.py` (re-exported via `backend/authentication/management/commands/reset_totp_device.py`) delegates to `TOTPService.reset_totp_for_user` so recovery-code deletion stays in that service method (T021) and is not implemented a second time in the command

**Checkpoint**: User Story 3 tests pass. There is no self-service regeneration page.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Run the feature's validation guide

- [X] T024 Run `ruff check .` and the pytest commands in `specs/014-paymob-refunds-totp-recovery/quickstart.md` from `backend/`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Starts immediately. T002 depends on T001.
- **Foundational (Phase 2)**: Checkpoint only. Stories start after Phase 1.
- **User Story 1 (Phase 3)**: After Phase 1. T006–T012 depend on T003–T005 being written and failing first. T008 depends on T007. T010 depends on T006, T007, and T009. T011 depends on T007.
- **User Story 2 (Phase 4)**: After Phase 1 for templates and task bodies. T014 and T017 touch `backend/tests/test_staff_orders_refund.py` and `backend/orders/application/refund_service.py`, so they wait until User Story 1 has finished those files. T013 and T015 can start in parallel with User Story 1.
- **User Story 3 (Phase 5)**: After Phase 1. Independent of refunds.
- **Polish (Phase 6)**: After the stories in scope.

### User Story Dependencies

- **User Story 1 (P1)**: No dependency on User Story 2 or 3.
- **User Story 2 (P2)**: Email templates and Celery task tests are independent. Wiring the refund email depends on the confirmed-refund path from User Story 1. Cancellation email uses the existing unpaid-only `cancel_order`.
- **User Story 3 (P3)**: No dependency on User Story 1 or 2.

### Parallel Opportunities

- T003, T004, and T005 touch different test files and can run together.
- T013 and T015 can run alongside User Story 1.
- T018 can run alongside User Story 1 or 2.
- T006 and T007 can run together after the User Story 1 tests exist.

---

## Parallel Example: User Story 1

```bash
# Write failing tests together:
# backend/tests/test_payment_gateway_abstraction.py
# backend/tests/test_paymob_gateway.py
# backend/tests/test_staff_orders_refund.py
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1.
2. Complete Phase 3 through a passing `backend/tests/test_staff_orders_refund.py`.
3. Stop and validate a paid-order refund, a failed attempt, and a lookup retry before building emails or backup codes.

### Incremental Delivery

1. User Story 1 delivers gateway-confirmed refunds.
2. User Story 2 adds student email without a new student screen.
3. User Story 3 adds staff backup codes on the existing admin login.

---

## Notes

- In this task list, `OrderRefundRecord` is the class for the spec’s “Order Refund Record”.
- Do not send an `Idempotency-Key` header on the Paymob refund POST.
- Do not add refund amount, reason, or gateway reference fields to the student API or SPA.
- Staff cancellation email applies only to unpaid orders.
- Backup codes are not accepted in the 6-digit authenticator field.
