# Intermediate Zoom Out Architectural Review: Paymob & Celery Implementation Plan

**Target Document**: `specs/008-paymob-celery-worker/plan.md` (lines 1..322)  
**Standard**: `resources/document_standards/zoom-out-standard.md`  
**Reviewer**: `egm-zoom-out` (Skeptical Architect - Intermediate Synthesis)

---

## 1. Executive Architectural Assessment

The core architecture in `plan.md`—a pluggable `PaymentGateway` abstraction, HMAC-verified webhook ingestion inside a PostgreSQL ACID transaction with row-level locking, and Celery asynchronous task offloading via Redis—is sound, adheres well to Constitution Principles I, II, and VII, and addresses the primary business need.

However, a critical synthesis of the issues raised in the **Initial Zoom Out**, **Comprehension**, and **Critic** reviews reveals two opposing architectural risks:
1. **Critical Under-Specification (Security & Governance Gaps)**: The plan omitted vital validation assertions (amount/currency verification) and customer language persistence (`Order.locale`).
2. **Creeping Over-Engineering (Enterprise Pattern Bloat / YAGNI)**: Several remediation proposals from prior passes (such as building a full Transactional Outbox subsystem with periodic watchdog sweeps, or adding multi-column adaptive backoff scheduling ladders to PostgreSQL) represent classic enterprise architecture astronautics that violate YAGNI and the project's simplicity mandate.

This Intermediate Zoom Out review establishes minimal, elegant architectural solutions that satisfy requirements and security gates without introducing speculative abstractions or operational complexity.

---

## 2. Review Findings & Simplicity Rationale

### Finding ZO-INT-1: Missing Monetary & Currency Verification at Webhook Ingestion Boundary
- **Severity**: 🔴 Blocker
- **Affected Scope**: Section 1 (Line 12), Section 7.2 (Lines 199–211), Section 8 (Lines 223–226), Section 10 (Phase 3, Lines 300–303)
- **Simplicity Rationale**: 
  - *The Gap*: As identified in Critic DC-1, the plan relies solely on HMAC cryptographic validity and order reference lookup before transitioning `Order.status = Paid`. It fails to verify that `payload.amount_cents == int(order.total_egp * 100)` and `payload.currency == 'EGP'`, exposing the platform to severe price tampering (e.g. paying 1.00 EGP for a 45,000.00 EGP course).
  - *Minimal Architecture*: Avoid over-engineering this with fraud-detection microservices or rule engines. Use a direct, synchronous two-condition assertion inside `PaymentService.process_webhook()`:
    1. If `amount_cents != int(order.total_egp * 100)` or `currency != 'EGP'`, record `PaymentTransaction(status='AMOUNT_MISMATCH')`, leave `Order.status = Pending_Payment`, alert staff, and return HTTP 400.
    2. Zero external dependencies or rule engines required.

### Finding ZO-INT-2: YAGNI Violation & Complexity Bloat in Dual-Write Outbox Proposals
- **Severity**: 🟡 Major
- **Affected Scope**: Section 1.3, Section 7.1 (Async Processing), Section 8 (Lines 230–231), and IC-1 Proposed Mitigations
- **Simplicity Rationale**:
  - *The Proposed Over-Engineering*: Prior review (IC-1) proposed implementing a Transactional Outbox pattern with new timestamp tracking columns (`receipt_email_sent_at`, `staff_notified_at`) in PostgreSQL and a periodic Celery watchdog sweep to guard against Redis connection drops during `transaction.on_commit()`.
  - *Contrarian / YAGNI Reality*: UniGerman is an educational booking platform running on a dedicated two-server architecture where Redis and PostgreSQL are co-located in the same Docker network on the same physical host. Network partitions between co-located containers are negligible. Celery's built-in task retries (`retry_backoff=True`, `max_retries=3`) already make SMTP delivery robust.
  - *Minimal Architecture*: **Reject the Transactional Outbox subsystem.** Keep `transaction.on_commit(lambda: send_payment_receipt_email.delay(order.id, order.locale))` as the dispatch pattern. If Redis is unreachable, Celery client logs an error in the structured application log. Staff already monitor all `Paid` orders inside Django Admin; adding dual timestamp columns, outbox state management, and sweep jobs for transactional emails is premature optimization and YAGNI.

