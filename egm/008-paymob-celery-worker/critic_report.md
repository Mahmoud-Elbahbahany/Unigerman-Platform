# Critic Review Report: Paymob & Celery Implementation Plan

**Target Document**: `specs/008-paymob-celery-worker/plan.md`  
**Reviewers**: `egm-design` (Design Critic), `egm-structural` (Document Architect), `egm-style` (Technical Copy Editor)  
**Target Scope**: `FeatureRange: lines 1..284`  
**Standards**: `resources/document_standards/feature-spec-standard.md` & Style Standard  

---

## 1. Design Critic Findings (`egm-design`)

### Finding DC-1: Missing Transaction Amount & Currency Verification (Price Tampering Risk)
- **Severity**: 🔴 Blocker
- **Affected Scope**: Section 1 (Line 12), Section 7.2 Webhook Sequence Diagram (Lines 199–211), Section 8 Risk Assessment (Lines 223–226), Section 10 Phase 3 (Lines 300–303)
- **Technical Description**: The plan treats HMAC-SHA512 validation and order reference lookup (`order_number = ref`) as sufficient criteria to transition an order to `Paid`. It does not assert that the webhook payload's `amount_cents` matches `int(order.total_egp * 100)` or that `currency == 'EGP'`.
- **Attack Vector**: An attacker can initiate a checkout intention with Paymob for 100 piasters (1.00 EGP) referencing an existing platform order number worth 45,500.00 EGP. Upon paying 1.00 EGP, Paymob emits an authentic webhook signed with Paymob's valid HMAC secret. Because the HMAC signature is cryptographically authentic, the platform would transition the 45,500.00 EGP order to `Paid` without detecting the mismatch.
- **Actionable Recommendation**: Mandate server-side monetary assertions inside `PaymentService.process_webhook()`:
  1. Verify `payload.amount_cents == int(order.total_egp * 100)`.
  2. Verify `payload.currency == "EGP"`.
  3. If there is an amount or currency mismatch, do not mark the order `Paid`. Create a `PaymentTransaction` with status `AMOUNT_MISMATCH`, alert staff, and return HTTP 400.

### Finding DC-2: Missing `Order.locale` Persistence
- **Severity**: 🔴 Blocker
- **Affected Scope**: Section 1 (Line 13), Section 3.1 (Line 38), Section 7.1 (Line 136), Section 7.2 (Line 209), Section 10 (Line 305)
- **Technical Description**: Constitution Principle IV and VI mandate: *"Receipt email MUST use the language the student last chose."* `plan.md` tasks Celery with `send_payment_receipt_email(order_id, locale)`. However, neither the existing `Order` ORM model, the migration plan (`0003_add_payment_transaction.py`), nor the checkout API request schema stores the customer's checkout locale.
- **Architectural Failure**: Paymob's server-to-server webhook callback does not return the client's frontend session locale. When the webhook commits and triggers Celery via `transaction.on_commit()`, the webhook handler has no mechanism to determine whether the customer purchased in English or Arabic, causing receipts to default to English and violating the constitution.
- **Actionable Recommendation**:
  1. Add a `locale` field to `Order` (`VARCHAR(5)`, choices `['ar', 'en']`, default `'en'`) in migration `0003_add_payment_transaction.py`.
  2. Update checkout submission to capture the active locale from the URL/header during checkout.
  3. Pass `order.locale` from the persisted order instance to `send_payment_receipt_email.delay(order.id, order.locale)`.

### Finding DC-3: Celery Beat Operational Process Undefined in 6-Service Docker Compose Constraint
- **Severity**: 🟡 Major
- **Affected Scope**: Section 5 (Line 74), Section 6 (Line 90), Section 7.1 (Lines 138–140), Section 9.2 (Line 253), Section 10 (Line 308)
- **Technical Description**: The plan introduces scheduled Celery Beat task `reconcile_pending_orders` every 15 minutes, but Constitution Principle V strictly mandates: *"The backend server maintains the 6-service Docker Compose topology (Nginx reverse proxy, Django/Gunicorn, Celery Worker, PgBouncer, PostgreSQL 16+, Redis)"*. Neither `plan.md` nor `docker-compose.yml` defines how Celery Beat is executed. Running embedded Beat (`celery worker -B`) with concurrency > 1 causes schedule corruption and duplicate task dispatch; running an isolated container requires a 7th service.
- **Actionable Recommendation**: Define the container process model for Beat: configure a process supervisor or entrypoint script inside the single `unigerman_celery` container that supervises `celery beat` as a dedicated single-instance process separate from the worker pool.

