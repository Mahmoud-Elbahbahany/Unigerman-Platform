# Goldfish Annotated Review Report

**Status**: resolved  
**Target**: `specs/008-paymob-celery-worker/plan.md` (`full file`, lines 1..322)  
**Resolution Mode**: Auto Accept  

---

## Prioritized Findings & AI Suggestions

### [Issue ACT-B01] [`egm-design` / `egm-zoom-out`] - Severity: Blocker
* **Affected Scope**: Section 1 (Line 12), Section 7.2 (Lines 199–211), Section 8 (Lines 223–226), Section 10 (Lines 300–303)
* **Discrepancy Description**: Missing Transaction Amount & Currency Verification. The plan relied on HMAC validity and order reference lookup to mark orders `Paid` without comparing payload amount and currency against database values.
* **Rationale**: Attackers could forge low-value checkout intentions (e.g., 1.00 EGP) against high-value platform orders (45,500.00 EGP), yielding authentic Paymob HMAC callbacks that would fulfill the order improperly.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Essential financial security control to prevent price tampering.
* ***Proposed Edit:***
  * Location: Section 1, Section 7.2, Section 8, Section 10 (Phase 3)
  * Change: Add explicit server-side checks in `PaymentService.process_webhook()`: verify `payload.amount_cents == int(order.total_egp * 100)` and `payload.currency == 'EGP'`. On mismatch, record `PaymentTransaction(status='AMOUNT_MISMATCH')`, do not mark `Paid`, alert staff, and return HTTP 400.

---

### [Issue ACT-B02] [`egm-design` / `egm-zoom-out` / `egm-comprehension`] - Severity: Blocker
* **Affected Scope**: Section 1 (Line 13), Section 3.1 (Line 38), Section 7.1 (Line 136), Section 7.2 (Line 209), Section 10 (Phase 2 & 4)
* **Discrepancy Description**: Missing customer checkout language persistence (`Order.locale`). Constitution Principles IV and VI mandate sending itemized receipt emails in the language chosen at checkout.
* **Rationale**: Paymob server-to-server callbacks do not return frontend session cookies. Without persisting `locale` on `Order`, receipt emails would default to English.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Mandatory constitutional requirement for bilingual student communication.
* ***Proposed Edit:***
  * Location: Section 1, Section 7.1, Section 7.2, Section 9.2, Section 10 (Phase 2 & 4)
  * Change: Add `locale = models.CharField(max_length=5, choices=[("ar", "Arabic"), ("en", "English")], default="ar")` to `Order` in migration `0004`. Capture locale during checkout submission, and pass `order.locale` to `send_payment_receipt_email.delay(order.id, order.locale)`.

---

### [Issue ACT-B03] [`egm-implementation-readiness` / `egm-structural`] - Severity: Blocker
* **Affected Scope**: Section 9.2 (Lines 246–281), Section 10 (Lines 285–315)
* **Discrepancy Description**: Omission of frontend source tree in Section 9.2 and frontend tasks in Section 10 for checkout redirection and confirmation retry handoff.
* **Rationale**: Leaves the implementation scope incomplete and unexecutable by frontend engineers.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Aligns plan with `spec.md` (FR-008.1) and `tasks.md` (T002, T012).
* ***Proposed Edit:***
  * Location: Section 9.2, Section 10
  * Change: Add `#### Frontend (`frontend/src/`)` directory tree to Section 9.2; add tasks in Section 10 for `frontend/src/types/payment.ts`, `frontend/src/services/orderService.ts`, and `frontend/src/components/checkout/OrderConfirmationView.tsx`.

---

### [Issue ACT-B04] [`egm-implementation-readiness` / `egm-codebase-details`] - Severity: Blocker
* **Affected Scope**: Section 9.2 (Line 280), Section 10 (Phase 2, Line 295)
* **Discrepancy Description**: Migration Numbering Collision. The plan specified `0003_add_payment_transaction.py`, which collides with existing repository migration `0003_checkout_order_enhancements.py`.
* **Rationale**: Prevents Django migration execution and ambiguous prefix collisions.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Migration sequence integrity.
* ***Proposed Edit:***
  * Location: Lines 280, 295
  * Change: Rename migration to `0004_payment_transaction_and_order_expired.py`.

