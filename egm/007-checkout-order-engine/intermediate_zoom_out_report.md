# Stage 8: Intermediate Zoom Out Review Report

**Target:** `specs/007-checkout-order-engine/plan.md` (Full file, lines 1–322)  
**Date:** 2026-11-28  
**Auditor:** Skeptical Architect (`egm-zoom-out`)

---

## High-Altitude Architectural Evaluation

Evaluating the plan in light of the Comprehension and Critic findings confirms that the cleanest, most robust architectural pattern is **unilateral server-side recalculation**: the client sends only item IDs and quantities; the server looks up authoritative PostgreSQL prices inside `transaction.atomic()`, computes the total using Python `Decimal`, commits the order, and returns HTTP 201 Created with the verified total.

Introducing `client_expected_total` and HTTP 409 Conflict was an artificial complication that violated YAGNI and directly contradicted:
1. `spec.md` Clarification 25 & User Story 2 Scenario 2: *"Recalculate at the current PostgreSQL database price and complete the order, returning the updated total in the 201 Created response."*
2. `research.md` Section 1.1: Rejected client price verification because *"it exposes internal comparison logic and introduces client float vs server Decimal rounding discrepancies."*
3. `contracts/checkout-api.yaml`: `CheckoutRequest` omits expected total and defines no HTTP 409 response.

Stripping `client_expected_total` and HTTP 409 restores architectural simplicity, eliminates floating-point rounding hazards between TypeScript and Python `Decimal`, and re-establishes 100% alignment across specification, research, and API contract.

---

## Prioritized Findings & Strategic Guidance

### 1. Eliminate Speculative `client_expected_total` & HTTP 409 - Severity: 🔴 Blocker
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Section 1 (lines 15–16), Section 3.1 (line 33), Section 4 (line 54), Section 7 (line 140), Section 9 (Task 3 lines 252, 255; Task 7 line 298), Section 10 (line 317)
* **Simplicity Rationale**: Violates Minimalist Data Flow and YAGNI. Contradicts ratified `spec.md` Q25, `research.md §1.1`, and `contracts/checkout-api.yaml`.
* **Guardrail**: Remove `client_expected_total` and the HTTP 409 path. The client submits only `{ productId, quantity }`; the backend recalculates authoritatively from PostgreSQL `NUMERIC(10, 2)` inside `transaction.atomic()`, commits, and returns HTTP 201 Created with `totalAmountEgp`.

### 2. Standardize API Response Property Names on OpenAPI Contract - Severity: 🟡 Major
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Section 1 (line 17), Section 3.1 (line 36), Section 7 (line 152), Section 9 (Task 4 line 266)
* **Simplicity Rationale**: `plan.md` introduces `guestAccessToken` and `totalEgp`, whereas `contracts/checkout-api.yaml` defines `guestOrderToken` and `totalAmountEgp`. Divergent nomenclature creates integration failure.
* **Guardrail**: Align all response properties in `plan.md` with `contracts/checkout-api.yaml` (`orderNumber`, `paymentUrl`, `totalAmountEgp`, `guestOrderToken`).

### 3. Resolve Component Identifier Collision with Constitution (`CMP-004`) - Severity: 🟡 Major
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Section 1 (line 9)
* **Simplicity Rationale**: In `.specify/memory/constitution.md` (lines 59–65), `CMP-004` is permanently allocated to PostgreSQL Persistence, while the Order & Payment Engine is `CMP-003`.
* **Guardrail**: Consolidate backend order subsystem under `CMP-003: Backend Order Engine` to maintain strict traceability with the constitution.

### 4. Relocate Operational Risks & Mitigations Prior to Implementation Tasks - Severity: 🟡 Major
* **Reviewer Lens:** `egm-zoom-out`, `egm-structural`
* **Affected Scope:** Feature Range (lines 1–233) vs Section 10 (lines 312–322)
* **Simplicity Rationale**: Operational constraints, failure thresholds, and threat boundaries must govern the architectural specification rather than being appended after tactical tasks.
* **Guardrail**: Reorder Section 10 (Risk Assessment & Mitigations) before Section 9 (Implementation Tasks).

### 5. Document Nginx Reverse-Proxy Header Forwarding for Throttling - Severity: 🟡 Major
* **Reviewer Lens:** `egm-zoom-out`, `egm-design`
* **Affected Scope:** Section 3.1 (line 38), Section 5 (line 75), Section 7 (lines 114, 142)
* **Simplicity Rationale**: Behind Nginx, DRF's `AnonRateThrottle` will throttle Nginx's proxy IP globally unless `X-Forwarded-For` and `SECURE_PROXY_SSL_HEADER` are configured. Additionally, Egyptian mobile CGNAT multiplexing requires explicit mention.
* **Guardrail**: Specify Nginx header forwarding (`X-Forwarded-For`) in the technical context.

### 6. Clarify Undefined Store (`authStore`) and DRF Error Envelope Handler - Severity: 🟡 Major
* **Reviewer Lens:** `egm-zoom-out`, `egm-comprehension`
* **Affected Scope:** Section 9 (Task 4 lines 265, 271; Task 6 lines 283, 291)
* **Simplicity Rationale**: `authStore` is referenced without file path or interface definition, and custom error envelopes require documenting DRF's exception handler.
* **Guardrail**: Document `frontend/src/store/authStore.ts` and specify configuring DRF's custom exception handler in `backend/config/`.

### 7. Correct Tree Formatting and Entity File Tag - Severity: 🟢 Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Section 8.2 (lines 186, 209–230)
* **Simplicity Rationale**: Mark `[CREATE] entities.py` and anchor frontend tree at `frontend/` with `src/` and `tests/` as clean siblings.
