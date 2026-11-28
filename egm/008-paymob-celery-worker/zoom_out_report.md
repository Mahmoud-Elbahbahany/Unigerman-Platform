# Initial Zoom Out Review Report: Paymob & Celery Implementation Plan

**Target Document**: `specs/008-paymob-celery-worker/plan.md`  
**Reviewers**: `egm-zoom-out` (Skeptical Architect), `egm-inventive-catalyst` (TRIZ Inventive Catalyst)  
**Target Scope**: Full File (`plan.md`, lines 1..322)  
**Standard**: `resources/document_standards/zoom-out-standard.md` & TRIZ Software Architecture Patterns

---

## 1. Zoom Out Review Findings (`egm-zoom-out`)

### Finding ZO-1: Celery Beat Scheduler Missing from Docker Topology
- **Severity**: 🟡 Major
- **Affected Scope**: Section 7.1 (lines 138–140), Section 9.2 (lines 252–254), Section 10 (Phase 4, lines 308–309)
- **Rationale**: Constitution Principle V limits the backend deployment strictly to a 6-service Docker Compose topology (`nginx`, `django`, `celery_worker`, `pgbouncer`, `postgres`, `redis`). In `docker-compose.yml`, the worker is started as `celery -A config worker -l INFO --concurrency=2` without the beat scheduler flag (`--beat` / `-B`). While the plan specifies adding `reconcile_pending_orders` to `CELERY_BEAT_SCHEDULE` in `backend/config/settings.py`, it does not address activating the beat scheduler process. Without embedding the scheduler into the worker container within the 6-service limit, periodic reconciliation will never run, making dropped webhook recovery inoperative.

### Finding ZO-2: Sequence Diagram Bypasses Application Service Layer
- **Severity**: 🟡 Major
- **Affected Scope**: Section 7.2 (lines 178–217) vs. Section 7.1 (lines 121–125) & Section 10 (Phase 3, lines 298–303)
- **Rationale**: The Mermaid sequence diagram shows the DRF view (`View`) directly controlling the database transaction (`View->>DB: BEGIN transaction.atomic()`), executing model queries (`SELECT ... FOR UPDATE`, `UPDATE orders_order`, `INSERT INTO orders_payment_transaction`), and enqueuing Celery tasks (`View->>Redis`). This bypasses `PaymentService` defined in Section 7.1 and Phase 3, violating Clean Architecture (Constitution Principle VII). The DRF view should only parse HTTP parameters, format responses, and delegate transactional fulfillment and event dispatch to `PaymentService`.

### Finding ZO-3: Redundant & Conflicting Root URL Registration
- **Severity**: 🟡 Major
- **Affected Scope**: Section 9.2 (line 254) vs. Section 9.2 (line 278)
- **Rationale**: Section 9.2 states that `backend/config/urls.py` will register `/api/v1/webhooks/paymob/`, while also assigning webhook routing to `backend/orders/infrastructure/urls.py`. In `backend/config/urls.py`, the project already mounts all orders endpoints via `path("api/v1/", include("orders.infrastructure.urls"))`. Registering application-specific endpoints in the root URL configuration breaks modular monolith boundaries and creates redundant mappings. The webhook route belongs exclusively inside `backend/orders/infrastructure/urls.py`.

### Finding ZO-4: Redundant Relational Monetary Column
- **Severity**: 🟢 Nit
- **Affected Scope**: Section 1 (line 11), Section 7.2 (line 207)
- **Rationale**: The data design specifies storing both `amount_egp` (`NUMERIC(10, 2)`) and `amount_cents` (`BIGINT`) as separate columns on `PaymentTransaction`, while also storing the full gateway callback in `raw_payload` (`JSONB`). Constitution Principle I designates `NUMERIC(10, 2)` as the single canonical representation of money. Maintaining both columns in the table creates redundant state and potential data drift when piasters are calculable (`int(amount_egp * 100)`) and the integer is already preserved in `raw_payload`.

---

## 2. Inventive Catalyst Review Findings (`egm-inventive-catalyst`)