---

### [Issue ACT-M01] [`egm-zoom-out` / `egm-design`] - Severity: Major
* **Affected Scope**: Section 5 (Line 74), Section 6 (Line 90), Section 7.1 (Lines 138–140), Section 9.2 (Line 252), Section 10 (Phase 4, Line 308)
* **Discrepancy Description**: Celery Beat process execution undefined within the 6-service Docker Compose constraint.
* **Rationale**: Need a concrete, non-bloated execution model that honors Constitution Principle V.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Minimal embedded topology via `celery worker --beat`.
* ***Proposed Edit:***
  * Location: Section 5, 6, 7.1, 9.2, 10
  * Change: Document embedding Celery Beat into the single `celery_worker` container using `celery -A config worker --beat -l INFO --concurrency=2`.

---

### [Issue ACT-M02] [`egm-zoom-out` / `egm-design`] - Severity: Major
* **Affected Scope**: Section 7.2 (Lines 178–217)
* **Discrepancy Description**: Webhook sequence diagram showed `PaymobWebhookView` executing direct DB queries and task enqueueing, bypassing `PaymentService`.
* **Rationale**: Clean Architecture violation (Constitution Principle VII).
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Enforce thin HTTP controllers delegating to application services.
* ***Proposed Edit:***
  * Location: Section 7.2
  * Change: Update sequence diagram to show `PaymobWebhookView` delegating to `PaymentService.process_webhook()` for atomic persistence and dispatch.

---

### [Issue ACT-M03] [`egm-zoom-out`] - Severity: Major
* **Affected Scope**: Section 9.2 (Lines 254, 278)
* **Discrepancy Description**: Redundant & Conflicting Root URL Registration.
* **Rationale**: Modular monolith routing cleanliness.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** All order/webhook routes belong in `orders/infrastructure/urls.py`.
* ***Proposed Edit:***
  * Location: Section 9.2
  * Change: Remove webhook route from `backend/config/urls.py`; route solely inside `backend/orders/infrastructure/urls.py`.

---

### [Issue ACT-M04] [`egm-zoom-out` / `egm-design` / `egm-inventive-catalyst`] - Severity: Major
* **Affected Scope**: Section 1.4, Section 7.1 (Lines 169–172), Section 8 (Line 227), Section 10 (Phase 4, Line 307)
* **Discrepancy Description**: Linear reconciliation polling creates worker starvation and API rate limit risks.
* **Rationale**: Protect worker pool without adding over-engineered multi-column scheduling tables.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Bounded batching (`[:50]`) and bulk retirement.
* ***Proposed Edit:</a>
  * Location: Section 1.4, Section 7.1, Section 8, Section 10 (Phase 4)
  * Change: Add query slice limit `[:50]` and bulk `update(status='Expired')` for >24h orders.

---

### [Issue ACT-M05] [`egm-design`] - Severity: Major
* **Affected Scope**: Section 7.2 (Lines 200–211), Section 10 (Phase 3, Line 301)
* **Discrepancy Description**: Unhandled callbacks for failed payments (`payload.success == False`) and late callbacks on `Cancelled`/`Expired` orders.
* **Rationale**: Prevent unhandled exceptions and maintain financial auditability.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Explicit state machine branching in `PaymentService.process_webhook()`.
* ***Proposed Edit:***
  * Location: Section 7.2, Section 10 (Phase 3)
  * Change: Document handling `payload.success is False` (record `FAILED`) and callbacks on cancelled/expired orders (record `SUCCESS`, alert staff, return HTTP 200).

---

### [Issue ACT-M06] [`egm-implementation-readiness` / `egm-codebase-details`] - Severity: Major
* **Affected Scope**: Section 10 (Phase 2 & 3)
* **Discrepancy Description**: Missing task for Payment Retry view (`POST /api/v1/orders/{orderNumber}/pay/`).
* **Rationale**: Fulfills API contract `contracts/payment-api.yaml`.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Completes checkout recovery functionality.
* ***Proposed Edit:***
  * Location: Section 10 (Phase 2)
  * Change: Add explicit task to implement `OrderPaymentRetryView` in `views.py` and mount in `urls.py`.

