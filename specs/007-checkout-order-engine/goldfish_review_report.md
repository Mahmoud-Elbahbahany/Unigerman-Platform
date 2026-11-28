# Goldfish Annotated Review Report

**Target:** `specs/007-checkout-order-engine/plan.md` (Full file, lines 1–335)  
**Status:** resolved  
**Date:** 2026-11-28  

## Prioritized Findings & AI Suggestions

### ACT-B01: Strip Speculative Price Drift Verification (`client_expected_total` & HTTP 409) [`egm-zoom-out`, `egm-design`, `egm-implementation-readiness`, `egm-codebase-details`] - Severity: 🔴 Blocker
* **Affected Scope:** Section 1 (lines 15–16), Section 3.1 (line 33), Section 4 (line 54), Section 7 (line 140), Section 9 (Task 3 lines 252, 255; Task 7 line 298), Section 10 (line 317)
* **Discrepancy Description:** The plan specifies submitting `client_expected_total` and aborting with HTTP 409 Conflict. This directly contradicts:
  1. `spec.md` Clarification Q25 & Acceptance Scenario 2: *"Recalculate at the current PostgreSQL database price and complete the order, returning the updated total in the 201 Created response."*
  2. `research.md §1.1`: Explicitly rejected client price verification due to rounding discrepancies and leaking internal comparison logic.
  3. `contracts/checkout-api.yaml`: `CheckoutRequest` omits `client_expected_total`, and `/checkout/` defines no HTTP 409 response.
* **Rationale:** Violates Minimalist Data Flow, YAGNI, and The Zero-Decision Rule.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Remove `client_expected_total`, the HTTP 409 response path, and drift check assertions from `plan.md`. Adhere to the established flow: recalculate authoritatively from PostgreSQL `NUMERIC(10, 2)` inside `transaction.atomic()`, commit, and return HTTP 201 Created with `totalAmountEgp`.
* ***Proposed Edit:***
  * Location: Sections 1, 3.1, 4, 7, 9 (Tasks 3 & 7), and 10.
  * Change: Eliminate `client_expected_total` and HTTP 409 Conflict paths. Align with `spec.md` Q25.

### ACT-B02: Align Response Properties with OpenAPI Contract (`CheckoutResponse`) [`egm-zoom-out`, `egm-design`, `egm-implementation-readiness`, `egm-codebase-details`] - Severity: 🔴 Blocker
* **Affected Scope:** Section 1 (line 17), Section 3.1 (line 36), Section 7 (line 152), Section 9 (Task 4 line 266)
* **Discrepancy Description:** The plan cites `guestAccessToken` and `totalEgp`, and omits `paymentUrl`. `contracts/checkout-api.yaml` (lines 221–243) and `data-model.md §4.1` strictly define:
  - `totalAmountEgp` (string, pattern `^\d+\.\d{2}$`)
  - `guestOrderToken` (string, nullable)
  - `paymentUrl` (string, required, e.g. `"/orders/UG-20261128-7A8K9MNP/pay"`)
  - `orderNumber` (string, required)
* **Rationale:** Direct contract mismatch between documentation and OpenAPI schema.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Standardize response property names across `plan.md` to `{ "orderNumber": "...", "paymentUrl": "...", "totalAmountEgp": "...", "guestOrderToken": "..." }`.
* ***Proposed Edit:***
  * Location: Sections 1, 3.1, 7, and 9 (Task 4).
  * Change: Replace `guestAccessToken` with `guestOrderToken`, replace `totalEgp` with `totalAmountEgp`, and include `paymentUrl`.

### ACT-B03: Fix Non-Existent `user_id` on Order API & Invalid Context Access in Task 6 [`egm-codebase-details`] - Severity: 🔴 Blocker
* **Affected Scope:** Section 9 (Task 6 line 291)
* **Discrepancy Description:** Task 6 specifies rendering cancellation controls when `user.isAuthenticated === true && user.id === order.user_id`. However:
  1. `OrderDetailResponse` in `contracts/checkout-api.yaml` (lines 279–342) does **not** expose `user_id` or `userId`. Evaluating `order.user_id` is always `undefined`.
  2. In `frontend/src/context/AuthContext.tsx`, `isAuthenticated` is a root property of `useAuth()`, not a property on `User`.
