# Consolidated Review Report: Paymob Payment Gateway, HMAC Webhooks & Celery Processing

**Target Document**: `specs/008-paymob-celery-worker/plan.md`  
**Execution Preset**: Consolidated Report with all Review Rubrics (Uninterrupted Full Flow)  
**Stages Executed**: 
1. Step 5: Initial Zoom Out Review (`zoom_out_report.md`)
2. Step 6: Comprehension Test (`comprehension_report.md`)
3. Step 7: Critic Review (`critic_report.md`)
4. Step 8: Intermediate Zoom Out Review (`intermediate_zoom_out_report.md`)
5. Step 9: Implementation Readiness Test (`implementation_readiness_report.md`)

**Overall Status**: 🔴 **CHANGES REQUIRED (REVISE BEFORE IMPLEMENTATION)**  
**Finding Totals**: 4 Blockers | 21 Majors | 15 Nits

---

## 1. Executive Summary

`specs/008-paymob-celery-worker/plan.md` establishes a strong architectural foundation for digital payment processing on the UniGerman platform. The proposed Clean Architecture domain abstraction (`PaymentGateway`), HMAC-SHA512 cryptographic verification, row-level locked PostgreSQL fulfillment under ACID transactions, and offloading post-payment notifications to Celery workers via Redis conform directly to the project's core principles.