### Finding ZO-INT-3: Over-Engineered Adaptive Backoff vs. Bounded Batch Polling for Reconciliation
- **Severity**: 🟡 Major
- **Affected Scope**: Section 1.4, Section 7.1 (Lines 169–172), Section 8 (Line 227), Section 10 (Phase 4, Line 307), and IC-2 / DC-4
- **Simplicity Rationale**:
  - *The Problem*: `reconcile_pending_orders` runs every 15 minutes querying all orders in `Pending_Payment` between 30m and 24h old. If abandoned orders accumulate, polling every order linearly risks worker starvation and Paymob API rate limits.
  - *The Proposed Over-Engineering*: IC-2 and DC-4 proposed adding dynamic scheduling metadata columns to `Order` (`reconciliation_attempts`, `next_reconcile_at`), implementing an exponential backoff ladder state machine, and adding active confirmation-page polling.
  - *Minimal Architecture*: Do not pollute the core `Order` relational model with Celery polling metadata. The root problem (unbounded execution) can be solved with two trivial, stateless architectural adjustments:
    1. **Strict Batch Limiting**: Bound the query to a fixed batch size: `Order.objects.filter(status=Status.PENDING_PAYMENT, created_at__range=(now - timedelta(hours=24), now - timedelta(minutes=30)))[:50]`.
    2. **Bulk Retirement**: Orders older than 24 hours are transitioned to `Expired` via a single bulk `update(status=Status.EXPIRED)` at the start of the task, naturally pruning dormant orders from subsequent queries without per-order Paymob API roundtrips.

### Finding ZO-INT-4: Celery Beat Process Model: Native Embedded Flag vs. Container Supervisor
- **Severity**: 🟡 Major
- **Affected Scope**: Section 5 (Line 74), Section 6 (Line 90), Section 7.1 (Lines 138–140), Section 9.2 (Line 252), Section 10 (Line 308), ZO-1, DC-3
- **Simplicity Rationale**:
  - *The Constraint*: Constitution Principle V strictly mandates a 6-service Docker Compose topology on the backend host (`nginx`, `django`, `celery_worker`, `pgbouncer`, `postgres`, `redis`). Adding a 7th container for Celery Beat is prohibited.
  - *The Proposed Over-Engineering*: Critic DC-3 suggested configuring `supervisord` or an entrypoint wrapper inside the `unigerman_celery` container to supervise separate worker and beat processes.
  - *Minimal Architecture*: The platform deploys a single Celery worker container instance. In Celery, running `celery -A config worker --beat -l INFO --concurrency=2` runs the Beat scheduler as a single thread within the main container process while maintaining `--concurrency=2` for the execution pool. This satisfies the 6-service limit out-of-the-box, requires zero third-party process managers (`supervisord`), and avoids custom init scripts. The plan should simply document updating the `celery_worker` command in `docker-compose.yml` to include `--beat`.

### Finding ZO-INT-5: Order Locale Persistence Must Follow Minimal Schema Design
- **Severity**: 🟡 Major
- **Affected Scope**: Section 1 (Line 13), Section 3.1 (Line 38), Section 7.1 (Line 136), Section 10 (Phase 2, Line 294 & Phase 4, Line 305), DC-2, Comp-5
- **Simplicity Rationale**:
  - *The Requirement*: Constitution Principles IV and VI mandate sending itemized receipt emails in the customer's selected checkout language (`ar` or `en`). However, Paymob's server-to-server webhook does not include user session cookies or headers.
  - *Minimal Architecture*: Avoid introducing complex language resolver middleware, user profile lookups, or i18n session stores. Simply add a single column to `Order` in migration `0003_add_payment_transaction.py`:
    `locale = models.CharField(max_length=5, default="ar", choices=[("ar", "Arabic"), ("en", "English")])`.
    Capture `locale` from the checkout submission payload (`POST /api/v1/checkout/`). When the webhook commits, pass `order.locale` directly to `send_payment_receipt_email.delay(order.id, order.locale)`. Clean, zero-cost, fully decoupled.

