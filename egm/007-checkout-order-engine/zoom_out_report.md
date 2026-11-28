# Stage 5: Initial Zoom Out Review Report

**Target:** `specs/007-checkout-order-engine/plan.md` (Full file, lines 1–322)  
**Date:** 2026-11-28  

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-zoom-out` | completed |
| `egm-inventive-catalyst` | completed |

---

## 1. Inventive Catalyst Evaluation

**Outcome**: No false compromise detected.

The foundational architecture balances server-side price recalculation, stateless HMAC guest authorization, and clean layer decoupling without premature surrender to false trade-offs.

---

## 2. Skeptical Architect (Zoom-Out) Findings

### Finding 1: Unratified Speculative Feature & YAGNI Violation ("Price Drift Protection" / `client_expected_total` & HTTP 409) - Severity: 🟡 Major
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Section 1 (line 15), Section 3.1 (line 33), Section 4 (line 54), Section 7 (line 140), Section 9 (Task 3 lines 252, 255; Task 7 line 298), Section 10 (line 317)
* **Discrepancy Description**: `plan.md` introduces an unratified requirement for the client to submit `client_expected_total` and for the server to verify it, returning HTTP 409 Conflict (`PRICE_CHANGED`) if it diverges from database prices. This contradicts ratified project specifications:
  1. `spec.md` clarification Q25 explicitly states: *"Recalculate at the current PostgreSQL database price and complete the order, returning the updated total in the 201 Created response"* (line 25).
  2. `research.md` Section 1.1 explicitly rejected client-submitted price comparisons.
  3. `contracts/checkout-api.yaml` and `data-model.md §4.2` omit `client_expected_total` from `CheckoutRequest`.
* **Rationale & Recommendation**: Remove `client_expected_total`, the HTTP 409 Conflict path, and drift check assertions from `plan.md`. Adhere to the established simple flow: drop all client-side price fields, compute authoritatively from PostgreSQL `NUMERIC(10, 2)` inside `transaction.atomic()`, commit, and return HTTP 201 Created with the recalculated total.

### Finding 2: API Contract Property Inconsistencies (`guestAccessToken` vs `guestOrderToken`, `totalEgp` vs `totalAmountEgp`) - Severity: 🟡 Major
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Section 1 (line 17), Section 3.1 (line 36), Section 7 (line 152), Section 9 (Task 4 line 266)
* **Discrepancy Description**: Property naming diverges from the OpenAPI contract:
  - `plan.md` refers to `guestAccessToken`, whereas `contracts/checkout-api.yaml` (line 238) and `data-model.md §4.1` (line 151) define it as `guestOrderToken`.
  - Line 266 uses `totalEgp` and omits `paymentUrl`, whereas `CheckoutResponse` in `contracts/checkout-api.yaml` (lines 224–237) defines `orderNumber`, `paymentUrl`, `totalAmountEgp`, and `guestOrderToken`.
* **Rationale & Recommendation**: Align all response property descriptions in `plan.md` with `contracts/checkout-api.yaml` (`orderNumber`, `paymentUrl`, `totalAmountEgp`, `guestOrderToken`).

### Finding 3: Inaccurate File Tree Designation for Domain Entities - Severity: 🟢 Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Section 8.2 (Backend File Tree, line 186)
* **Discrepancy Description**: Line 186 marks `backend/orders/domain/entities.py` as `[EXISTING]`. Inspection of the repository shows that `entities.py` does not yet exist and is scheduled for creation under Task T001 in `tasks.md`.
* **Rationale & Recommendation**: Update Section 8.2 to designate `[CREATE] entities.py`.