However, the uninterrupted 5-stage Goldfish review surfaced critical vulnerabilities, unstated assumptions, and implementation readiness gaps that must be resolved before executing code changes:
1. **Critical Security Vulnerability**: The plan relies exclusively on HMAC signature validity and order number lookup without asserting that the webhook's `amount_cents` and `currency` match the database order, leaving the gateway open to price-tampering attacks.
2. **Constitutional Compliance Violation**: The plan fails to persist checkout locale on `Order`, making localized bilingual receipt delivery impossible during server-to-server webhook callbacks.
3. **Missing Implementation Scope & Migration Collisions**: Section 10 omits all frontend implementation tasks and payment retry endpoints, assigns a migration number (`0003`) that is already taken in the repository, and targets invalid Django template and Celery task autodiscovery directories.
4. **Architectural Balance**: The Intermediate Zoom Out review rejected speculative enterprise proposals (such as implementing a custom Transactional Outbox subsystem or multi-column adaptive scheduling tables) in favor of minimal, robust solutions (batch-bounded queries, bulk expiration, and Celery's native `--beat` worker process).

---

## 2. Traceability Matrix

| Consolidated ID | Priority | Category | Raw Finding References | Summary of Core Remediation |
| :--- | :--- | :--- | :--- | :--- |
| **ACT-B01** | 🔴 Blocker | Security | DC-1, ZO-INT-1 | Add mandatory server-side checks for `amount_cents` and `currency == 'EGP'` in `PaymentService.process_webhook()`. Record `AMOUNT_MISMATCH` on failure without marking `Paid`. |
| **ACT-B02** | 🔴 Blocker | Governance | DC-2, ZO-INT-5, Comp-5 | Add `locale` (`VARCHAR(5)`, default `'ar'`) to `Order` in migration `0004`, capture it during checkout, and pass `order.locale` to `send_payment_receipt_email`. |
| **ACT-B03** | 🔴 Blocker | Frontend Scope | IR-1, ST-1 | Add frontend tasks to Section 10 and file tree in Section 9.2 (`types/payment.ts`, `orderService.ts`, `OrderConfirmationView.tsx`) for Paymob checkout redirection and retry handoff. |
| **ACT-B04** | 🔴 Blocker | Migrations | IR-3, CD-1 | Rename migration from `0003_add_payment_transaction.py` to `0004_payment_transaction_and_order_expired.py` to avoid collision with existing `0003_checkout_order_enhancements.py`. |
| **ACT-M01** | 🟡 Major | Topology | ZO-1, DC-3, ZO-INT-4, Comp-6 | Document embedding Celery Beat into the existing worker command (`celery -A config worker --beat ...`) within the strict 6-service Docker Compose constraint. |
| **ACT-M02** | 🟡 Major | Architecture | ZO-2, ZO-INT-6 | Update Section 7.2 sequence diagram so `PaymobWebhookView` delegates all database operations, state transitions, and Celery task dispatch to `PaymentService`. |
| **ACT-M03** | 🟡 Major | Routing | ZO-3, ZO-INT-6 | Isolate webhook endpoint routing strictly to `backend/orders/infrastructure/urls.py` and remove redundant registration in `backend/config/urls.py`. |
| **ACT-M04** | 🟡 Major | Reconciliation | IC-2, DC-4, ZO-INT-3 | Bound `reconcile_pending_orders` query to `[:50]` orders per execution and execute bulk retirement of orders older than 24 hours to `Expired`. |
| **ACT-M05** | 🟡 Major | State Handling | DC-5, IC-3 | Implement explicit webhook branching for `payload.success is False` (record `FAILED`) and callbacks on `Cancelled`/`Expired` orders (record `SUCCESS`, alert staff). |
| **ACT-M06** | 🟡 Major | API Endpoints | IR-2, CD-7, Comp-3 | Add tasks to Section 10 implementing `OrderPaymentRetryView` in `views.py` and register `POST /api/v1/orders/{orderNumber}/pay/` in `urls.py`. |
| **ACT-M07** | 🟡 Major | Configuration | IR-4 | Add Paymob environment settings configuration (`PAYMOB_API_KEY`, etc.) in `backend/config/settings.py` to Phase 1 setup. |
| **ACT-M08** | 🟡 Major | Administration | IR-5 | Add task in Phase 2 registering `PaymentTransaction` in `backend/orders/infrastructure/admin.py` with read-only controls (`has_add_permission=False`, `has_delete_permission=False`). |
| **ACT-M09** | 🟡 Major | Template Path | IR-6, CD-5 | Relocate email templates from `backend/orders/infrastructure/templates/` to `backend/orders/templates/emails/` to match Django's `APP_DIRS` template loader. |
| **ACT-M10** | 🟡 Major | State Machine | CD-3 | Update `backend/orders/domain/state_machine.py` with `OrderStatus.FAILED`, `OrderStatus.EXPIRED`, allowed transitions, and terminal state registrations. |
| **ACT-M11** | 🟡 Major | Task Discovery | CD-4 | Add `backend/orders/tasks.py` to re-export tasks from `infrastructure/tasks.py` so standard Celery `autodiscover_tasks()` finds them. |
| **ACT-M12** | 🟡 Major | Webhook Auth | CD-6 | Specify `authentication_classes = []` and `permission_classes = [AllowAny]` on `PaymobWebhookView` to prevent DRF CSRF/session 403 rejections. |
| **ACT-M13** | 🟡 Major | Testing Scope | IR-7 | Provide explicit test file paths and assertion scenarios in Phase 5. |
| **ACT-M14** | 🟡 Major | Action Tags | CD-2, IR-8 | Prefix all file references in Section 10 with explicit action tags (`[Create]`, `[Modify]`, `[Delete]`). |
| **ACT-M15** | 🟡 Major | Clarity | Comp-1 | Define or link internal project tokens (`CMP-003`, `TM-002`, `TRK-002`, `ASM-002`, Constitution Principles) inline or to `spec.md`. |
| **ACT-M16** | 🟡 Major | Cryptography | Comp-2 | Define the exact 20 Paymob webhook attributes and their strict concatenation order for HMAC verification. |
| **ACT-M17** | 🟡 Major | Editorial Style | SY-1 | Calibrate PCI-DSS claims in Section 3.1 from "100% reduction" to "Maintain PCI-DSS SAQ A eligibility". |
| **ACT-M18** | 🟡 Major | Editorial Style | SY-2, SY-DET-1 | Calibrate webhook SLA claims in Section 1, 3.1, and 10 from "Guarantee/Enforce" to "Target < 50ms". |
| **ACT-M19** | 🟡 Major | Editorial Style | SY-DET-2 | Calibrate Section 11 complexity tracking to remove self-congratulatory gate phrasing and pseudo-legal jargon. |
| **ACT-N01** | 🟢 Nit | Data Schema | ZO-4, ZO-INT-7 | Remove redundant `amount_cents` column from `PaymentTransaction` in favor of canonical `amount_egp` (`NUMERIC(10, 2)`). |
| **ACT-N02** | 🟢 Nit | Privacy / PII | DC-6 | Specify rail-aware masking in `masked_pan`: last 4 digits for cards, masked phone numbers (`010****1234`) for mobile wallets. |
| **ACT-N03** | 🟢 Nit | Webhook Freshness| DC-7 | Provide a 1-to-2-hour grace margin (25–26 hours maximum lookback) on webhook timestamp validation to prevent rejecting legitimate delayed settlements. |
| **ACT-N04** | 🟢 Nit | Documentation | ST-2 | Add `specs/008-paymob-celery-worker/tasks.md` to Section 9.1 documentation artifact catalog. |
| **ACT-N05** | 🟢 Nit | Link Formatting | ST-3 | Use uniform basename link text in Section 9.1. |
| **ACT-N06** | 🟢 Nit | Editorial Tone | SY-3, SY-4, SY-5, SY-6, SY-7, SY-DET-3, SY-DET-4 | Strip marketing buzzwords, synonym redundancies, subjective intensifiers, and ambiguous retry jargon. |

---

## 3. Prioritized Action Items

### 3.1 🔴 Blockers (Must Fix Immediately)

1. **[ACT-B01] Implement Strict Server-Side Monetary Assertions in Webhook Processing**
   - **File**: `backend/orders/application/payment_service.py`
   - **Fix**: In `PaymentService.process_webhook()`, compare the incoming payload against the database order:
     ```python
     if payload.amount_cents != int(order.total_egp * 100) or payload.currency != "EGP":
         PaymentTransaction.objects.create(
             order=order,
             status="AMOUNT_MISMATCH",
             amount_egp=Decimal(payload.amount_cents) / 100,
             raw_payload=payload.dict(),
         )
         logger.error("Price tampering detected on order %s", order.order_number)
         return Response({"error": "Monetary verification failed"}, status=status.HTTP_400_BAD_REQUEST)
     ```
   - Update Section 1, Section 7.2 (sequence diagram), and Section 10 (Phase 3) in `plan.md` to document these assertions.

2. **[ACT-B02] Add and Persist `Order.locale` for Multilingual Receipt Delivery**
   - **Files**: `backend/orders/infrastructure/models.py`, `backend/orders/migrations/0004_*.py`, `backend/orders/application/checkout_service.py`
   - **Fix**: 
     - Add `locale = models.CharField(max_length=5, choices=[("ar", "Arabic"), ("en", "English")], default="ar")` to `Order`.
     - In `CheckoutService.process_checkout()`, capture the locale from the request headers/body and persist it on the order.
     - In `PaymentService.process_webhook()`, dispatch the Celery receipt task as `send_payment_receipt_email.delay(order.id, order.locale)`.
   - Update Section 1, Section 7.1, Section 7.2, and Section 10 (Phase 2 & 4).

3. **[ACT-B03] Expand Implementation Plan to Include Frontend Tasks & File Tree**
   - **Files**: `frontend/src/types/payment.ts`, `frontend/src/services/orderService.ts`, `frontend/src/components/checkout/OrderConfirmationView.tsx`
   - **Fix**:
     - Add `#### Frontend (frontend/src/)` directory tree to Section 9.2.
     - Add frontend implementation steps to Section 10: define TypeScript payment interfaces, update checkout submission to handle external Paymob redirect URLs, and update the order confirmation page with a retry payment button calling `POST /api/v1/orders/{orderNumber}/pay/`.

4. **[ACT-B04] Correct Migration Numbering to `0004`**
   - **Files**: `plan.md` (lines 280, 295)
   - **Fix**: Rename migration references from `0003_add_payment_transaction.py` to `0004_payment_transaction_and_order_expired.py` across Section 9.2 and Section 10 (Phase 2) to prevent collisions with the existing `0003_checkout_order_enhancements.py`.

---

### 3.2 🟡 Major Action Items

5. **[ACT-M01] Define Single-Worker Beat Topology in Docker Compose**
   - **Scope**: Section 7.1, Section 9.2, Section 10 (Phase 4)
   - **Fix**: Document that the single `celery_worker` container runs with `celery -A config worker --beat -l INFO --concurrency=2` in `docker-compose.yml`, satisfying the 6-service limit without extra containers or complex supervisors.

6. **[ACT-M02] Align Webhook Sequence Diagram with Clean Architecture**
   - **Scope**: Section 7.2 (lines 178–217)
   - **Fix**: Update the sequence diagram so that `PaymobWebhookView` calls `PaymobGateway.verify_webhook()` and delegates fulfillment to `PaymentService.process_webhook()`, which executes the database transaction, order update, transaction insertion, and Celery dispatch.

7. **[ACT-M03] Restrict Webhook Routing to Infrastructure Module**
   - **Scope**: Section 9.2 (line 254)
   - **Fix**: Remove `/api/v1/webhooks/paymob/` from `backend/config/urls.py`. Route it solely within `backend/orders/infrastructure/urls.py` as `path("webhooks/paymob/", PaymobWebhookView.as_view(), name="paymob-webhook")`.

8. **[ACT-M04] Bound Reconciliation Query and Add Bulk Expiration**
   - **Scope**: Section 1.4, Section 7.1, Section 10 (Phase 4)
   - **Fix**: In `reconcile_pending_orders`, first run `Order.objects.filter(status='Pending_Payment', created_at__lt=now - timedelta(hours=24)).update(status='Expired')`. Then query pending orders bounded by `[:50]` to prevent unbounded loops and API throttling.

9. **[ACT-M05] Handle Failed and Post-Cancellation Callbacks**
   - **Scope**: Section 7.2, Section 10 (Phase 3)
   - **Fix**: In `PaymentService.process_webhook()`:
     - If `payload.success is False`: create `PaymentTransaction(status='FAILED')`, leave `Order.status = Pending_Payment`, and return HTTP 200.
     - If `payload.success is True` and `order.status in ['Cancelled', 'Expired']`: create `PaymentTransaction(status='SUCCESS')`, trigger an immediate staff alert email for administrative review/refund, and return HTTP 200.

10. **[ACT-M06] Add Payment Retry Endpoint Tasks**
    - **Scope**: Section 10 (Phase 2 & 3)
    - **Fix**: Explicitly specify the task to create `OrderPaymentRetryView` (`POST /api/v1/orders/{orderNumber}/pay/`) in `backend/orders/infrastructure/views.py` and mount it in `backend/orders/infrastructure/urls.py`.

11. **[ACT-M07] Include Paymob Environment Configuration in Phase 1**
    - **Scope**: Section 10 (Phase 1)
    - **Fix**: Add a task to wire `PAYMOB_API_KEY`, `PAYMOB_PUBLIC_KEY`, `PAYMOB_SECRET_KEY`, `PAYMOB_HMAC_SECRET`, and `PAYMOB_INTEGRATION_ID` in `backend/config/settings.py` during Phase 1.

12. **[ACT-M08] Register `PaymentTransaction` in Django Admin**
    - **Scope**: Section 10 (Phase 2)
    - **Fix**: Add a task to register `PaymentTransaction` in `backend/orders/infrastructure/admin.py` with read-only controls (`has_add_permission=False`, `has_delete_permission=False`, `readonly_fields=[...]`).

13. **[ACT-M09] Relocate Email Templates to Standard Django App Directory**
    - **Scope**: Section 9.2, Section 10 (Phase 4)
    - **Fix**: Move template target paths from `backend/orders/infrastructure/templates/emails/` to `backend/orders/templates/emails/` (`receipt_ar.html`, `receipt_en.html`, `receipt_ar.txt`, `receipt_en.txt`, and `staff_notification.html`) to ensure compatibility with Django's `APP_DIRS` template loader.

14. **[ACT-M10] Complete Domain State Machine Specification**
    - **Scope**: Section 10 (Phase 1)
    - **Fix**: Specify adding `FAILED = "Failed"` and `EXPIRED = "Expired"` to `OrderStatus` enum in `backend/orders/domain/state_machine.py`, adding `(PENDING_PAYMENT, EXPIRED)` and `(PENDING_PAYMENT, FAILED)` to `ALLOWED_TRANSITIONS`, and registering both in `TERMINAL_STATES`.

15. **[ACT-M11] Add Celery Task Discovery Re-Export Module**
    - **Scope**: Section 9.2, Section 10 (Phase 4)
    - **Fix**: Add `backend/orders/tasks.py` to import and re-export tasks from `backend/orders/infrastructure/tasks.py` so standard Django-Celery autodiscovery finds them.

16. **[ACT-M12] Explicitly Declare Webhook View Authentication & CSRF Exemptions**
    - **Scope**: Section 10 (Phase 3)
    - **Fix**: Specify `authentication_classes = []` and `permission_classes = [AllowAny]` on `PaymobWebhookView` in `views.py`.

17. **[ACT-M13] Detail Explicit Test Targets and Assertions in Phase 5**
    - **Scope**: Section 10 (Phase 5)
    - **Fix**: Replace generic bullet points with concrete files (`backend/tests/test_paymob_gateway.py`, `backend/tests/test_paymob_webhook_security.py`, `backend/tests/test_paymob_webhook_idempotency.py`, `backend/tests/test_payment_tasks.py`) and explicit assertion scenarios.

18. **[ACT-M14] Add File Operation Action Markers**
    - **Scope**: Section 10 (Lines 285–315)
    - **Fix**: Prefix all task target files with `[Create]` or `[Modify]`.

19. **[ACT-M15] Define Project Identifiers and Governance Standards**
    - **Scope**: Section 1, 2, 3, 6
    - **Fix**: Define or link internal component codes (`CMP-003`, `CMP-007`), threat model codes (`TM-002`), and Constitution Principles inline or to `spec.md`.

20. **[ACT-M16] Explicitly Document Paymob 20 HMAC Concatenation Attributes**
    - **Scope**: Section 7.2, Section 10 (Phase 1)
    - **Fix**: List the exact 20 attributes and their mandatory sorting order required by Paymob's HMAC-SHA512 calculation.

21. **[ACT-M17 to ACT-M19] Calibrate Document Style, Claims, and Complexity Section**
    - **Scope**: Section 1, 3.1, 10, 11
    - **Fix**: Calibrate PCI-DSS claims to "Maintain eligibility", calibrate SLA statements to "Target < 50ms", and rephrase Section 11 into objective engineering statements.

---

### 3.3 🟢 Nits & Editorial Polish

22. **[ACT-N01] Drop Redundant `amount_cents` Column**: Keep only `amount_egp` (`NUMERIC(10, 2)`) in `PaymentTransaction`. Derive piasters when needed.
23. **[ACT-N02] Rail-Aware Identifier Masking**: Mask mobile wallet phone numbers as `010****1234` while keeping last 4 digits for cards.
24. **[ACT-N03] 26-Hour Grace Window on Webhooks**: Allow a 2-hour grace buffer (up to 26 hours) before flagging a webhook callback as an expired replay.
25. **[ACT-N04] Catalog `tasks.md` in Section 9.1**: Add `specs/008-paymob-celery-worker/tasks.md` to documentation artifacts.
26. **[ACT-N05] Uniform Basename Markdown Links**: Standardize all markdown links to the basename convention.
27. **[ACT-N06] Editorial Tone Polish**: Strip fluff words ("seamless", "critical", "severe", "safely", "3x backoff").
