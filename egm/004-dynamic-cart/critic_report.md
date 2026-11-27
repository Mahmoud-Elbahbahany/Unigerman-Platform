# Critic Review Report (Stage 7)

**Target:** `specs/004-dynamic-cart/plan.md` (FeatureRange: Lines 1–150)  
**Standards:** `resources/document_standards/feature-spec-standard.md` & Style Guidelines  
**Reviewers:** `egm-design` (Design Critic), `egm-structural` (Structural Validator), `egm-style` (Style Copy Editor)

---

## Reviewer Status

| Reviewer | Status |
|---|---|
| `egm-design` | completed |
| `egm-structural` | completed |
| `egm-style` | completed |

---

## Prioritized Findings (Blockers -> Major -> Nits)

### 1. Missing Mandatory Sections: `Alternatives Considered` and `Risks & Limits` - Severity: 🔴 Blocker
* **Reviewer Lens:** `egm-design`, `egm-structural`
* **Affected Scope:** Document Root / Lines 1–150
* **Discrepancy Description**: Direct violation of the **Alternatives Rule** and **Risks & Limits** clauses of `feature-spec-standard.md`. Lines 1–150 propose a single implementation blueprint without documenting rejected alternatives or analyzing architectural failure modes. While `research.md` contains historical notes, `plan.md` itself does not include or cross-reference an `## Alternatives Considered` section or a `## Risks & Limits` / `## Risks & Mitigations` section.
* **Rationale & Recommendation**: Add explicit `## Alternatives Considered` (e.g. `useSyncExternalStore` vs Zustand, `storage` event vs `BroadcastChannel`, 5s undo toast vs modal confirmation) and `## Risks & Mitigations` sections directly into `plan.md` to document trade-offs and operational safeguards before implementation begins.

### 2. Multi-Tab Concurrency & Lost Update Anomaly during 5-Second Undo - Severity: 🟡 Major
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** Lines 54–87 (Proposed Architecture) & Lines 93–96 (Store Synchronization)
* **Discrepancy Description**: In the proposed architecture, mutations write the full serialized cart array to `localStorage.setItem('unigerman_cart_v1', ...)`. Per `data-model.md`, `undoItem` is an in-memory buffer held exclusively in the originating tab (Tab A). If Tab A deletes Item X, a 5-second Undo toast appears in Tab A. If the user switches to Tab B and adds Item Y, Tab B writes `[Item Y]` to `localStorage`. If the user returns to Tab A and clicks "Undo" at $t = 4.5\text{s}$, Tab A restores Item X using its local snapshot. If Tab A blindly serializes its restored array back to `localStorage`, Tab B's concurrent addition (Item Y) is silently overwritten and permanently lost (classic last-write-wins anomaly).
* **Rationale & Recommendation**: Document a deterministic multi-tab conflict reconciliation strategy in `plan.md`: when `restoreItem` is invoked, the store must re-read the latest `localStorage` state first, verify that the item does not already exist, and append/insert the restored item into the fresh array rather than writing a stale snapshot.

### 3. Unauthenticated Client-Side Price Tampering Trust Boundary - Severity: 🟡 Major
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** Lines 93–96 & 143–144 (Storage Adapter & Security Boundaries)
* **Discrepancy Description**: Line 143 specifies that `unitPriceEgp` is stored directly in `localStorage` under `unigerman_cart_v1`, capturing the price at the time the item was added. Because `localStorage` is unauthenticated and accessible via DevTools or client scripts, prices can be modified by the client. While Step 04 is a client-only cart, `plan.md` does not document the mandatory trust boundary for the upcoming checkout/order creation engine (Step 07).
* **Rationale & Recommendation**: Explicitly document this architectural constraint in `plan.md`: client-stored `unitPriceEgp` is strictly an untrusted UI presentation value. Mandate that subsequent backend order creation (Step 07) authoritatively re-validates and re-fetches product prices from the database, treating client-persisted prices as untrusted display hints.

