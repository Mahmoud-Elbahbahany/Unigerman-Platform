# Implementation Readiness Review Report: Paymob & Celery Implementation Plan

**Target Document**: `specs/008-paymob-celery-worker/plan.md`  
**Reviewers**: `egm-implementation-readiness` (Tech Lead), `egm-codebase-details` (Codebase Auditor), `egm-style` (Technical Copy Editor)  
**Target Scope**: `DetailedRange: lines 285..322` (Section 10 & 11)  
**Standard**: `resources/document_standards/implementation-readiness-standard.md`  
**Verdict**: **REJECTED (Remediation Required)**

---

## 1. Implementation Readiness Findings (`egm-implementation-readiness`)

### Finding IR-1: Complete Omission of Frontend Tasks in Section 10
- **Severity**: 🔴 Blocker
- **Affected Scope**: Section 10 (all phases); affected files: `frontend/src/types/payment.ts`, `frontend/src/services/orderService.ts`, `frontend/src/components/checkout/OrderConfirmationView.tsx`.
- **Finding & Guidance**: Section 7.1, `spec.md` (US1, FR-008.1), and `tasks.md` (T002, T012) require frontend changes for Paymob checkout URL redirection and confirmation page retry handoff. However, Section 10 contains zero frontend tasks. An implementer following Section 10 would produce a backend-only implementation that leaves the frontend incapable of initiating or retrying payments.
- **Guidance**: Add explicit frontend implementation tasks covering TypeScript payment contract types (`frontend/src/types/payment.ts`), checkout API redirection, and retry button integration (`frontend/src/services/orderService.ts`, `frontend/src/components/checkout/OrderConfirmationView.tsx`).

### Finding IR-2: Missing Payment Retry Endpoint Task
- **Severity**: 🟡 Major
- **Affected Scope**: Phase 2 (lines 292–297) & Phase 3 (lines 298–303); target files: `backend/orders/infrastructure/views.py`, `backend/orders/infrastructure/urls.py`.
- **Finding & Guidance**: Phase 2 notes "return the Paymob checkout URL with fallback to `/orders/{orderNumber}/pay/`", and `contracts/payment-api.yaml` defines `POST /api/v1/orders/{orderNumber}/pay/`. However, Section 10 omits the task to implement this retry endpoint and register its route.
- **Guidance**: Add an explicit task in Phase 2 or 3 to implement `OrderPaymentRetryView` in `views.py` and register `POST /api/v1/orders/{orderNumber}/pay/` in `backend/orders/infrastructure/urls.py`.

### Finding IR-3: Migration Numbering Collision
- **Severity**: 🔴 Blocker
- **Affected Scope**: Phase 2, line 295 (and Section 9.2 line 280).
- **Finding & Guidance**: Line 295 specifies `0003_add_payment_transaction.py`. However, migration `0003` is already taken and applied in the repository: `backend/orders/migrations/0003_checkout_order_enhancements.py`. Creating a second `0003` migration causes an ambiguous prefix collision. The new migration must be `0004` (as in `tasks.md` T005: `0004_payment_transaction_and_order_expired.py`).
- **Guidance**: Update migration references in lines 280 and 295 to `0004_payment_transaction_and_order_expired.py`.

### Finding IR-4: Missing Paymob Settings Configuration in Phase 1
- **Severity**: 🟡 Major
- **Affected Scope**: Phase 1 (lines 287–291); target file: `backend/config/settings.py`.
- **Finding & Guidance**: Phase 1 specifies implementing `PaymobGateway` with Intention API and HMAC verification, but setting up the required environment configurations (`PAYMOB_API_KEY`, `PAYMOB_PUBLIC_KEY`, `PAYMOB_SECRET_KEY`, `PAYMOB_HMAC_SECRET`, `PAYMOB_INTEGRATION_ID`) in `backend/config/settings.py` is absent from Phase 1. Implementing Phase 1 will fail without these settings.
- **Guidance**: Add an initial configuration step in Phase 1 to wire Paymob environment variables into `backend/config/settings.py`.

### Finding IR-5: Missing Django Admin Registration
- **Severity**: 🟡 Major
- **Affected Scope**: Phase 2 (lines 292–297); target file: `backend/orders/infrastructure/admin.py`.
- **Finding & Guidance**: Both `data-model.md` and `tasks.md` T007 require registering `PaymentTransaction` in `backend/orders/infrastructure/admin.py` with read-only audit controls (enforcing Constitution Principle IV). Section 10 omits this task entirely.
- **Guidance**: Add a task to Phase 2 to register `PaymentTransaction` in `backend/orders/infrastructure/admin.py` with read-only fields (`has_add_permission=False`, `has_delete_permission=False`).

### Finding IR-6: Missing Email Template Target Paths in Phase 4
- **Severity**: 🟡 Major
- **Affected Scope**: Phase 4, line 305; target files: email templates.
- **Finding & Guidance**: Line 305 specifies implementing receipt emails "with bilingual HTML/text templates", but omits exact creation steps and paths for the templates (`receipt_en.html`, `receipt_ar.html`, and `staff_notification.html`).
- **Guidance**: Explicitly list email template creation tasks and their paths under `backend/orders/templates/emails/` in Phase 4.

### Finding IR-7: Vague Phase 5 Test Specifications
- **Severity**: 🟡 Major
- **Affected Scope**: Phase 5, lines 310–315.
- **Finding & Guidance**: Phase 5 specifies generic test activities without designating exact file paths or concrete assertions.
- **Guidance**: Update Phase 5 with explicit test file paths (`backend/tests/test_paymob_gateway.py`, `backend/tests/test_paymob_webhook_security.py`, `backend/tests/test_paymob_webhook_idempotency.py`, `backend/tests/test_payment_tasks.py`) and explicit test assertion scenarios.