* **Rationale:** Runtime TypeError and permanent false evaluation in UI conditional rendering.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Specify that `OrderConfirmationView.tsx` consumes `useAuth()` (`const { user, isAuthenticated } = useAuth();`) and determines cancellation visibility based on `isAuthenticated && user?.email === order.customerEmail` (matching customer email to authenticated user session).
* ***Proposed Edit:***
  * Location: Section 9 (Task 6).
  * Change: Update condition to `isAuthenticated && user?.email === order.customerEmail`.

### ACT-M01: Replace Non-Existent `authStore` with `useAuth()` / `AuthContext.tsx` [`egm-comprehension`, `egm-zoom-out`, `egm-codebase-details`] - Severity: 🟡 Major
* **Affected Scope:** Section 9 (Task 6 line 283)
* **Discrepancy Description:** Task 6 refers to `authStore.user`. `authStore.ts` does not exist in the codebase; authentication state is managed via `frontend/src/context/AuthContext.tsx` (`useAuth()`), and `User` contains only `email` and `phone`.
* **Rationale:** Non-existent store reference and inaccurate field pre-fill assumptions.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Update Task 6 to specify using `useAuth()`, prefilling `email` and `phone` into Step 1.
* ***Proposed Edit:***
  * Location: Section 9 (Task 6).
  * Change: Replace `authStore.user` with `useAuth()` hook, prefilling available `email` and `phone`.

### ACT-M02: Accurately Reflect Existing Database Model Schema in Task 1 [`egm-codebase-details`, `egm-implementation-readiness`] - Severity: 🟡 Major
* **Affected Scope:** Section 9 (Task 1 lines 237–243)
* **Discrepancy Description:** Task 1 states to make `user` nullable and add `billing_country` and `terms_agreed`. In `backend/orders/infrastructure/models.py`, `user` is already nullable, `billing_country` already exists (`max_length=64`), and `terms_agreed` already exists. Furthermore, `customer_phone` should be `max_length=32` per `data-model.md §2.1`.
* **Rationale:** Inaccurate model specification leads to redundant/invalid migrations.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Accurately document existing fields vs new additions (`order_number`, `customer_first_name`, `customer_last_name`, `customer_email`, `customer_phone` with `max_length=32`, `billing_address`), retaining existing `billing_name` cleanly.
* ***Proposed Edit:***
  * Location: Section 9 (Task 1).
  * Change: Correct existing vs new field list and update `customer_phone` length.

### ACT-M03: Replace Wildcard File Globs with Discrete File Paths in Task 6 [`egm-implementation-readiness`, `egm-codebase-details`] - Severity: 🟡 Major
* **Affected Scope:** Section 9 (Task 6 line 282)
* **Discrepancy Description:** Task 6 uses `[CREATE] frontend/src/components/checkout/*.tsx`, violating the implementation readiness standard mandate for discrete file paths.
* **Rationale:** Adherence to Phase 5 write allowlist constraints.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Enumerate each discrete component path.
* ***Proposed Edit:***
  * Location: Section 9 (Task 6).
  * Change: List discrete component files explicitly.

### ACT-M04: Correct Error Envelope Schema to Match `contracts/checkout-api.yaml` [`egm-comprehension`, `egm-implementation-readiness`, `egm-codebase-details`] - Severity: 🟡 Major
* **Affected Scope:** Section 9 (Task 4 line 271)
* **Discrepancy Description:** Task 4 specifies `{"error": {"code": "...", "message": "...", "details": {...}}}`, whereas `contracts/checkout-api.yaml` defines `ErrorResponse` as `{"error": "<string>", "details": {...}}`.
* **Rationale:** Schema parity across backend DRF serializers and OpenAPI contract.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Update Task 4 to match the contract and specify DRF custom exception handler in `backend/config/`.
* ***Proposed Edit:***
  * Location: Section 9 (Task 4).
  * Change: Correct envelope schema to `{"error": "<string>", "details": {...}}`.

