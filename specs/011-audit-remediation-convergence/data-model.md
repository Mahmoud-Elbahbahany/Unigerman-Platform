# Phase 1 Data Model: Platform Audit Remediation & Convergence

**Feature**: `011-audit-remediation-convergence`  
**Date**: 2026-12-01  
**Persistence**: PostgreSQL 16+ via Django ORM & Django Migrations exclusively (Constitution Principle I)

---

## 1. New Entity: `InstitutionalLead` (`inquiries` Bounded Context)

Introduced to resolve `CRIT-07` / `FR-023` for `POST /api/v1/leads/`.

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | UUID (PK) | Default `uuid4` | Primary key |
| `kind` | `CharField(max_length=64)` | Default `"institutional-partnership"` | Discriminator for lead category |
| `institution` | `CharField(max_length=255)` | Required, non-blank | Organization / university / school name |
| `role` | `CharField(max_length=150)` | Required, non-blank | Submitter's title or role |
| `audience` | `CharField(max_length=150)` | Required, non-blank | Target student/faculty cohort |
| `intent` | `TextField(max_length=2000)` | Required, non-blank | Partnership objective / message |
| `locale` | `CharField(max_length=5)` | Choices `("en", "ar")`, default `"en"` | Active SPA language |
| `client_ip` | `GenericIPAddressField` | Nullable | Extracted via `common.ip.get_client_ip()` |
| `created_at` | `DateTimeField` | `auto_now_add=True`, indexed | UTC stored, `Africa/Cairo` in admin |

- **Indexes**: Named composite index `idx_inst_lead_created_at` on `(-created_at,)`.
- **Lifecycle**: Created via `SubmitInstitutionalLeadUseCase`; dispatches async staff-notification Celery task inside `transaction.on_commit()`.

---

## 2. Updated Entities & Schema Hardening

### 2.1 `Inquiry` (`inquiries`) — `MED-07`, `MED-06`
- **Index Drift Fix**: Assign explicit `name=` on `Inquiry.Meta.indexes` matching migration `0002` so `manage.py makemigrations --check --dry-run` exits `0`.
- **Validation**: Strict string-type coercion/rejection on JSON payload fields and RFC-compliant Django `EmailValidator` before persistence.

### 2.2 `Order` & `PaymentTransaction` (`orders`) — `CRIT-04`..`CRIT-06`, `HIGH-09`..`HIGH-11`, `FR-013`, `FR-016`
- **State Machine (Clarified, exact `OrderStatus` values in `orders/domain/state_machine.py`)**:
  ```text
  Draft ──► Pending_Payment ──► Paid ──► Refunded
                   │
                   ├──► Cancelled (unpaid student/staff cancel)
                   ├──► Expired   (24h timeout after reconciliation confirms unpaid, or NULL intention past TTL)
                   └──► Failed    (strictly terminal; no direct Failed -> Paid transition)
  ```
  - Retrying payment on an existing `Pending_Payment` order calls `POST /api/v1/orders/<orderNumber>/pay/`; retrying after terminal `Failed` creates a fresh `Pending_Payment` `Order` via `POST /api/v1/checkout/`. Any late `Paid` webhook hitting a terminal `Failed` order logs a high-severity `ApplicationErrorLog` alert for staff reconciliation.
  - Webhook `pending=True` (e.g., Fawry/wallet reference) keeps `Order.status == "Pending_Payment"` and records a pending transaction event without failing the order.
- **Concurrency & Atomicity**:
  - `CheckoutService.process_checkout()`: Short `transaction.atomic()` commits `Order` + `OrderItem` (enforcing `len(items) <= 20`, aggregated per-product `quantity <= 10`, `OrderNumberGenerator.assign_and_save()`, `locale` persisted); external `PaymobGateway.create_intention()` executes **outside** the transaction (marking the order `Failed` on timeout/failure in a short follow-up update before returning `502`/`503`); `payment_intention_id` saved in a lightweight `.update()`.
  - `RefundService` / `OrderCancel`: Wrapped in `transaction.atomic()` with `Order.objects.select_for_update()`.
  - `PaymentTransaction`: Standardized `gateway_provider = "PAYMOB"`; catches `IntegrityError` on `AMOUNT_MISMATCH` idempotency races; monetary fields strictly `NUMERIC(10, 2)` / `Decimal`.
