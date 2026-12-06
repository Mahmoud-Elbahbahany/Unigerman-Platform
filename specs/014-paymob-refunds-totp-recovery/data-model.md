# Phase 1 Data Model: End-to-End Paymob Refunds, Customer Notifications & Staff TOTP Recovery

**Feature**: `014-paymob-refunds-totp-recovery` | **Date**: 2026-12-05

## 1. Modified Entity: `OrderRefundRecord` (`orders`)

Extends the existing `OrderRefundRecord` model in `backend/orders/infrastructure/models.py` to support gateway-confirmed, idempotent refund execution.

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUIDField` | Primary key | Existing |
| `order` | `OneToOneField(Order)` | Unique per order | Existing |
| `amount_egp` | `DecimalField(max_digits=10, decimal_places=2)` | `NUMERIC(10, 2)`, equals `order.total_egp` | Existing (Principle I) |
| `reason` | `TextField` | Mandatory, min 5 chars | Existing |
| `refunded_by` | `ForeignKey(User)` | Staff/Superuser | Existing |
| `settlement_type` | `CharField` | Existing | Existing |
| `status` | `CharField(max_length=16)` | Choices: `Pending`, `Confirmed`, `Failed`; default `Confirmed` for legacy rows, `Pending` for new gateway attempts | **New** |
| `gateway_refund_id` | `CharField(max_length=128)` | Blank=True, default `""`, indexed; required non-empty when `Confirmed` | **New** (FR-001, FR-003) |
| `pending_since` | `DateTimeField` | Null=True; set when status becomes `Pending` | **New**. A `Pending` row older than 2 minutes becomes `Failed` with no gateway call |
| `failure_reason` | `TextField` | Blank=True, default `""`; no secrets | **New** |
| `updated_at` | `DateTimeField(auto_now=True)` | Auto-updated | **New** |
| `created_at` | `DateTimeField` | Existing | Existing |

### State Transitions (`OrderRefundRecord.status` & `Order.status`)
- No row → one `Pending` row. `Order.status` stays `Paid`.
- `Pending` → `Confirmed` when the refund POST returns success, or when a staff retry’s inquiry shows the payment is already refunded. Store `gateway_refund_id`, set `Order.status` to `Refunded`, audit, and schedule the refund email on commit.
- `Pending` → `Failed` on decline, timeout, HTTP 5xx, unknown inquiry, or when `pending_since` is older than 2 minutes. `Order.status` stays `Paid`. Write a failed-refund audit entry.
- `Failed` → `Pending` on the same row when staff retries; Phase A updates `refunded_by` and `reason` to the retrying staff user and submitted reason. The next step inquires before any refund POST.
- `Confirmed` is terminal. Another refund attempt is rejected.
- Staff cancellation stays limited to unpaid orders (`Pending_Payment` → `Cancelled`) and is the only cancellation that schedules the cancellation email.

### Audit
- Confirmed refund and terminal Failed refund each append one admin audit entry via `authentication.infrastructure.audit.log_admin_mutation`: staff user (`record.refunded_by` for background Beat expiry), timestamp, order, reason (`record.reason`), and outcome (`confirmed` or `failed`). Gateway secrets and raw card data are excluded.

## 2. New Entity: `StaffTOTPRecoveryCode` (`authentication`)

Added to `backend/authentication/infrastructure/models.py` (and re-exported in `backend/authentication/models.py`).

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUIDField` | Primary key, default `uuid.uuid4` | Standard UUID PK |
| `user` | `ForeignKey(User, on_delete=CASCADE)` | Indexed (`related_name="totp_recovery_codes"`) | Staff/Superuser account |
| `code_hash` | `CharField(max_length=255)` | Irreversible Argon2 hash via Django `make_password` | Never stored or logged in plaintext (FR-009, FR-013) |
| `is_used` | `BooleanField` | Default `False`, indexed with `user` | Single-use flag (FR-010) |
| `used_at` | `DateTimeField` | Null=True, Blank=True | Set atomically on consumption |
| `created_at` | `DateTimeField` | `auto_now_add=True` | Creation timestamp |

### Validation & Lifecycle Rules
- Exactly **8** `StaffTOTPRecoveryCode` rows are created atomically when `TOTPService.verify_and_confirm_device` succeeds.
- Plaintext format: `XXXX-XXXX` (8 uppercase alphanumeric chars from `23456789ABCDEFGHJKLMNPQRSTUVWXYZ`), returned once in memory to the setup view and never persisted.
- On sign-in consumption: after matching in memory, consume atomically via `StaffTOTPRecoveryCode.objects.filter(pk=matched.pk, is_used=False).update(is_used=True, used_at=timezone.now())` and require `updated == 1`.
- On `reset_totp_device`: all `StaffTOTPRecoveryCode` rows for `user` are deleted in the same operation as `TOTPDevice` deletion.
