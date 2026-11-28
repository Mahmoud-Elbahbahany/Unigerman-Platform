# Goldfish Annotated Review Report

**Status**: resolved  
**Target**: `specs/009-partnerships-corporate/plan.md` (`full file`, lines 1..95)  
**Resolution Mode**: Auto Accept  

---

## Prioritized Findings & AI Suggestions

### [Issue ACT-B01] [`egm-implementation-readiness` / `egm-structural`] - Severity: Blocker
* **Affected Scope**: Section 4 (lines 47..95)
* **Discrepancy Description**: Total Omission of Phased Implementation Steps & Verification Checkpoints (Zero-Decision Violation). `plan.md` only contained 95 lines and deferred all work breakdown to `tasks.md`, omitting phased steps, checkpoints, and test assertion details.
* **Rationale**: Under the Implementation Readiness standard, an implementation plan must partition work into incremental phases with explicit stability checkpoints and zero architectural choices left to the implementer.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Essential structural requirement to make `plan.md` self-contained and ready for immediate implementation.
* ***Proposed Edit:***
  * Location: Section 10 (`## Task Decomposition & Implementation Phases`) and Section 11 (`## Test Plan`)
  * Change: Add explicit implementation phases (Phase 1: Setup & Foundational Routing, Phase 2: Blueprint & Audience State, Phase 3: Inquiry Form & Validation, Phase 4: Corporate Services & Fragment Jumps, Phase 5: Verification & Polish) with concrete file operations and stability checkpoints.

---

### [Issue ACT-B02] [`egm-codebase-details` / `egm-zoom-out`] - Severity: Blocker
* **Affected Scope**: Lines 77–79 (`Source Code`)
* **Discrepancy Description**: Translation File Path Collision & Broken i18n Architecture. The plan placed translations under `frontend/src/i18n/locales/en/partnerships.json` instead of existing single-bundle files `frontend/src/locales/{en,ar}/translation.json`.
* **Rationale**: `frontend/src/i18n/index.ts` statically imports single translation files from `../locales/{lang}/translation.json`. Disjoint paths cause missing translation keys and broken client UI.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Adheres to existing codebase conventions and eliminates runtime localization crashes.
* ***Proposed Edit:***
  * Location: Section 4 (Source Code), Section 10 (Phase 1)
  * Change: Retarget dictionary modifications to `frontend/src/locales/en/translation.json` and `frontend/src/locales/ar/translation.json` under `partnerships.*` and `services.*` keys.

---

### [Issue ACT-B03] [`egm-zoom-out` / `egm-codebase-details`] - Severity: Blocker
* **Affected Scope**: Section 4 (lines 67–85)
* **Discrepancy Description**: Missing Navigation Integration (`Header.tsx` & `Footer.tsx`). The plan omitted header modifications, leaving `/partnerships` and `/services` unlinked from platform navigation.
* **Rationale**: Constitution Principle VI mandates accessible, visible navigation; leaving routes orphaned violates User Story 1 and FR-010.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Required for platform discoverability and spec compliance.
* ***Proposed Edit:***
  * Location: Section 4, Section 10 (Phase 1)
  * Change: Add `[Modify] frontend/src/components/layout/Header.tsx` to render localized "Partnerships" link in primary navigation, and update footer navigation if applicable.

---

### [Issue ACT-B04] [`egm-structural` / `egm-zoom-out`] - Severity: Blocker
* **Affected Scope**: Entire FeatureRange (lines 1..46)
* **Discrepancy Description**: Missing Mandatory Specification Sections. `plan.md` omitted `## Problem Statement`, `## Goals & Non-Goals`, `## Alternatives Considered`, and `## Risks & Mitigations`.
* **Rationale**: Violates `feature-spec-standard.md`. An implementation plan must document rejected alternatives and failure mode mitigations.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Establishes complete architectural rationale and risk mitigation boundaries.
* ***Proposed Edit:***
  * Location: Sections 2, 3, 4, 8 of revised `plan.md`
  * Change: Integrate full sections for Problem Statement, Goals & Non-Goals, Alternatives Considered (CMS, dynamic authoring, query parameters), and Risks & Mitigations (CLS, orphaned API calls, reduced motion).

---

### [Issue ACT-B05] [`egm-design` / `egm-implementation-readiness` / `egm-comprehension`] - Severity: Blocker
* **Affected Scope**: Section 1 (Summary, line 9), Section 4 (lines 74, 75)
* **Discrepancy Description**: Unspecified Form Validation Schema, Error Handling Boundary & State Machine.
* **Rationale**: Firing raw `POST /api/v1/leads/` requests against an unbuilt backend causes red console 404/500 errors. Unconstrained form fields risk XSS and schema mismatches.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Enforces Constitution Principle II (Zod validation) and provides resilient client UX without console noise.
* ***Proposed Edit:</a>
  * Location: Section 7 (Architecture), Section 10 (Phase 3)
  * Change: Define Zod schema (`inquirySchema.ts`) with strict field length constraints. In `submitInquiry.ts`, implement a `try...catch` wrapper that catches HTTP failures gracefully, returns `{ ok: false, error: 'RETRY' }`, and transitions `InquiryForm` to a localized retry banner while preserving form values.

---