---

### [Issue ACT-M07] [`egm-implementation-readiness`] - Severity: Major
* **Affected Scope**: Section 10 (Phase 1)
* **Discrepancy Description**: Missing Paymob environment variables setup in Phase 1.
* **Rationale**: Cannot test Paymob adapter without configuration.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Prerequisite configuration.
* ***Proposed Edit:***
  * Location: Section 10 (Phase 1)
  * Change: Add step configuring `PAYMOB_API_KEY`, `PAYMOB_PUBLIC_KEY`, `PAYMOB_SECRET_KEY`, `PAYMOB_HMAC_SECRET`, `PAYMOB_INTEGRATION_ID` in `settings.py`.

---

### [Issue ACT-M08] [`egm-implementation-readiness`] - Severity: Major
* **Affected Scope**: Section 10 (Phase 2)
* **Discrepancy Description**: Missing Django Admin registration for `PaymentTransaction`.
* **Rationale**: Enforces Constitution Principle IV read-only audit controls for staff.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Required admin audit interface.
* ***Proposed Edit:***
  * Location: Section 10 (Phase 2)
  * Change: Add task to register `PaymentTransaction` in `backend/orders/infrastructure/admin.py` with read-only controls.

---

### [Issue ACT-M09] [`egm-codebase-details` / `egm-implementation-readiness`] - Severity: Major
* **Affected Scope**: Section 9.2 (Lines 274–276), Section 10 (Phase 4, Line 305)
* **Discrepancy Description**: Email template path mismatch (`infrastructure/templates/` vs Django `APP_DIRS` search in `orders/templates/`).
* **Rationale**: Django template loader cannot find templates in `infrastructure/templates/`.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Match Django template loading conventions.
* ***Proposed Edit:***
  * Location: Section 9.2, Section 10 (Phase 4)
  * Change: Move templates to `backend/orders/templates/emails/` (`receipt_ar.html`, `receipt_en.html`, `receipt_ar.txt`, `receipt_en.txt`, `staff_notification.html`).

---

### [Issue ACT-M10] [`egm-codebase-details`] - Severity: Major
* **Affected Scope**: Section 10 (Phase 1, Line 290)
* **Discrepancy Description**: Incomplete domain state machine updates.
* **Rationale**: `state_machine.py` lacks `FAILED` and `EXPIRED` in `OrderStatus`, allowed transitions, and terminal states.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Enforces domain transition integrity.
* ***Proposed Edit:***
  * Location: Section 10 (Phase 1)
  * Change: Explicitly specify adding `OrderStatus.FAILED`, `OrderStatus.EXPIRED`, transitions `(PENDING_PAYMENT, EXPIRED)` and `(PENDING_PAYMENT, FAILED)`, and updating `TERMINAL_STATES`.

---

### [Issue ACT-M11] [`egm-codebase-details`] - Severity: Major
* **Affected Scope**: Section 9.2, Section 10 (Phase 4)
* **Discrepancy Description**: Celery task discovery path mismatch.
* **Rationale**: `app.autodiscover_tasks()` looks for `orders.tasks`, not `orders.infrastructure.tasks`.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Ensures Celery worker loads tasks automatically.
* ***Proposed Edit:***
  * Location: Section 9.2, Section 10 (Phase 4)
  * Change: Add `backend/orders/tasks.py` to re-export tasks from `backend/orders/infrastructure/tasks.py`.

---

### [Issue ACT-M12] [`egm-codebase-details`] - Severity: Major
* **Affected Scope**: Section 10 (Phase 3, Line 299)
* **Discrepancy Description**: Missing CSRF and permission exemptions on `PaymobWebhookView`.
* **Rationale**: External webhooks lack Django CSRF tokens and user credentials.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Prevent 403 Forbidden rejections.
* ***Proposed Edit:***
  * Location: Section 10 (Phase 3)
  * Change: Specify `authentication_classes = []` and `permission_classes = [AllowAny]`.