### 4. Unmitigated `localStorage` Storage Exceptions (`QuotaExceededError` / `SecurityError`) - Severity: 🟡 Major
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** Lines 93–96 (Ingress & Component Architecture: `cartStorage.ts`)
* **Discrepancy Description**: The architecture assumes `localStorage.setItem` always succeeds. However, in private browsing modes (certain iOS WebKit / Safari configurations), environments with disabled local storage, or when browser quotas are exceeded, `localStorage.setItem` throws a fatal `DOMException`. Calling it without an abstraction layer with fallback guarantees will cause UI crashes, violating `SC-007`.
* **Rationale & Recommendation**: Require `cartStorage.ts` to wrap all `localStorage` access in defensive try/catch blocks. If storage access fails or is blocked by the browser, the store must transparently degrade to an in-memory session fallback so that the user can still interact with the cart during their active session.

### 5. Hyperbole, Promotional Buzzwords & Subjective Claims - Severity: 🟡 Major
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** Lines 9, 21, 22, 36, 37
* **Discrepancy Description**: Buzzwords such as "instant", "seamless", "intuitive", and "non-intrusive" obscure precise engineering behavior. In an engineering plan, cross-tab synchronization is bounded by an empirical latency threshold (`< 50ms`), not "instant". UI state switches are conditional rendering branches, not "seamless transitions". "Intuitive" and "non-intrusive" represent subjective user sentiment rather than measurable functional requirements.
* **Rationale & Recommendation**: Replace with dry, factual technical phrasing: "latency < 50ms", "conditional state transitions between 'Enroll Now' CTA and `- [quantity] +` stepper", "transient 'Item Added' toast banner", "stepper bounded between 1 and 10 units".

### 6. Emotive Problem Narrative & Uncalibrated Guarantees - Severity: 🟡 Major
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** Lines 15–16, 20, 34
* **Discrepancy Description**: Phrases like "severely harmed conversion" and "eroding customer trust" editorialize customer psychology without empirical evidence. Absolute claims ("strictly guaranteeing", "100% deterministic", "fail-safe fallback") overstate what client-side execution can guarantee when dealing with external browser storage APIs.
* **Rationale & Recommendation**: Calibrate statements: "The legacy platform exhibited two functional defects associated with a baseline ~50% cart abandonment rate (`KPI-002`)", and "Session initialization defaulting to `items = []` with schema validation fallback upon corrupted storage payloads."

### 7. Inconsistent Cross-Reference Links - Severity: 🟢 Nit
* **Reviewer Lens:** `egm-structural`
* **Affected Scope:** Lines 46-48 (`### Non-Goals`)
* **Discrepancy Description**: Related specification paths (`specs/007-two-step-checkout-and-order-engine`, `specs/008-paymob-payment-gateway-and-celery-worker`, `specs/005-student-authentication-and-document-vault`) are formatted as raw text rather than active relative markdown links, unlike line 3 (`[spec.md](spec.md)`).
* **Rationale & Recommendation**: Format as active relative markdown links.

### 8. LaTeX Math Syntax in Standard Markdown - Severity: 🟢 Nit
* **Reviewer Lens:** `egm-structural`
* **Affected Scope:** Lines 36, 130, 144
* **Discrepancy Description**: The document uses LaTeX syntax `$\ge 44\text{px}$` for touch target descriptions. In standard GFM renderers without KaTeX extensions, this displays raw syntax.
* **Rationale & Recommendation**: Use standard Unicode (`≥ 44px`) for cross-platform presentation.

### 9. Wordiness & Redundant Intensifiers - Severity: 🟢 Nit
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** Lines 9, 23, 34, 130
* **Discrepancy Description**: "100% exact" and "strictly avoiding" are redundant intensifiers. Scaled integer arithmetic inherently eliminates floating-point roundoff; adding intensifiers is superfluous. "fail-safe fallback" stacks synonyms.
* **Rationale & Recommendation**: Streamline phrasing to "Integer piaster arithmetic eliminating floating-point rounding errors", and "schema validation fallback".

### 10. Uncalibrated SLA for Background Mobile Tabs - Severity: 🟢 Nit
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** Line 21 & Line 129
* **Discrepancy Description**: Claiming an unconditional `< 50ms` SLA across all devices and tab states ignores that background mobile tabs undergo process freezing and throttling.
* **Rationale & Recommendation**: Refine SLA to clarify: "Cross-tab synchronization occurs in < 50ms for active foreground tabs; background tabs synchronize upon reactivation/focus."