### Finding DC-4: Unbounded N+1 Polling & Rate Limiting in `reconcile_pending_orders`
- **Severity**: 🟡 Major
- **Affected Scope**: Section 1 (Line 14), Section 3.1 (Line 39), Section 7.1 (Lines 169–172), Section 8 (Line 227), Section 10 (Line 307)
- **Technical Description**: `reconcile_pending_orders` queries all orders in `Pending_Payment` between 30 minutes and 24 hours old every 15 minutes and executes synchronous HTTP requests to Paymob's Transaction Inquiry API. Polling every pending order 94 times across 24 hours causes worker thread starvation, task timeouts, and Paymob HTTP 429 rate limiting.
- **Actionable Recommendation**:
  1. Implement batch limits (e.g. `[:50]` orders per execution cycle).
  2. Replace flat 15-minute polling with a backoff schedule (e.g. at +30m, +2h, +12h) tracked via `reconciliation_attempts` or `last_reconciled_at` on `Order`.
  3. Specify the Paymob Intention Inquiry endpoint contract.

### Finding DC-5: Unhandled Paymob Callbacks for `success=False`, `Cancelled`, and `Expired` States
- **Severity**: 🟡 Major
- **Affected Scope**: Section 1 (Line 12), Section 7.2 (Lines 200–211), Section 10 (Line 301)
- **Technical Description**: The webhook flow only defines handling for `Duplicate Transaction ID` and `New Successful Transaction`. It fails to define system behavior for failed callbacks (`payload.success == False`) or callbacks arriving on locally `Cancelled` or `Expired` orders.
- **Actionable Recommendation**: Detail explicit branching in `PaymentService.process_webhook()`:
  - If `payload.success is False`: Insert `PaymentTransaction(status='FAILED')`, leave `Order.status = Pending_Payment` to permit customer retries, and return HTTP 200.
  - If `payload.success is True` but `order.status in ['Cancelled', 'Expired']`: Record `PaymentTransaction(status='SUCCESS')`, log a security alert, trigger an urgent staff notification for administrative resolution/refund, and return HTTP 200.

### Finding DC-6: Inadequate Masking of Mobile Wallet Identifiers (MSISDN) in `masked_pan`
- **Severity**: 🟢 Nit
- **Affected Scope**: Section 7.2 (Line 207), Section 8 (Line 229), Section 10 (Line 293)
- **Technical Description**: `masked_pan` is defined with examples like `**** 1234`. For Egyptian Mobile Wallets, Paymob populates `source_data.pan` with raw MSISDNs (`+2010...`).
- **Actionable Recommendation**: Specify rail-aware masking in `PaymobGateway.process_webhook_payload()`: cards retain the last 4 digits (`**** 1234`), while mobile wallet MSISDNs are masked (`010****1234`).

### Finding DC-7: Clock Skew and Hard 24h Webhook Rejection Dropping Legitimate Settlements
- **Severity**: 🟢 Nit
- **Affected Scope**: Section 6 (Line 89), Section 7.2 (Line 197)
- **Technical Description**: Webhooks older than 24 hours are rejected with HTTP 400. Payments completed near hour 23:59:00 with network delivery delay could be rejected as expired replays.
- **Actionable Recommendation**: Provide a 1-to-2-hour grace margin (25–26 hours maximum lookback) or route valid HMAC callbacks older than 24 hours to a staff review queue.

---

## 2. Structural Review Findings (`egm-structural`)

### Finding ST-1: Missing Frontend Tree in Source Code Layout
- **Severity**: 🟡 Major
- **Affected Scope**: Section 9.2 Source Code Changes (lines 246–281)
- **Technical Description**: Section 5, Section 7.1, and downstream tasks define frontend changes (`frontend/src/types/payment.ts`, `frontend/src/services/orderService.ts`, and `frontend/src/components/checkout/OrderConfirmationView.tsx`). However, Section 9.2 lists only `#### Backend (backend/orders/ & backend/config/)` with no corresponding `#### Frontend` tree, leaving the planned frontend structure unrepresented in the file tree specification.
- **Actionable Recommendation**: Add a `#### Frontend (frontend/src/)` directory tree under Section 9.2 documenting the payment types, service functions, and confirmation view changes.

### Finding ST-2: Missing `tasks.md` Artifact Reference
- **Severity**: 🟢 Nit
- **Affected Scope**: Section 9.1 Documentation Artifacts (lines 237–245)
- **Technical Description**: Section 9.1 catalogs seven documentation artifacts but omits `tasks.md`, which is an active core artifact residing in the same feature specification directory.
- **Actionable Recommendation**: Add `specs/008-paymob-celery-worker/tasks.md` to Section 9.1.