---

## 2. Codebase Details Audit Findings (`egm-codebase-details`)

### Finding CD-1: Migration Sequence Collision with Existing Codebase
- **Severity**: 🔴 Blocker
- **Affected Scope**: `plan.md#L280`, `plan.md#L295`
- **Codebase Reality**: `backend/orders/migrations/0003_checkout_order_enhancements.py` already exists in the repository. Creating `0003_add_payment_transaction.py` breaks Django's migration graph.
- **Guidance**: Rename to `0004_payment_transaction_and_order_expired.py`.

### Finding CD-2: Missing File Boundary Action Tags (`[Create]`, `[Modify]`, `[Delete]`)
- **Severity**: 🟡 Major
- **Affected Scope**: Lines 285–315 (all task items)
- **Standard Requirement**: Implementation tasks must explicitly tag every target file with `[Create]`, `[Modify]`, or `[Delete]` to prevent scope ambiguity and support write allowlist verification.

### Finding CD-3: Incomplete Domain State Machine Updates
- **Severity**: 🟡 Major
- **Affected Scope**: Line 290 (`backend/orders/domain/state_machine.py`)
- **Codebase Reality**: In `backend/orders/domain/state_machine.py`, the transition `(OrderStatus.PENDING_PAYMENT, OrderStatus.PAID)` already exists. However, `OrderStatus` lacks `FAILED = "Failed"` and `EXPIRED = "Expired"`. Furthermore, both must be added to `ALLOWED_TRANSITIONS` and `TERMINAL_STATES`.
- **Guidance**: Detail the exact enum values and transition tuples to add to `state_machine.py`.

### Finding CD-4: Celery Task Discovery Path Mismatch
- **Severity**: 🟡 Major
- **Affected Scope**: Lines 305–308 (`backend/orders/infrastructure/tasks.py`)
- **Codebase Reality**: In `backend/config/celery.py`, `app.autodiscover_tasks()` inspects `<app>/tasks.py` (i.e. `orders.tasks`). Because the installed app is `orders`, tasks placed in `orders.infrastructure.tasks` will not be discovered by Celery workers unless `backend/orders/tasks.py` re-exports them or `autodiscover_tasks` specifies `related_name="infrastructure.tasks"`.
- **Guidance**: Specify creating `backend/orders/tasks.py` to import and re-export tasks from `backend/orders/infrastructure/tasks.py`.

### Finding CD-5: Django Template Directory Path Mismatch
- **Severity**: 🟡 Major
- **Affected Scope**: Lines 274–276, Line 305
- **Codebase Reality**: Django's `APP_DIRS` loader inspects `<app>/templates/` (i.e. `backend/orders/templates/`), NOT `backend/orders/infrastructure/templates/`. Placing templates in `infrastructure/templates/` causes `TemplateDoesNotExist` errors.
- **Guidance**: Relocate template directory to `backend/orders/templates/emails/`.

### Finding CD-6: Missing Webhook CSRF & Permission Declarations
- **Severity**: 🟡 Major
- **Affected Scope**: Line 299 (`PaymobWebhookView`)
- **Codebase Reality**: External Paymob webhooks lack Django CSRF tokens and user credentials. The view must explicitly set `authentication_classes = []` and `permission_classes = [AllowAny]` to prevent HTTP 403 Forbidden rejections.
- **Guidance**: Document these explicit view attributes in Phase 3.

---

## 3. Style Review Findings on Detailed Range (`egm-style`)

### Finding SY-DET-1: Uncalibrated SLA Enforcement Claim
- **Severity**: 🟡 Major
- **Affected Scope**: Line 302
- **Style Rationale**: Using the verb "Enforce" for a sub-50ms wall-clock SLA via `transaction.on_commit()` is an uncalibrated capability claim.
- **Recommended Action**: `CALIBRATE` -> Revise to: *"Target < 50ms webhook response time by offloading post-commit processing via `transaction.on_commit()`."*

### Finding SY-DET-2: Self-Congratulatory Gate Phrasing & Pseudo-Legal Jargon
- **Severity**: 🟡 Major
- **Affected Scope**: Lines 320–322 (Section 11)
- **Style Rationale**: Phrases such as "PASSED without exceptions or violations" and "unconstitutional complexity patterns" introduce celebratory marketing tone and pseudo-legal jargon.
- **Recommended Action**: `CALIBRATE` -> Revise to: *"Architecture aligns with project constitution constraints: all persistence uses PostgreSQL 16+ via Django ORM; monetary values use `NUMERIC(10, 2)`; gateway integrations decouple behind domain interfaces; secrets derive from environment variables; and background tasks run within the existing Docker Compose service topology."*

### Finding SY-DET-3: Ambiguous Retry Shorthand Jargon
- **Severity**: 🟢 Nit
- **Affected Scope**: Line 305
- **Style Rationale**: "3x backoff" conflates retry counts with backoff factors.
- **Recommended Action**: `CALIBRATE` -> Replace with: *"...with bilingual HTML/text templates and 3 exponential retries."*

### Finding SY-DET-4: Synonym Redundancy in Phase Title
- **Severity**: 🟢 Nit
- **Affected Scope**: Line 287
- **Style Rationale**: "Domain Port" and "Gateway Abstraction" denote the same construct.
- **Recommended Action**: `CALIBRATE` -> Streamline to: *"Phase 1: Domain Gateway Port & Paymob Adapter"*.
