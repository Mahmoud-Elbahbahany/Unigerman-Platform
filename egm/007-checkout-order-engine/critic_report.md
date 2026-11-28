# Stage 7: Critic Review Report

**Target:** `specs/007-checkout-order-engine/plan.md`  
**Scope:** FeatureRange (lines 1–233)  
**Date:** 2026-11-28  

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-design` | completed |
| `egm-structural` | completed |
| `egm-style` | completed |

---

## Prioritized Findings (Blockers -> Major -> Nits)

### 1. Blocker Findings

#### Finding 1.1: Spec & Contract Divergence on Price Recalculation (`client_expected_total` & HTTP 409) - Severity: 🔴 Blocker
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** Section 1 (lines 15–16), Section 3.1 (line 33), Section 4 (line 54), Section 7 (line 140)
* **Discrepancy Description**: `plan.md` specifies that the client submits `client_expected_total` and the backend aborts with HTTP 409 Conflict (`PRICE_CHANGED`) if prices differ. This directly contradicts:
  1. `spec.md` Clarification 25 & Acceptance Scenario 2: *"Recalculate at the current PostgreSQL database price and complete the order, returning the updated total in the 201 Created response."*
  2. `research.md` Section 1.1: Client price sending was explicitly rejected because *"it exposes internal comparison logic and introduces client float vs server Decimal rounding discrepancies."*
  3. `contracts/checkout-api.yaml`: `CheckoutRequest` defines no expected total field, and `/checkout/` defines no HTTP 409 response.
* **Rationale & Recommendation**: Strip `client_expected_total` and HTTP 409 Conflict from `plan.md`. Adhere to the ratified specification and OpenAPI contract: calculate authoritatively from PostgreSQL `NUMERIC(10, 2)` inside `transaction.atomic()`, commit, and return HTTP 201 Created with the recalculated total.

---

### 2. Major Findings

#### Finding 2.1: Response Payload Key Mismatch for Guest Token (`guestAccessToken` vs `guestOrderToken`) - Severity: 🟡 Major
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** Section 1 (line 17), Section 3.1 (line 36), Section 7 (line 152)
* **Discrepancy Description**: `plan.md` states the server returns the signed token in the `guestAccessToken` field, whereas `contracts/checkout-api.yaml` (lines 238–242) and `data-model.md §4.1` define it as `guestOrderToken`. If client and server follow different names, the frontend will fail to retrieve the guest token.
* **Rationale & Recommendation**: Standardize the token response property name to `guestOrderToken` across `plan.md` to achieve 100% parity with `contracts/checkout-api.yaml`.

#### Finding 2.2: Component Identifier Collision with Constitution (`CMP-004`) - Severity: 🟡 Major
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** Section 1 (line 9)
* **Discrepancy Description**: Section 1 assigns `CMP-004` to "Order Query & Lifecycle Subsystem". In `.specify/memory/constitution.md` (lines 59–65), `CMP-004` is permanently assigned to PostgreSQL Persistence, while the Order & Payment Engine is `CMP-003`. Re-assigning `CMP-004` creates an architectural conflict with the constitution.
* **Rationale & Recommendation**: Remove `CMP-004` from Section 1. Reference `CMP-003` for the backend order subsystem.

#### Finding 2.3: Displacement of Mandatory "Risks & Mitigations" Section Outside Feature Range - Severity: 🟡 Major
* **Reviewer Lens:** `egm-structural`, `egm-design`
* **Affected Scope:** TargetScope FeatureRange (lines 1–233) vs Section 10 (lines 312–322)
* **Discrepancy Description**: The Feature Specification Standard mandates that risk assessment and operational boundaries form part of the high-level specification. In `plan.md`, this section is displaced to Section 10 after implementation tasks, falling outside the feature specification range.
* **Rationale & Recommendation**: Move Risk Assessment & Mitigations before Implementation Tasks so operational boundaries (rate limits, collision retries, error handling) are part of the core architectural specification.

#### Finding 2.4: Unmitigated Mobile CGNAT & Proxy IP Throttling Bottleneck - Severity: 🟡 Major
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** Section 3.1 (line 38), Section 5 (line 75), Section 7 (lines 114, 142)
* **Discrepancy Description**: Egyptian mobile networks (Vodafone, Orange, Etisalat, WE) multiplex users behind large Carrier-Grade NAT (CGNAT) IPs. A rigid IP throttle of 5 checkouts/min will falsely throttle legitimate guests sharing carrier IPs. Furthermore, behind Nginx, DRF will throttle the Nginx proxy IP globally if `X-Forwarded-For` is not configured.
* **Rationale & Recommendation**: Specify Nginx proxy header forwarding (`X-Forwarded-For` / `SECURE_PROXY_SSL_HEADER`) and calibrate throttle documentation to note carrier CGNAT mitigation strategies.

#### Finding 2.5: Uncalibrated Hyperbole and Capability Claims in Section 4 - Severity: 🟡 Major
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** Section 4 (Alternatives Considered, lines 54, 56, 57)
* **Discrepancy Description**: Claims that DRF throttling "eliminates flood attacks" with "zero infrastructure overhead", that expected total verification "guarantees exact consent", and that educational traffic "does not experience flash-sale inventory surges" are uncalibrated and informal.
* **Rationale & Recommendation**: `CALIBRATE` phrasing to objective, factual engineering rationale:
  - Line 54: *"Comparing client expectations against recalculated totals verifies consistency; however, per spec.md Q25, re-evaluating and completing at current catalog rates is the ratified contract."*
  - Line 56: *"Projected checkout volume does not require asynchronous queue processing. A synchronous database transaction avoids distributed state reconciliation complexity."*
  - Line 57: *"DRF's AnonRateThrottle limits unauthenticated checkout requests to 5/minute per IP at the view boundary using the existing cache backend."*

---

### 3. Nit Findings

#### Finding 3.1: Tree Formatting Inconsistency for Frontend Tests - Severity: 🟢 Nit
* **Reviewer Lens:** `egm-structural`, `egm-style`
* **Affected Scope:** Section 8.2 (lines 209–230)
* **Discrepancy Description**: `frontend/src/` header uses `└── ../tests/unit/` to capture tests.
* **Rationale & Recommendation**: Anchor root tree at `frontend/` with `src/` and `tests/` as sibling directories.

#### Finding 3.2: Formatting Asymmetry in Constitution Table - Severity: 🟢 Nit
* **Reviewer Lens:** `egm-structural`
* **Affected Scope:** Section 6 (line 91)
* **Discrepancy Description**: Missing whitespace padding around pipe in Principle VII row.
* **Rationale & Recommendation**: Standardize whitespace padding across table rows.

#### Finding 3.3: Style Calibrations ("Wizard" -> "Flow", Non-Goals Framing) - Severity: 🟢 Nit
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** Section 1 (line 15), Section 3.1 (lines 34, 37), Section 3.2 (line 45), Section 5 (line 75)
* **Discrepancy Description**: Conversational terminology ("Wizard", "strictly", "self-service", "zero JS floating-point arithmetic").
* **Rationale & Recommendation**: Replace with direct technical terms: "Two-Step Checkout Flow", "no client-side floating-point currency arithmetic".