### Finding ST-3: Inconsistent Link Text Style
- **Severity**: 🟢 Nit
- **Affected Scope**: Section 9.1 Documentation Artifacts (lines 238–244)
- **Technical Description**: Line 3 follows the basename convention (`[spec.md](file:///...)`), whereas lines 238–244 format link text with relative repo paths inside code fences (`[`specs/008-paymob-celery-worker/spec.md`](file:///...)`), creating stylistic variance within the document.
- **Actionable Recommendation**: Adopt uniform basename link formatting across all references in Section 9.1.

---

## 3. Style Review Findings (`egm-style`)

### Finding SY-1: Uncalibrated Claim on PCI-DSS SAQ A Scope Reduction
- **Severity**: 🟡 Major
- **Affected Scope**: Section 3.1 (Goals), line 40
- **Style Rationale**: The claim *"Enforce 100% PCI-DSS SAQ A scope reduction by redirecting customers to Paymob's secure hosted portal"* is factually uncalibrated. SAQ A reduces compliance overhead relative to SAQ D, but does not achieve a "100% reduction" of compliance obligations (e.g. perimeter integrity and redirection script security remain in scope).
- **Recommended Action**: `CALIBRATE` -> Revise to: *"Maintain PCI-DSS SAQ A eligibility by delegating payment credential collection to Paymob's hosted checkout portal."*

### Finding SY-2: Uncalibrated Capability Claim on Webhook Latency SLA
- **Severity**: 🟡 Major
- **Affected Scope**: Section 1 (Summary), line 12 & Section 3.1 (Goals), line 37
- **Style Rationale**: Stating *"Guarantee p95 webhook response times under 50ms"* and *"responds with HTTP 200 in < 50ms"* frames a design latency objective as a guaranteed capability prior to verification or load-test execution.
- **Recommended Action**: `CALIBRATE` -> Revise to: *"Target p95 webhook response times under 50ms by deferring post-commit workflows (email and staff alerts) to asynchronous Celery workers."*

### Finding SY-3: Marketing Fluff & Buzzwords
- **Severity**: 🟢 Nit
- **Affected Scope**: Section 2 (Problem Statement), line 20
- **Style Rationale**: The phrasing *"Egyptian students and parents demand seamless local payment rails..."* relies on marketing buzzwords ("demand", "seamless") rather than direct architectural requirements.
- **Recommended Action**: Revise to: *"The platform requires integration with local Egyptian payment rails: Egyptian debit/credit cards (Visa, Mastercard, Meeza), Mobile Wallets (Vodafone Cash, Orange Money, Etisalat Cash, WE Pay, InstaPay), and Fawry reference codes."*

### Finding SY-4: Subjective / Non-Technical Framing in Alternatives
- **Severity**: 🟢 Nit
- **Affected Scope**: Section 4 (Alternatives Considered), line 57
- **Style Rationale**: In the trade-off rationale for dropped webhook recovery, *"Manual reconciliation causes delays and customer frustration"* uses subjective emotional terminology inside an engineering trade-off matrix.
- **Recommended Action**: Revise to: *"Manual reconciliation introduces operational resolution delays and staff intervention overhead."*

### Finding SY-5: Synonym Redundancy / Tautology
- **Severity**: 🟢 Nit
- **Affected Scope**: Section 3.2 (Non-Goals), line 46
- **Style Rationale**: *"All transactions are transacted and settled in Egyptian Pounds (EGP)"* creates redundant repetition between noun and verb ("transactions are transacted").
- **Recommended Action**: Revise to: *"All orders are processed and settled in Egyptian Pounds (EGP)."*

### Finding SY-6: Redundant Phrasing
- **Severity**: 🟢 Nit
- **Affected Scope**: Section 5 (Technical Context), line 76
- **Style Rationale**: *"100% zero-storage policy for PAN and CVV"* uses pleonastic phrasing ("100% zero").
- **Recommended Action**: Revise to: *"Zero-storage policy for PAN and CVV"*.

### Finding SY-7: Filler Words & Subjective Intensifiers
- **Severity**: 🟢 Nit
- **Affected Scope**: Section 2 (Problem Statement), lines 22, 26 & Section 8 (Risk Assessment), line 228
- **Style Rationale**: Phrasing such as *"critical security and resilience risks"*, *"severe PCI-DSS Level 1 compliance burdens"*, and *"safely persisted in Pending_Payment"* introduces subjective intensifiers and filler adverbs without adding factual information.
- **Recommended Action**: Remove subjective qualifiers:
  - Line 22: *"Furthermore, digital payment processing introduces security and resilience risks:"*
  - Line 26: *"...would impose PCI-DSS Level 1 compliance burdens and legal liabilities."*
  - Line 228: *"...the order is persisted in `Pending_Payment` and the checkout endpoint returns..."*
