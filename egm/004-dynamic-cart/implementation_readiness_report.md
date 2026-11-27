# Implementation Readiness Report (Stage 9)

**Target:** `specs/004-dynamic-cart/plan.md` (DetailedRange: Lines 151–223)  
**Standard:** `resources/document_standards/implementation-readiness-standard.md`  
**Reviewers:** `egm-implementation-readiness` (Implementation Readiness Lead), `egm-codebase-details` (Codebase Quality Auditor), `egm-style` (Style Copy Editor)

---

## Reviewer Status

| Reviewer | Status |
|---|---|
| `egm-implementation-readiness` | completed |
| `egm-codebase-details` | completed |
| `egm-style` | completed |

---

## Prioritized Findings (Blockers -> Major -> Nits)

### 1. Contradiction of Catalog Product Identifier Type (UUID String vs. Integer) - Severity: 🔴 Blocker
* **Reviewer Lens:** `egm-codebase-details`
* **Affected Scope:** Line 177 (`cart.ts`), `contracts/cart-store-contract.json` (Lines 34–50), `contracts/cart-storage-schema.json` (Lines 16–19), and `data-model.md` (Lines 14–15)
* **Discrepancy Description**: The plan and underlying contracts specify `productId` as an integer (`productId: number;`, JSON schema `type: "integer"`, with `data-model.md` stating `Unique numeric identifier matching the backend catalog product ID`). However, in the actual codebase:
  - `backend/catalog/infrastructure/models.py` defines `Product.id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)`.
  - `frontend/src/types/catalog.ts` defines `Product.id: string; // UUID string`.
* **Rationale & Guidance**: Passing existing catalog products (`Product.id`) into `addItem(product)` or persisting them to `localStorage` will fail TypeScript compilation (`string` not assignable to `number`) and trigger corrupt-storage validation resets at runtime. The plan, contracts, and data-model must be corrected to define `productId: string` (UUID string).

### 2. False Statement Regarding Current State of `ProductCard.tsx` - Severity: 🔴 Blocker
* **Reviewer Lens:** `egm-codebase-details`
* **Affected Scope:** Line 193 (`ProductCard.tsx`)
* **Discrepancy Description**: The plan states that `frontend/src/components/catalog/ProductCard.tsx` is `Updated: integrates QuantityStepper replacing "Enroll Now"`. In the actual codebase (`ProductCard.tsx` lines 94–100), there is no "Enroll Now" button or string; the card currently renders a navigation link `<Link to={detailUrl}>{t('catalog.viewDetails')}</Link>` ("View Details").
* **Rationale & Guidance**: Describing non-existent current state misleads implementers on whether to replace the detail link, insert an additional action button, or modify existing navigation. Clarify exact UI layout changes in `ProductCard.tsx` (e.g. adding the stepper/enroll action alongside or below the details link).

### 3. Omission of Root App / Provider Mounting Scope (`App.tsx`) - Severity: 🔴 Blocker
* **Reviewer Lens:** `egm-implementation-readiness`, `egm-codebase-details`
* **Affected Scope:** Lines 174–215 (`Source Code Changes & Additions`) & Task T009
* **Discrepancy Description**: Task T009 mandates "bootstrapping the provider in frontend/src/App.tsx". For any component to access cart state, `CartProvider` (if using React Context) or the top-level Toast mount must be placed in `frontend/src/App.tsx` or `LanguageLayout`. However, `frontend/src/App.tsx` is omitted from the file tree in lines 174–215. If following Zoom Out's recommendation (eliminating `CartContext`), mounting the toast/undo container still requires defining its insertion point.
* **Rationale & Guidance**: Add `frontend/src/App.tsx` (or `frontend/src/routes/index.tsx`) to the file change list with exact integration instructions.

### 4. Missing Component: `EmptyCartView.tsx` from Project Structure - Severity: 🟡 Major
* **Reviewer Lens:** `egm-implementation-readiness`
* **Affected Scope:** Lines 185–191 vs Task T012
* **Discrepancy Description**: Task T012 explicitly specifies creating `frontend/src/components/cart/EmptyCartView.tsx` with a localized "Browse Catalog" CTA, reused across `CartDrawer.tsx` and `CheckoutPage.tsx`. However, `EmptyCartView.tsx` is omitted from the Project Structure tree in lines 185–191.
* **Rationale & Guidance**: Explicitly add `frontend/src/components/cart/EmptyCartView.tsx` under `components/cart/` in the project tree.

### 5. Missing File Operation Identifiers (`Create`, `Modify`, `Delete`) - Severity: 🟡 Major
* **Reviewer Lens:** `egm-codebase-details`
* **Affected Scope:** Lines 173–215
* **Discrepancy Description**: Per the Implementation Readiness standard, file trees under project structure must explicitly mark every file entry with an unambiguous operation tag (`[Create]`, `[Modify]`, or `[Delete]`). In the current plan, only a few files include informal annotations like `# Updated:` or `# New:`, while utilities, stores, and test files omit the operation prefix.
* **Rationale & Guidance**: Add standard operation tags (`[Create]`, `[Modify]`) to every entry in the file tree.

### 6. Uncalibrated Hedging and Scope Truncation in Complexity Tracking - Severity: 🟡 Major
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** Line 223 (`## Complexity Tracking`)
* **Discrepancy Description**: "Constitution Check has zero unjustified violations" introduces speculative hedging, falsely implying justifiable violations were tolerated when all checks passed unconditionally. Additionally, "conforms strictly to Constitution Principles I, II, and VI" truncates scope, omitting Principles III, VII, and rules BRL-002 and FR-005.
* **Rationale & Guidance**: Calibrate line 223 to: "Constitution check passed with zero violations. All design choices conform to verified constitutional principles."

### 7. Component Naming Inconsistency (`ToastNotification.tsx` vs. `ToastContainer.tsx`) - Severity: 🟢 Nit
* **Reviewer Lens:** `egm-codebase-details`, `egm-implementation-readiness`
* **Affected Scope:** Line 104 vs Line 190
* **Discrepancy Description**: Line 104 names the component `ToastNotification.tsx` while line 190 names it `ToastContainer.tsx`.
* **Rationale & Guidance**: Standardize canonical file name across all sections.

### 8. Test File Inventory Incomplete Relative to Tasks and Quickstart - Severity: 🟢 Nit
* **Reviewer Lens:** `egm-implementation-readiness`
* **Affected Scope:** Lines 204–215 vs `tasks.md` and `quickstart.md`
* **Discrepancy Description**: The project tree lists 8 test files, but misses `frontend/tests/components/EmptyCart.test.tsx` (Task T011), `frontend/tests/unit/i18n-audit.test.ts` (Task T025), and `frontend/tests/e2e/cart-mobile-375px.spec.ts` (Task T026).
* **Rationale & Guidance**: Align test directory listing in lines 204–215 with all planned test files.

### 9. Editorial Fluff and Temporal Inconsistency - Severity: 🟢 Nit
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** Lines 168, 186, 190, 217
* **Discrepancy Description**: Line 168 says `# Phase 2 output (to be generated by /speckit-tasks)`, which is stale now that `tasks.md` exists. Line 217 uses subjective praise ("cleanly separated modular components"). Lines 186 and 190 use uncalibrated adjectives ("Interactive", "Accessible").
* **Rationale & Guidance**: Update stale placeholder to `# Phase 2 implementation task breakdown`, strip subjective adjectives, and keep descriptions factual.