---

### [Issue ACT-M13] [`egm-implementation-readiness`] - Severity: Major
* **Affected Scope**: Section 10 (Phase 5, Lines 310–315)
* **Discrepancy Description**: Vague test specifications.
* **Rationale**: Need explicit test files and assertion scenarios.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Ensures deterministic test coverage.
* ***Proposed Edit:***
  * Location: Section 10 (Phase 5)
  * Change: Provide explicit paths (`backend/tests/test_paymob_gateway.py`, `backend/tests/test_paymob_webhook_security.py`, `backend/tests/test_paymob_webhook_idempotency.py`, `backend/tests/test_payment_tasks.py`) and assertion scenarios.

---

### [Issue ACT-M14] [`egm-codebase-details` / `egm-implementation-readiness`] - Severity: Major
* **Affected Scope**: Section 10 (Lines 285–315)
* **Discrepancy Description**: Missing file boundary action tags (`[Create]`, `[Modify]`, `[Delete]`).
* **Rationale**: Ambiguity on file lifecycle operations.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Implementation Readiness standard requirement.
* ***Proposed Edit:***
  * Location: Section 10
  * Change: Prefix each task file reference with `[Create]` or `[Modify]`.

---

### [Issue ACT-M15] [`egm-comprehension`] - Severity: Major
* **Affected Scope**: Section 1 (Lines 9, 12, 14), Section 2 (Lines 23–25), Section 6 (Lines 80–93)
* **Discrepancy Description**: Undefined project tokens (`CMP-003`, `TM-002`, `TRK-002`, `ASM-002`, Constitution Principles).
* **Rationale**: Self-containment and readability for fresh engineers.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Define terms inline and link to `spec.md` and `constitution.md`.
* ***Proposed Edit:***
  * Location: Section 1, Section 2, Section 6
  * Change: Add brief explanatory qualifiers or links for internal tokens and references.

---

### [Issue ACT-M16] [`egm-comprehension`] - Severity: Major
* **Affected Scope**: Section 7.2 (Line 193), Section 10 (Phase 1, Line 289)
* **Discrepancy Description**: Vague "Concatenate 20 attributes" without defining attribute list and ordering.
* **Rationale**: Cryptographic HMAC calculation requires exact concatenation order.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Eliminate ambiguity for PaymobGateway implementer.
* ***Proposed Edit:***
  * Location: Section 7.2, Section 10 (Phase 1)
  * Change: List the explicit 20 Paymob webhook payload fields in their exact alphabetical concatenation order.

---

### [Issue ACT-M17 to ACT-M19] [`egm-style`] - Severity: Major
* **Affected Scope**: Section 1 (Line 12), Section 3.1 (Lines 37, 40), Section 10 (Line 302), Section 11 (Lines 320–322)
* **Discrepancy Description**: Uncalibrated claims, promotional phrasing, and pseudo-legal jargon.
* **Rationale**: Technical copy editing standard compliance.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Factually accurate, objective engineering tone.
* ***Proposed Edit:***
  * Location: Sections 1, 3.1, 10, 11
  * Change: Calibrate PCI-DSS claims to "Maintain eligibility", calibrate SLA statements to "Target < 50ms", and rephrase Section 11 into concise objective facts.

---

### [Issues ACT-N01 to ACT-N06] [`egm-style` / `egm-structural` / `egm-design` / `egm-zoom-out`] - Severity: Nit
* **Affected Scope**: Sections 1, 3.2, 4, 5, 7.2, 8, 9.1
* **Discrepancy Description**: Redundant `amount_cents` column, missing mobile wallet MSISDN masking, 24h webhook grace buffer, missing `tasks.md` in catalog, inconsistent markdown links, filler words.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Clean document formatting and precision.
* ***Proposed Edit:***
  * Location: Various sections
  * Change: Drop `amount_cents`, document wallet phone masking (`010****1234`), allow 26h webhook lookback, add `tasks.md`, use basename links, and remove filler words.
