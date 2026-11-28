# Stage 6: Comprehension Test Report

**Target:** `specs/007-checkout-order-engine/plan.md`  
**Scope:** FeatureRange (lines 1–233) & DetailedRange (lines 234–322)  
**Date:** 2026-11-28  
**Auditor:** Comprehension Goldfish (`egm-comprehension`)

---

### What this proposes
This plan proposes implementing a client-side two-step checkout interface and a secure backend order processing engine. The frontend guides authenticated students and unauthenticated guests through contact and billing address collection while enforcing explicit statutory consent under Egyptian Law 181/2018. On the backend, the server recalculates all line items and order totals directly from PostgreSQL product records inside an atomic transaction, rejecting client-submitted prices and detecting price drift via HTTP 409 Conflict responses. It also generates collision-resistant human-readable order numbers, issues 24-hour stateless HMAC tokens for guest order inspection, and permits authenticated students to self-service cancel unpaid pending orders.

### How the existing system works, per this document
Per the document, the system already has PostgreSQL models and domain entities for `Order` and `OrderItem`, including an `OrderStatus` state machine and staff admin refund service from Feature 06. The frontend currently provides a singleton `cartStore` using React 19's `useSyncExternalStore` and `localStorage`, an `apiClient` fetch wrapper managing CSRF tokens, and a reusable `CheckoutSummary` component displaying itemized EGP totals. Active catalog products are stored in PostgreSQL with `NUMERIC(10, 2)` pricing, but the platform currently lacks checkout forms, order placement endpoints, order number generators, and rate throttling to prevent tampering or database flood attacks.

---

### Prioritized Findings

#### Finding 1: Undefined and Unreferenced `authStore` Dependency - Severity: 🟡 Major
* **Reviewer Lens:** `egm-comprehension`
* **Affected Scope:** Section 9, Task 6 (lines 283, 291)
* **Discrepancy Description & Rationale**: Task 6 instructs the developer to "prefill data from `authStore.user` when student is logged in" and references `user.isAuthenticated === true && user.id === order.user_id`. Unlike `cartStore` (documented with its file path `frontend/src/store/cartStore.ts`), `authStore` is neither defined, linked, nor listed in technical context, project structure, or architecture diagrams. A newcomer reading this plan does not know where `authStore` lives (`frontend/src/store/authStore.ts`), what interface it exposes, or its storage pattern.

#### Finding 2: DRF Default Error Envelope vs Custom Envelope Specification Gap - Severity: 🟡 Major
* **Reviewer Lens:** `egm-comprehension`
* **Affected Scope:** Section 9, Task 4 (lines 265, 271)
* **Discrepancy Description & Rationale**: Task 4 mandates the standard error envelope `{"error": {"code": "...", "message": "...", "details": {...}}}` matching `contracts/checkout-api.yaml`. However, default Django REST Framework views and throttles (such as `AnonRateThrottle` returning HTTP 429) emit `{"detail": "..."}` by default. The document does not clarify whether a global custom exception handler already exists in `backend/` or whether implementing/configuring one is part of Task 4.

#### Finding 3: Component Identifiers `CMP-001`, `CMP-003`, `CMP-004` (Missing `CMP-002`) - Severity: 🟢 Nit
* **Reviewer Lens:** `egm-comprehension`
* **Affected Scope:** Section 1 (line 9)
* **Discrepancy Description & Rationale**: The summary introduces `CMP-001`, `CMP-003`, and `CMP-004` without explaining the acronym or referencing an external architecture specification or traceability matrix. Furthermore, `CMP-002` is omitted without explanation of whether it was assigned to a different feature.

#### Finding 4: Unreferenced Test Suite `i18n-audit.test.ts` - Severity: 🟢 Nit
* **Reviewer Lens:** `egm-comprehension`
* **Affected Scope:** Section 9, Task 6 (line 292)
* **Discrepancy Description & Rationale**: Task 6 mentions synchronizing locale JSON keys "to satisfy `i18n-audit.test.ts`". This test file is not listed under Section 5 ("Testing") or Section 8 ("Project Structure"), leaving its location (`frontend/tests/unit/i18n-audit.test.ts`) unexplained.

#### Finding 5: Payload Field Nesting Ambiguity Across Tasks - Severity: 🟢 Nit
* **Reviewer Lens:** `egm-comprehension`
* **Affected Scope:** Section 9, Task 3 (line 252) vs Task 1 (lines 239–240) & Task 5 (lines 277–278)
* **Discrepancy Description & Rationale**: Task 3 mentions nested parameters (`contact`, `billing_address`, `items`), while Task 1 and Task 4 mention flattened model/serializer fields (`customer_first_name`, `billing_address`), and Task 5 groups them by wizard steps. An explicit reference to the exact request body structure in `contracts/checkout-api.yaml` avoids ambiguity.
