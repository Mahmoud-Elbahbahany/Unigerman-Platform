# Specify-12: End-to-End Paymob Refunds, Customer Notifications & Staff TOTP Recovery

> **Type**: New Feature Specification Prompt (for `/speckit-specify`)  
> **Depends On**: `audit_report_remediation_converge_1.md`  
> **Perspectives**: `BE` · `FS` · `ARCH` · `SEC`

---

## Problem Statement
Currently:
1. `OrderRefundService.process_full_refund` is **ledger-only** — it marks orders `Refunded` in Postgres without calling Paymob's refund API, creating financial reconciliation risk under Egyptian Consumer Protection Law 181/2018.
2. Customers receive no automated email notification when Staff records a full refund or cancels an order.
3. Staff and Superusers have no single-use TOTP backup recovery codes; losing an authenticator device requires SSH/CLI intervention (`python manage.py reset_totp_device`).

---

## User Stories

### US-12.1 — End-to-End Paymob Refund API Integration
As a **Staff Advisor** refunding a `Paid` order under Law 181/2018, I want `OrderRefundService.process_full_refund` to call Paymob's refund API (via the pluggable `PaymentGateway` interface) and store the `gateway_refund_id` on `OrderRefundRecord` so that the customer's card/wallet is actually refunded and the platform ledger stays in sync with Paymob.

### US-12.2 — Automated Bilingual Refund & Cancellation Emails
As a **Student** whose order is refunded or cancelled by Staff, I want to receive a localized (`en`/`ar`) email via Celery containing my order number, refund amount in EGP, reason, and gateway refund reference ID.

### US-12.3 — Staff TOTP Single-Use Backup Recovery Codes
As a **Staff Advisor** or **Superuser** enrolling in TOTP 2FA at `/totp/setup/`, I want to be issued **8 single-use backup recovery codes** (stored hashed in Postgres) so I can regain access if I lose my phone without requiring SSH/CLI intervention (`reset_totp_device` remains available for emergencies).

---

## Functional Requirements
- **FR-12-01**: Extend `PaymentGateway` with `refund_transaction(transaction_id, amount_cents)` implemented by `PaymobGateway`; execute the gateway call safely without holding long DB row locks, persist `gateway_refund_id` on `OrderRefundRecord`, and record an `AuditLogEntry`.
- **FR-12-02**: Ensure refund execution is **idempotent** — retries on Paymob timeout/5xx must never double-refund or leave an order stuck in `Refunded` without gateway confirmation.
- **FR-12-03**: Add Celery tasks and bilingual HTML email templates (`refund_en.html`, `refund_ar.html`, `cancelled_en.html`, `cancelled_ar.html`) dispatched automatically on staff refund/cancellation.
- **FR-12-04**: Generate 8 single-use, Argon2/PBKDF2-hashed backup recovery codes during `/totp/setup/`, display them once to the staff member, accept them on `StaffOTPAdminSite.login` (consuming the code on use), and enforce the same 5-attempt / 15-minute Redis rate limiter.

## Non-Functional Requirements
- **NFR-12-01 (Financial Integrity)**: 100% of `Refunded` orders MUST have a verified `OrderRefundRecord` with `gateway_refund_id` and `AuditLogEntry`.
- **NFR-12-02 (Security)**: Backup codes MUST never be logged in plaintext (`logging.py` scrubber) and MUST be invalidated immediately upon use or CLI `reset_totp_device`.