### [Issue ACT-M01] [`egm-inventive-catalyst` / `egm-design`] - Severity: Major
* **Affected Scope**: Section 1, Section 2 (lines 25, 27)
* **Discrepancy Description**: Cumulative Layout Shift (CLS) on Fragment Anchor Navigation due to Late-Loading Images.
* **Rationale**: Asynchronous image decoding pushes target headings out of view, causing layout reflows and exceeding the 0.05 CLS budget.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Zero-cost compile-time geometry reservation via Tailwind CSS.
* ***Proposed Edit:***
  * Location: Section 7, Section 10 (Phase 4)
  * Change: Enforce `aspect-video sm:aspect-[16/9]` and `min-h-[240px]` on all corporate sector media containers in `ServicesPage.tsx`.

---

### [Issue ACT-M02] [`egm-zoom-out`] - Severity: Major
* **Affected Scope**: Section 4 (lines 71–76)
* **Discrepancy Description**: Premature Feature Directory Fragmentation (`audiences.ts` vs `blueprint.ts`).
* **Rationale**: Separating trivial union types and static school copy into separate files introduces unnecessary mental overhead.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Keeps domain data structures cohesive and maintainable.
* ***Proposed Edit:***
  * Location: Section 4, Section 10 (Phase 2)
  * Change: Consolidate audience union types and school content into `frontend/src/features/partnerships/constants.ts` or `blueprint.ts`.

---

### [Issue ACT-M03] [`egm-zoom-out`] - Severity: Major
* **Affected Scope**: Section 4 (line 68)
* **Discrepancy Description**: Unspecified Route Hierarchy Mounting in `routes/index.tsx`.
* **Rationale**: Ambiguous instructions can lead to improper router nesting outside `LanguageLayout`.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Enforces exact route registration.
* ***Proposed Edit:***
  * Location: Section 7, Section 10 (Phase 1)
  * Change: Explicitly specify `<Route path="partnerships" element={<PartnershipsPage />} />` and `<Route path="services" element={<ServicesPage />} />` inside `<Route path="/:lang" element={<LanguageLayout />}>`.

---

### [Issue ACT-M04] [`egm-structural`] - Severity: Major
* **Affected Scope**: Section 1
* **Discrepancy Description**: Missing Requirement Traceability Table.
* **Rationale**: Upstream specification tokens (`FR-001` through `FR-012`, `BR-006`, `BR-008`, `KPI-004`) were not mapped to implementation files.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Ensures complete verification coverage across all requirements.
* ***Proposed Edit:***
  * Location: Section 12 (Traceability Matrix)
  * Change: Add a requirement traceability matrix mapping all FR tokens to design artifacts and implementation files.

---

### [Issue ACT-M05] [`egm-codebase-details`] - Severity: Major
* **Affected Scope**: Section 4 (lines 67–85)
* **Discrepancy Description**: Missing Operation Identifiers (`[Create]`, `[Modify]`, `[Delete]`).
* **Rationale**: Violates the Implementation Readiness standard's file manifest conventions.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Eliminates ambiguity on whether files are new or modified.
* ***Proposed Edit:***
  * Location: Section 9 (`## Project Structure`)
  * Change: Prefix every file path with `[Create]` or `[Modify]`.

---

### [Issue ACT-M06] [`egm-comprehension` / `egm-codebase-details`] - Severity: Major
* **Affected Scope**: Section 1, Section 2
* **Discrepancy Description**: Unexplained Institutional Acronyms and Guidance Planning Window Semantics.
* **Rationale**: Naive readers and developers cannot verify whether planning window strings meet expectations.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Clarifies domain context and editorial guidelines.
* ***Proposed Edit:***
  * Location: Section 1, Section 7
  * Change: Expand German Faculty accreditation context, list canonical 8-step blueprint titles, and provide bilingual guidance planning window examples.

---

### [Issue ACT-M07] [`egm-style`] - Severity: Major
* **Affected Scope**: Full Document
* **Discrepancy Description**: Passive Voice & Weak Technical Phrasing.
* **Rationale**: Diminishes technical clarity and active engineering ownership.
* ***AI Suggestion:*** PROPOSE FIX
* ***Justification:*** Conforms to EGM Plain-English and active imperative standards.
* ***Proposed Edit:***
  * Location: Full Document
  * Change: Rephrase passive sentences to direct, active technical instructions.

---

### [Issue ACT-N01] [`egm-structural`] - Severity: Nit
* **Affected Scope**: Lines 3–5
* **Discrepancy Description**: Inconsistent Link Formatting in Metadata Header.
* ***AI Suggestion:*** PROPOSE FIX
* ***Proposed Edit:*** Uniform relative markdown links in header.

---

### [Issue ACT-N02] [`egm-codebase-details`] - Severity: Nit
* **Affected Scope**: Lines 49–62
* **Discrepancy Description**: Catalog `contracts/` and `tasks.md` in Documentation Manifest.
* ***AI Suggestion:*** PROPOSE FIX
* ***Proposed Edit:*** Include all spec artifacts in documentation table.

---

### [Issue ACT-N03] [`egm-style`] - Severity: Nit
* **Affected Scope**: Section 1
* **Discrepancy Description**: Replace Unquantified UI Adjectives with Concrete Terms.
* ***AI Suggestion:*** PROPOSE FIX
* ***Proposed Edit:*** Use precise UI component terminology ("collapsible accordion", "subordinate links").
