# Implementation Plan: End-to-End Payment Refunds, Customer Notifications & Staff 2FA Recovery

**Branch**: `014-paymob-refunds-totp-recovery` | **Date**: 2026-12-05 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/014-paymob-refunds-totp-recovery/spec.md`

## Summary

Upgrade three backend operational and security capabilities in the UniGerman modular monolith:

1. **End-to-End Paymob Refunds**: Extend `PaymentGateway` with `refund_transaction` and `inquire_transaction`. `OrderRefundService.process_full_refund` keeps one `OrderRefundRecord` per order, calls Paymob outside the row lock, and marks the order `Refunded` only from that call’s success response or from a staff retry that finds the payment already refunded. A `Pending` row with no confirmation for 2 minutes becomes `Failed` with no second gateway call, handled both lazily on staff retry/open and autonomously by a 1-minute Celery Beat task (`orders.expire_stale_refund_attempts`). Confirmed and terminal Failed attempts are audited via `log_admin_mutation`. No new refund fields are added to the student API or SPA.
2. **Automated Bilingual Refund & Cancellation Emails**: Add Celery tasks (`send_order_refund_email`, `send_order_cancelled_email`) and bilingual English/Arabic HTML + plain-text templates, dispatched via `transaction.on_commit(...)`. The refund email follows a confirmed refund. The cancellation email follows staff cancellation of an unpaid order only.
3. **Staff TOTP Backup Recovery Codes**: Add `StaffTOTPRecoveryCode` (Argon2-hashed, 8 single-use `XXXX-XXXX` codes), show them once on `/totp/setup/`, and accept them only in a separate “Use a backup code” field after the password step. Consume the code atomically, show the remaining-count banner, keep the 5-attempt/15-minute limit, invalidate codes on `reset_totp_device`, and scrub recovery-code keys in `backend/common/logging.py`.

## Technical Context

**Language/Version**: Python 3.15.2 / Django 6.1.3 / Django REST Framework  
**Primary Dependencies**: `requests`, `celery`, `django-otp`, `argon2-cffi`, `qrcode`, `redis`  
**Storage**: PostgreSQL 16+ via Django ORM & PgBouncer (`NUMERIC(10, 2)` for EGP); Redis (Celery broker + rate limiter)  
**Testing**: `pytest` + `pytest-django` + `ruff`  
**Target Platform**: Linux Docker Compose backend server (7-service topology)  
**Project Type**: Backend modular monolith (`orders`, `authentication`, `common` modules) — no frontend SPA changes required  
**Performance Goals**: Paymob refund and inquiry HTTP calls bounded by `(3, 10)`s timeout outside DB row locks; a `Pending` refund with no confirmation for 2 minutes becomes `Failed` (via lazy check or 1-minute Beat task); email dispatch enqueued asynchronously via `transaction.on_commit(...)` and Celery worker  
**Constraints**: Exact `NUMERIC(10, 2)` → integer piasters conversion (no floats); one refund record per order; staff retry inquires before any second refund POST; zero plaintext recovery codes in DB or logs; backup codes use a separate login field; 5-attempt / 15-min rate limit; no recovery-code regeneration page in v1; no new student-screen refund fields  
**Scale/Scope**: Backend-only changes across `orders`, `authentication`, `common`, `config`, email/admin templates, and `pytest` suites

## Constitution Check

*GATE: Evaluated pre-Phase 0 and re-verified post-Phase 1 design.*

| Principle | Compliance | Notes |
|---|---|---|
| **I. Single-ORM PostgreSQL & Exact Monetary Integrity** | PASS | Django ORM migrations only (`OrderRefundRecord`, `StaffTOTPRecoveryCode`); `NUMERIC(10, 2)` → `Decimal * 100` integer piasters. |
| **II. Two-Server Architecture** | PASS | Backend-only Django Admin & Celery changes; zero frontend coupling or direct DB exposure. |
| **III. Security-First Auth & Staff Isolation** | PASS | Argon2-hashed single-use recovery codes consumed via atomic conditional update, 5-attempt/15-min rate limiter, staff-only Django Admin, immediate invalidation on use or CLI reset. |
| **IV. Abstracted Payment Gateway & Idempotent Async** | PASS | `refund_transaction` and `inquire_transaction` added to `PaymentGateway` and implemented in `PaymobGateway`. The order becomes `Refunded` from the refund call’s success response, or from a staff retry lookup. Celery sends email after commit with 3 retries and backoff. A stale `Pending` row is marked `Failed` without another gateway call via lazy check and `orders.expire_stale_refund_attempts` Beat task. |
| **V. Reproducible Topology & Observability** | PASS | `SENSITIVE_KEYS` extended in `backend/common/logging.py` with `recovery_code` and `backup_code` so plaintext recovery codes are scrubbed from structured JSON logs and persisted audit/error payloads. |
| **VI. Bilingual RTL-Ready UX** | PASS | Bilingual `en` + RTL `ar` email templates (`refund_en/ar`, `cancelled_en/ar`); respects `order.locale` when set and falls back to `en` when blank or unrecognized. |
| **VII. Modular Monolith & Clean Architecture** | PASS | Domain port in `orders/domain/payment_gateway.py`, adapter in `orders/infrastructure/gateways/paymob.py`, use cases in `orders/application/refund_service.py` and `authentication/application/totp_service.py`. |

*Post-Design Re-Check*: Re-verified after research and contracts. All seven principles pass; the refund design stays on the `PaymentGateway` port, uses `NUMERIC` amounts as integer piasters, confirms from the gateway response or a prior-refund lookup, and does not add a student refund screen.

## Project Structure

### Documentation (this feature)

```text
specs/014-paymob-refunds-totp-recovery/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── payment-gateway-refund.md
│   └── staff-totp-recovery.md
├── checklists/
│   └── requirements.md
└── tasks.md             # Created by /speckit-tasks
```

### Source Code (repository root)

```text
backend/
├── config/
│   └── settings.py                     # [Modify] Register orders.expire_stale_refund_attempts in CELERY_BEAT_SCHEDULE (1-min)
├── orders/
│   ├── domain/
│   │   └── payment_gateway.py          # [Modify] refund_transaction, inquire_transaction, result types
│   ├── application/
│   │   └── refund_service.py           # [Modify] Lock-free refund, inquiry-before-retry, log_admin_mutation audit, unpaid cancel email
│   ├── infrastructure/
│   │   ├── models.py                   # [Modify] OrderRefundRecord: status, gateway_refund_id, pending_since, failure_reason
│   │   ├── admin.py                    # [Modify] Display OrderRefundRecord.status and gateway_refund_id
│   │   ├── gateways/paymob.py          # [Modify] PaymobGateway.refund_transaction and inquire_transaction
│   │   └── tasks.py                    # [Modify] send_order_refund_email, send_order_cancelled_email, expire_stale_refund_attempts
│   ├── tasks.py                        # [Modify] Re-export new Celery tasks
│   └── migrations/                     # [Create] New migration for OrderRefundRecord (existing rows default to Confirmed; new attempts start Pending)
├── authentication/
│   ├── application/
│   │   └── totp_service.py             # [Modify] Generate/verify/consume (atomic update)/reset 8 XXXX-XXXX recovery codes
│   ├── infrastructure/
│   │   ├── models.py                   # [Modify] New StaffTOTPRecoveryCode model
│   │   ├── admin_site.py               # [Modify] StaffOTPAdminSite.login separate backup_code branch + remaining-count banner
│   │   ├── admin_views.py              # [Modify] staff_totp_setup_view one-time recovery code display
│   │   └── management/commands/
│   │       └── reset_totp_device.py    # [Verify] Already delegates to TOTPService.reset_totp_for_user (re-exported via management/commands/reset_totp_device.py)
│   ├── models.py                       # [Modify] Re-export StaffTOTPRecoveryCode
│   └── migrations/                     # [Create] New migration for StaffTOTPRecoveryCode
├── common/
│   └── logging.py                      # [Modify] Add recovery_code and backup_code to SENSITIVE_KEYS ("token" already matches totp_token)
├── templates/
│   ├── emails/
│   │   ├── refund_en.html / .txt       # [Create]
│   │   ├── refund_ar.html / .txt       # [Create]
│   │   ├── cancelled_en.html / .txt    # [Create]
│   │   └── cancelled_ar.html / .txt    # [Create]
│   └── admin/
│       ├── totp_setup.html             # [Modify] One-time display of 8 backup recovery codes
│       └── login.html                  # [Create] Override with post-password "Use a backup code" toggle and backup_code field
└── tests/
    ├── test_payment_gateway_abstraction.py # [Modify]
    ├── test_paymob_gateway.py              # [Modify]
    ├── test_paymob_webhook_idempotency.py  # [Modify] Webhook non-interference for Confirmed refunds (FR-003)
    ├── test_staff_orders_refund.py         # [Modify]
    ├── test_celery_payment_tasks.py        # [Modify] Refund/cancel emails + expire_stale_refund_attempts Beat task
    ├── test_staff_totp_auth.py             # [Modify]
    └── test_logging.py                     # [Modify]
```

**Structure Decision**: Existing backend modular monolith layout under `backend/` (Clean Architecture per module: `domain/`, `application/`, `infrastructure/`). No frontend files are modified because refunds and staff 2FA are Django Admin-only features (Constitution Principles III & IV).

## Complexity Tracking

No Constitution Check violations. No complexity exceptions required.
