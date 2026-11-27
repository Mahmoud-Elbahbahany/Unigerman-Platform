# Comprehension Test Report

**Target:** `specs/004-dynamic-cart/plan.md` (FeatureRange: Lines 1-150, DetailedRange: Lines 151-223)

**What this proposes**
The document proposes a client-side shopping cart subsystem for the UniGerman React 19 single-page application, persisting cart state in browser `localStorage` and synchronizing across open browser tabs via DOM storage events. It establishes a deterministic empty cart baseline (`items = []`) for new visitors, interactive quantity steppers (bounded between 1 and 10 units) on product cards and detail pages, an animated header cart badge, and an accessible slide-over drawer. It also introduces an inline order summary on the checkout page (`/en/create-order` and `/ar/create-order`) featuring non-destructive item removal with a 5-second undo toast, with all monetary arithmetic calculated strictly in integer piasters without server persistence or payment gateway integration in this phase.

**How the existing system works, per this document**
According to the document, the legacy platform suffered from two critical conversion bottlenecks: new visitors frequently encountered pre-populated ghost carts containing arbitrary default courses, which degraded customer trust and led to cart abandonment rates of approximately 50%. Additionally, once users navigated to the checkout screen (`/create-order`), the system provided no mechanisms to delete unintended items or modify quantities, forcing users to abandon checkout, re-navigate to catalog pages, and re-enter their details from scratch.

---

### Findings

1. **Severity**: 🟡 Major
   * **Affected Scope**: Section "Ingress & Component Architecture" (Line 104) vs Section "Project Structure" (Line 190)
   * **Discrepancy Description & Rationale**: Inconsistent component naming between architecture and project file tree. Line 104 specifies `frontend/src/components/cart/ToastNotification.tsx` as the component responsible for the "Item Added" and 5s "Undo" banner, whereas the file tree on line 190 names this file `frontend/src/components/cart/ToastContainer.tsx`. A developer building the system would be unclear on the canonical file name. Furthermore, several files introduced in the tree (`cartStorage.ts`, `CartContext.tsx`, `CartDrawerItem.tsx`) are omitted from the Ingress & Component Architecture list.

2. **Severity**: 🟡 Major
   * **Affected Scope**: Lines 9, 16, 17, 128, 146, 147 (`CMP-001`, `BR-002`, `BRL-002`, `KPI-002`, `FR-005`)
   * **Discrepancy Description & Rationale**: Undefined requirement and architectural component codes. The plan references traceability identifiers (`CMP-001`, `BR-002`, `BRL-002`, `KPI-002`, `FR-005`) without defining what these codes signify inline or linking to the parent Business Requirements Document (BRD), Software Requirements Specification (SRS), or architecture catalog where they originate. A new team member lacks context to trace these IDs back to their formal specifications.

3. **Severity**: 🟡 Major
   * **Affected Scope**: Section "Summary" (Lines 9, 23), Section "Constitution Check" (Lines 137-148), and Section "Complexity Tracking" (Line 222)
   * **Discrepancy Description & Rationale**: Unlinked external governance reference to "Platform Constitution v2.0.1". The plan gates its design and trade-offs against Constitution Principles I, II, III, VI, and VII, but never links to or specifies the relative path of the Constitution document. Without a link or repository location, a reader cannot review the exact governing principles or verify compliance criteria independently.

4. **Severity**: 🟢 Nit
   * **Affected Scope**: Section "Constitution Check" (Line 141)
   * **Discrepancy Description & Rationale**: Imprecise currency unit explanation. Line 141 states: `All cart math handled in integer piasters (cents * 100) in cartCurrency.ts`. In Egyptian currency (EGP), 1 Egyptian Pound equals 100 piasters (qirsh). Describing piasters as "(cents * 100)" is confusing and mathematically contradictory (implying cents multiplied by 100, which would yield ten-thousandths of a pound, or confusing US cents with Egyptian piasters). It should read `(EGP * 100)`.

5. **Severity**: 🟢 Nit
   * **Affected Scope**: Section "Goals & Non-Goals" (Lines 46-48) and Section "Project Structure" (Line 217)
   * **Discrepancy Description & Rationale**: Unlinked specification paths. Lines 46-48 reference `specs/007-two-step-checkout-and-order-engine`, `specs/008-paymob-payment-gateway-and-celery-worker`, and `specs/005-student-authentication-and-document-vault`, and line 217 references `003-spa-foundation-i18n`, but none are formatted as clickable Markdown links. Hyperlinking these spec references would allow readers to navigate seamlessly across project dependencies.