- **Guest Access Token**:
  - Stateless signed token generated and verified via `GuestOrderTokenService` (`django.core.signing.TimestampSigner`, no new DB column on `Order`); accepted **only** via `X-Guest-Order-Token` header on `GET /orders/<orderNumber>/`, `POST /orders/<orderNumber>/pay/`, and `POST /orders/<orderNumber>/cancel/`; tab-scoped in SPA `sessionStorage`.

### 2.3 `User` (`UserDossierAdmin`) & `TOTPDevice` (`authentication`) — `CRIT-01`, `CRIT-02`, `HIGH-09`, `MED-02`
- **Privilege Protection**: `is_staff`, `is_superuser`, `is_totp_enabled`, `groups`, `user_permissions` strictly read-only in Django Admin unless `request.user.is_superuser`.
- **Password Validation**: `django.contrib.auth.password_validation.validate_password()` enforced on register, reset, and change-password use cases (minimum 12 chars, no composition rules rejecting passphrases).
- **Profile Partial Update**: `PATCH /api/v1/profile/` uses sentinel/partial update semantics (`"phone" in validated_data`) so omitted fields are never wiped to `""`.
- **Concurrency**: Registration, token consumption, and email-change confirmation wrapped in `transaction.atomic()` with `select_for_update()` and `IntegrityError` handling; Celery email tasks dispatched via `transaction.on_commit()`.

### 2.4 `DocumentVaultRecord` (`authentication` / `common`) — `HIGH-04`, `HIGH-06`, `HIGH-09`, `HIGH-12`
- **Storage**: PostgreSQL `bytea` capped strictly at 5 MB (`<= 5,242,880` bytes), checked via `file_obj.size` **before** `.read()`.
- **Validation**: Leading offset-0 magic-byte check for JPEG (`\xff\xd8\xff`), PNG (`\x89PNG\r\n\x1a\n`), PDF (`%PDF-`) before rejecting disallowed signatures (`<?xml`, `<svg`, `<html`, `MZ`, `#!`) at offset 0; image decompression bomb check via Pillow `MAX_IMAGE_PIXELS`.
- **Quota**: Atomic `select_for_update()` on user row before counting; `DocumentQuotaExceededError(current_count, self.MAX_QUOTA)` receives accurate integer arguments.
- **Admin Query Optimization**: `DocumentVaultRecordAdmin` and `ProductAdmin` call `.defer("file_data")` / `.defer("image_data")` + `list_select_related(...)`.

### 2.5 `ApplicationErrorLog` & `AuditLog` (`common`, `authentication`) — `HIGH-18`, `LOW-02`, `LOW-04`
- **`ApplicationErrorLog`**: Written via autocommit / isolated DB connection so error rows persist even when a request's business transaction rolls back; includes `request_id` (`X-Request-ID`), JSON-safe context coercion, and truncated external gateway error bodies (no secrets, cookies, CSRF tokens, card data, or file bytes).
- **`AuditLog`**: Uses `contextvars.ContextVar` instead of `threading.local()` and deduplicates signal vs explicit admin audit entries.

### 2.6 Index & Migration Hygiene (`LOW-01`, `LOW-02`)
- Remove redundant `db_index=True` on columns already covered by `unique=True`, `ForeignKey`, or composite `Meta.indexes`.
- Delete dead duplicate `backend/catalog/infrastructure/migrations/` and `backend/inquiries/infrastructure/migrations/` directories and unused `backend/core/` app.