### ACT-M05: Reassign Backend Order Subsystem under `CMP-003` (Constitution Alignment) [`egm-design`, `egm-zoom-out`] - Severity: 🟡 Major
* **Affected Scope:** Section 1 (line 9)
* **Discrepancy Description:** Section 1 assigns `CMP-004` to "Order Query & Lifecycle Subsystem". In `.specify/memory/constitution.md` (lines 59–65), `CMP-004` is permanently allocated to PostgreSQL Persistence, while the Order & Payment Engine is `CMP-003`.
* **Rationale:** Strict compliance with Constitution Principle VII.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Consolidate backend order subsystem under `CMP-003: Backend Order Engine`.
* ***Proposed Edit:***
  * Location: Section 1 (line 9).
  * Change: Remove `CMP-004`; assign backend engine to `CMP-003`.

### ACT-M06: Relocate Risk Assessment & Mitigations Prior to Implementation Tasks [`egm-structural`, `egm-design`, `egm-zoom-out`] - Severity: 🟡 Major
* **Affected Scope:** Feature Range (lines 1–233) vs Section 10 (lines 312–322)
* **Discrepancy Description:** The Risk Assessment table is placed after implementation tasks, falling outside the feature specification range.
* **Rationale:** Compliance with Feature Specification Standard blueprint.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Move Risk Assessment & Mitigations to Section 8, placing it before Implementation Tasks (now Section 9).
* ***Proposed Edit:***
  * Location: Reorder Section 8 and Section 9.
  * Change: Position Risk Assessment before Implementation Tasks.

### ACT-M07: Document Reverse-Proxy IP Forwarding (`X-Forwarded-For`) for DRF Throttling [`egm-design`, `egm-zoom-out`] - Severity: 🟡 Major
* **Affected Scope:** Section 3.1 (line 38), Section 5 (line 75), Section 7 (lines 114, 142)
* **Discrepancy Description:** DRF's `AnonRateThrottle` behind Nginx will throttle Nginx's proxy IP globally unless `X-Forwarded-For` is forwarded. Egyptian mobile carrier CGNAT multiplexing also requires calibrated throttle documentation.
* **Rationale:** Prevent false-positive throttling on legitimate mobile users.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Specify Nginx reverse-proxy header forwarding (`X-Forwarded-For` / `SECURE_PROXY_SSL_HEADER`) in the technical context.
* ***Proposed Edit:***
  * Location: Sections 3.1, 5, and 7.
  * Change: Explicitly document proxy IP forwarding configuration.

### ACT-M08: Calibrate Hyperbolic Claims in Section 4 & Section 10 [`egm-style`] - Severity: 🟡 Major
* **Affected Scope:** Section 4 (lines 54, 56, 57) and Section 10 (lines 319, 322)
* **Discrepancy Description:** Overstated claims that button disabling "prevents duplicate submissions" and that DRF throttling "eliminates flood attacks with zero overhead".
* **Rationale:** Editorial standard compliance.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Calibrate claims to state that button disabling mitigates accidental client double-clicks and single-IP rate throttling mitigates repetitive submission abuse.
* ***Proposed Edit:***
  * Location: Sections 4 and 8 (Risk Assessment).
  * Change: Calibrate phrasing to objective technical statements.

### ACT-N01 to ACT-N08: Structural, Formatting, and Style Nits [`egm-structural`, `egm-style`, `egm-zoom-out`, `egm-codebase-details`, `egm-implementation-readiness`] - Severity: 🟢 Nit
* **Affected Scope:** Sections 1, 3, 5, 6, 8.2, 9 (Tasks 2, 4, 7)
* **Discrepancy Description:** Tree notation formatting, entity file creation flags, canonical status enum casing (`OrderStatus.PENDING_PAYMENT`), active-voice test assertions, exception class name `OrderNumberCollisionExhaustedError`, table border padding, and terminology calibrations ("Two-Step Checkout Flow").
* **Rationale:** Document polishing and symmetry.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Apply all nit calibrations across the document.
* ***Proposed Edit:***
  * Location: Full document.
  * Change: Batch apply all minor formatting, enum casing, and tree notation fixes.