### Finding IC-1: Dual-Write Post-Payment Enqueueing Dropped on Redis Hiccup
- **Severity**: 🟡 Major
- **Affected Scope**: Section 1.3, Section 7.1 (Component Boundaries), Section 7.2 (Webhook Sequence Diagram), Section 8 (Risk Assessment & Mitigations)
- **False Compromise**: The plan relies on `transaction.on_commit(lambda: send_payment_receipt_email.delay(...))` as the sole dispatch mechanism to meet the `< 50ms` webhook SLA. It claims that transient Redis connection failures during webhook commit are mitigated because `reconcile_pending_orders` will catch them. However, `reconcile_pending_orders` only queries orders where `status == Pending_Payment`. If the database commits `Order.status = Paid` but Redis is unreachable when `on_commit` executes, the order remains `Paid` while customer receipt delivery and staff notifications are permanently lost.
- **Proposed Resolution**:
  - Apply TRIZ Pattern #8 (Intermediary) / Pattern #4 (Beforehand Cushioning): Durable Outbox Flagging.
  - Track delivery on `PaymentTransaction` or `Order` (e.g. `receipt_email_sent_at` and `staff_notified_at`, initially `NULL`).
  - Update timestamps upon successful task execution. A periodic watchdog sweep evaluates paid orders lacking timestamps older than 5 minutes and re-dispatches tasks.
- **Secondary Operational Trade-offs**: Requires tracking columns in PostgreSQL and idempotent email task handling so re-dispatches do not generate duplicate emails.
- **Ideal Final Result (IFR)**: Payment commit atomically records pending communication obligations in PostgreSQL; background delivery occurs over Redis without risk of permanent drop even across Redis restarts.

### Finding IC-2: Linear Polling Across 24-Hour Dormant Pending Orders
- **Severity**: 🟡 Major
- **Affected Scope**: Section 1.4, Section 7.1 (Async Processing), Section 8, Section 10 (Phase 4)
- **False Compromise**: Celery Beat runs `reconcile_pending_orders` every 15 minutes querying all orders in `Pending_Payment` between 30 minutes and 24 hours old, sequentially calling Paymob's Transaction Inquiry API. In educational platforms where cart abandonment is high, this creates an expanding pool of dormant orders. Polling every pending order 96 times per day causes worker thread starvation and risks exceeding Paymob API rate limits.
- **Proposed Resolution**:
  - Apply TRIZ Pattern #6 (Dynamics) via an adaptive backoff ladder (e.g., attempt 1 at +30m, attempt 2 at +2h, attempt 3 at +6h) tracked via `reconciliation_attempts` or `next_reconcile_at`.
  - Apply TRIZ Pattern #5 (Inversion): When the student returns to the confirmation page, trigger an immediate status check if still pending, rather than waiting up to 15 minutes for Celery Beat.
- **Secondary Operational Trade-offs**: Requires scheduling metadata on `Order` and indexed query filtering.
- **Ideal Final Result (IFR)**: Paymob inquiries occur only when the probability of completed payment is high (student return or spaced exponential checks), eliminating redundant traffic for dormant checkouts.

### Finding IC-3: Local Cancellation Leaking Payment Intentions
- **Severity**: 🟢 Nit
- **Affected Scope**: Section 2 (Problem Statement), Section 10 (Phase 1 & Phase 2), and State Transition Rules
- **False Compromise**: The plan allows local cancellation without notifying Paymob, assuming the intention expires harmlessly after 24 hours. If a user cancels locally while the Paymob checkout tab remains open, they can still pay. When Paymob sends a valid webhook for a locally `Cancelled` order, the state machine (`Pending_Payment -> Paid`) rejects the transition, stranding customer funds.
- **Proposed Resolution**:
  - Apply TRIZ Pattern #7 (Blessing in Disguise): In `PaymentService.process_webhook()`, handle callbacks where `order.status == Cancelled` and `success == True`. Record the transaction with status `FLAGGED_PAID_AFTER_CANCEL` and trigger an automated staff alert for manual intake or refund.
- **Secondary Operational Trade-offs**: Requires a dedicated conditional branch in the webhook transaction handler and a staff alert template.
- **Ideal Final Result (IFR)**: Late payments on locally cancelled orders are recorded with full financial auditability and surfaced to admissions staff for resolution.