### Finding ZO-INT-6: Sequence Diagram & URL Routing Clean Architecture Corrections
- **Severity**: 🟡 Major
- **Affected Scope**: Section 7.2 (Lines 178–217), Section 8 (Line 228), Section 9.2 (Lines 254, 278), ZO-2, ZO-3, Comp-3
- **Simplicity Rationale**:
  - *Clean Architecture Boundary*: Section 7.2 shows `PaymobWebhookView` executing direct DB atomic transactions, queries, updates, and Redis enqueuing, bypassing `PaymentService`. In compliance with Clean Architecture (Principle VII), the View must remain an HTTP adapter: parse request, call `PaymobGateway.verify_webhook()`, and delegate fulfillment to `PaymentService.process_webhook()`.
  - *URL Routing Separation*: Section 9.2 ambiguously registers `/api/v1/webhooks/paymob/` in `backend/config/urls.py` while also modifying `backend/orders/infrastructure/urls.py`. In a modular monolith, all order and webhook routes belong strictly inside `backend/orders/infrastructure/urls.py`, mounted under `/api/v1/` by the root router.
  - *Retry Route Ambiguity*: Clarify that `/orders/{orderNumber}/pay/` is a client-side route within the React SPA frontend, not an SSR Django endpoint. When the Intention API fails, the backend API simply returns a structured JSON error payload, allowing the SPA to navigate to the retry view.

### Finding ZO-INT-7: Redundant Monetary Representation on `PaymentTransaction`
- **Severity**: 🟢 Nit
- **Affected Scope**: Section 1 (Line 11), Section 7.2 (Line 207), Section 10 (Phase 2, Line 293), ZO-4
- **Simplicity Rationale**:
  - The plan specifies storing both `amount_egp` (`NUMERIC(10, 2)`) and `amount_cents` (`BIGINT`) as columns on `PaymentTransaction`.
  - Constitution Principle I designates `NUMERIC(10, 2)` as the single source of truth for money. Storing both creates redundant state and potential data drift. `amount_cents` is easily derived as `int(amount_egp * 100)` and the original integer is already preserved in `raw_payload`. Drop `amount_cents` from the model columns.

---

## 3. Summary of Refinement Decisions

| Issue ID | Area | Actionable Decision |
| :--- | :--- | :--- |
| **ZO-INT-1** | Security / Fulfillment | Add amount (`== int(total * 100)`) and currency (`== 'EGP'`) verification to `PaymentService.process_webhook()`. Record `AMOUNT_MISMATCH` on failure without marking `Paid`. |
| **ZO-INT-2** | Async Reliability | Reject Transactional Outbox bloat. Retain `transaction.on_commit()` Celery task dispatch with built-in task retries (`retry_backoff=True`). |
| **ZO-INT-3** | Reconciliation | Reject adaptive backoff ladder columns. Implement query batch limit (`[:50]`) and bulk retirement of >24h orders to `Expired`. |
| **ZO-INT-4** | Topology | Specify embedding Celery Beat into the existing `celery_worker` container (`celery -A config worker --beat ...`) within the 6-service constraint. |
| **ZO-INT-5** | Internationalization | Add `locale` (`VARCHAR(5)`, default `'ar'`) to `Order` in `0003_add_payment_transaction.py` and pass `order.locale` to email task. |
| **ZO-INT-6** | Architecture / Routing | Route DB operations through `PaymentService` in sequence diagram; isolate webhook route to `orders/infrastructure/urls.py`; clarify SPA retry route. |
| **ZO-INT-7** | Data Schema | Remove redundant `amount_cents` column from `PaymentTransaction` in favor of `NUMERIC(10, 2)` `amount_egp`. |
