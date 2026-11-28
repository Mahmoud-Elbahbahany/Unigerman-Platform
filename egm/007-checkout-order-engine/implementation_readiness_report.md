# Stage 9: Implementation Readiness Report

**Target:** `specs/007-checkout-order-engine/plan.md`  
**Scope:** DetailedRange (lines 234–322: "## 9. Implementation Tasks" and "## 10. Risk Assessment & Mitigations")  
**Date:** 2026-11-28  

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-implementation-readiness` | completed |
| `egm-codebase-details` | completed |
| `egm-style` | completed |

---

## Prioritized Findings (Blockers -> Major -> Nits)

### 1. Blocker Findings

#### Finding 1.1: Spec, Contract & Research Contradiction on Price Drift (`client_expected_total` & HTTP 409) - Severity: 🔴 Blocker
* **Reviewer Lens:** `egm-implementation-readiness`, `egm-codebase-details`
* **Affected Scope:** Task 3 (lines 252, 255), Task 7 (line 298), Section 10 (line 317)
* **Discrepancy Description**:
  Task 3 requires `CheckoutService` to compare calculated totals against `client_expected_total` and abort with `HTTP 409 Conflict (PRICE_CHANGED)`.
  This contradicts the entire project baseline:
  1. `spec.md` Clarification Q25 & Acceptance Scenario 2: *"Recalculate at the current PostgreSQL database price and complete the order, returning the updated total in the 201 Created response."*
  2. `research.md §1.1`: Explicitly evaluated and rejected client price sending for comparison.
  3. `contracts/checkout-api.yaml`: `CheckoutRequest` schema omits `client_expected_total`, and `/checkout/` defines responses 201, 400, 403, and 503, but **no HTTP 409 response**.
  4. `data-model.md §4.2`: `checkoutPayloadSchema` omits `clientExpectedTotal`.
* **Rationale & Guidance**: Violates The Zero-Decision Rule. Remove `client_expected_total`, the HTTP 409 response, and drift check assertions from `plan.md`. Adhere to the established flow: recalculate authoritatively from PostgreSQL `NUMERIC(10, 2)` inside `transaction.atomic()`, commit, and return HTTP 201 Created with the verified total.

#### Finding 1.2: OpenAPI Contract Response Property Mismatches in `CheckoutView` - Severity: 🔴 Blocker
* **Reviewer Lens:** `egm-codebase-details`, `egm-implementation-readiness`
* **Affected Scope:** Task 4 (line 266)
* **Discrepancy Description**:
  Task 4 line 266 specifies returning `{ "orderNumber": "...", "totalEgp": "...", "guestAccessToken": "..." }`.
  This violates `CheckoutResponse` in `contracts/checkout-api.yaml` (lines 221–243):
  1. `totalEgp` must be `totalAmountEgp`.
  2. `guestAccessToken` must be `guestOrderToken`.
  3. Required property `paymentUrl` (e.g. `"/orders/UG-20261128-7A8K9MNP/pay"`) is completely omitted.
* **Rationale & Guidance**: Update Task 4 to strictly match `contracts/checkout-api.yaml`:
  `{ "orderNumber": "...", "paymentUrl": "...", "totalAmountEgp": "...", "guestOrderToken": "..." }`.

#### Finding 1.3: Non-Existent `user_id` on Order API & Invalid Context Access - Severity: 🔴 Blocker
* **Reviewer Lens:** `egm-codebase-details`
* **Affected Scope:** Task 6 (line 291)
* **Discrepancy Description**:
  Task 6 line 291 states: *"Conditionally renders 'Cancel Order' button and OrderCancelModal.tsx strictly when user.isAuthenticated === true && user.id === order.user_id."*
  1. `OrderDetailResponse` in `contracts/checkout-api.yaml` (lines 279–342) does **not** expose `user_id` or `userId`. Evaluating `order.user_id` is always `undefined`.
  2. In `frontend/src/context/AuthContext.tsx`, `isAuthenticated` is a root property of `useAuth()`, not a property of `User`.
* **Rationale & Guidance**: Update Task 6 conditional rendering to use `const { user, isAuthenticated } = useAuth();` and determine cancellation visibility based on `isAuthenticated && order.isOwner` (or add `userId` to `OrderDetailResponse` in `contracts/checkout-api.yaml` / compare against authenticated session ownership returned by the API).

---

### 2. Major Findings

#### Finding 2.1: Non-Existent Reference to `authStore` & Pre-fill Assumptions - Severity: 🟡 Major
* **Reviewer Lens:** `egm-codebase-details`, `egm-implementation-readiness`
* **Affected Scope:** Task 6 (line 283)
* **Discrepancy Description**:
  Task 6 states: *"prefill data from authStore.user when student is logged in."*
  There is no `authStore.ts` in the codebase; authentication state is managed via `AuthContext.tsx` and accessed via `useAuth()`. Furthermore, `User` in `types/auth.ts` contains only `email` and `phone`, not first/last name.
* **Rationale & Guidance**: Update Task 6 to specify using `useAuth()` from `frontend/src/context/AuthContext.tsx`, prefilling `email` and `phone` into Step 1.

#### Finding 2.2: Inaccurate Description of Existing Database Model in Task 1 - Severity: 🟡 Major
* **Reviewer Lens:** `egm-codebase-details`, `egm-implementation-readiness`
* **Affected Scope:** Task 1 (lines 237–243)
* **Discrepancy Description**:
  Task 1 states to make `user` nullable and add `billing_country` and `terms_agreed`. Inspection of `backend/orders/infrastructure/models.py` reveals that:
  - `user` is already nullable (`null=True, blank=True`).
  - `billing_country` already exists (`max_length=64, default="Egypt"`).
  - `terms_agreed` already exists (`BooleanField(default=False)`).
  - `customer_phone` should be `max_length=32` matching `data-model.md §2.1` and `authentication.User`.
  - Existing model has `billing_name` (`CharField(max_length=255)`); Task 1 should specify retaining it or deprecating it cleanly.
* **Rationale & Guidance**: Accurately specify existing fields vs new fields (`order_number`, `customer_first_name`, `customer_last_name`, `customer_email`, `customer_phone`, `billing_address`) and set `customer_phone` `max_length=32`.

#### Finding 2.3: Implementation Readiness Standard File Boundary Violation (Glob Path) - Severity: 🟡 Major
* **Reviewer Lens:** `egm-implementation-readiness`, `egm-codebase-details`
* **Affected Scope:** Task 6 (line 282)
* **Discrepancy Description**:
  Task 6 designates `[CREATE] frontend/src/components/checkout/*.tsx`. The standard requires discrete repository-relative filepaths to enforce a write allowlist.
* **Rationale & Guidance**: Replace wildcard glob with explicit file paths:
  - `frontend/src/components/checkout/CheckoutWizard.tsx`
  - `frontend/src/components/checkout/ContactStep.tsx`
  - `frontend/src/components/checkout/BillingStep.tsx`
  - `frontend/src/components/checkout/LegalConsentAccordion.tsx`
  - `frontend/src/components/checkout/OrderConfirmationView.tsx`
  - `frontend/src/components/checkout/OrderCancelModal.tsx`

#### Finding 2.4: Mismatched Error Envelope and Missing DRF Exception Handler Specification - Severity: 🟡 Major
* **Reviewer Lens:** `egm-implementation-readiness`, `egm-codebase-details`
* **Affected Scope:** Task 4 (line 271)
* **Discrepancy Description**:
  Task 4 states: `Mandate standard error envelope {"error": {"code": "...", "message": "...", "details": {...}}} matching contracts/checkout-api.yaml.`
  In `contracts/checkout-api.yaml` (lines 343–353), `ErrorResponse` defines `error` as a string (`{"error": "<string>", "details": {...}}`), not a nested object. Furthermore, DRF defaults to `{"detail": "..."}` without a custom exception handler.
* **Rationale & Guidance**: Update Task 4 to match the contract (`{"error": "<string>", "details": {...}}`) and document custom exception handler configuration in `backend/config/`.

#### Finding 2.5: Uncalibrated Claims on Double Submission and Flood Prevention - Severity: 🟡 Major
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** Section 10 (lines 319, 322)
* **Discrepancy Description**:
  Claims that button disabling "prevents duplicate submissions" and that DRF throttling "prevents automated database exhaustion" overstate single-IP/client protections against distributed or network-level abuse.
* **Rationale & Guidance**: `CALIBRATE` lines 319 and 322 to state that button disabling mitigates accidental client double-clicks and single-IP rate throttling mitigates repetitive submission abuse.

---

### 3. Nit Findings

#### Finding 3.1: Service Naming Drift Across Task Documents - Severity: 🟢 Nit
* **Reviewer Lens:** `egm-codebase-details`
* **Affected Scope:** Task 3 (line 250) vs `tasks.md` T023 & T024
* **Discrepancy Description**: `plan.md` unifies into `order_service.py`, whereas `tasks.md` splits into `order_query_service.py` and `cancellation_service.py`.
* **Rationale & Guidance**: Note that `order_service.py` consolidates query and cancellation logic, fulfilling both T023 and T024.

#### Finding 3.2: Unspecified Exception Mapping for Collision Threshold (HTTP 503) - Severity: 🟢 Nit
* **Reviewer Lens:** `egm-implementation-readiness`
* **Affected Scope:** Task 2 (line 246) & Task 4 (lines 264–266)
* **Discrepancy Description**: Task 2 specifies max 5 collision retries but does not name the exception raised on exhaustion (`OrderNumberCollisionExhaustedError`), and Task 4 does not specify translating it to HTTP 503.
* **Rationale & Guidance**: Specify raising `OrderNumberCollisionExhaustedError` and catching it in `CheckoutView` to return HTTP 503 Service Unavailable.

#### Finding 3.3: Canonical Status Enum Casing - Severity: 🟢 Nit
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** Task 4 (line 270)
* **Discrepancy Description**: Cites `Pending_Payment` instead of canonical `PENDING_PAYMENT`.
* **Rationale & Guidance**: Update to canonical `OrderStatus.PENDING_PAYMENT`.

#### Finding 3.4: Active Voice Formatting in Frontend Tests - Severity: 🟢 Nit
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** Task 7 (lines 304–309)
* **Discrepancy Description**: Frontend test bullets use passive fragments.
* **Rationale & Guidance**: Format using active assertions (`Asserts...`, `Verifies...`).
