# Implementation Readiness Report: Institutional Partnerships and Corporate Sectors

**Target Document**: `specs/009-partnerships-corporate/plan.md` (DetailedRange: lines 47..95)  
**Standard**: `resources/document_standards/implementation-readiness-standard.md`  
**Reviewers**: `egm-implementation-readiness` (Implementation Readiness Lead), `egm-codebase-details` (Codebase Quality Auditor), `egm-style` (Technical Copy Editor)  
**Goldfish Context**: `specs/009-partnerships-corporate/*`, `.specify/memory/constitution.md`

---

## 1. Implementation Readiness Lead Findings (`egm-implementation-readiness`)

### Finding IR-1: Total Omission of Phased Implementation Steps & Verification Checkpoints (Zero-Decision Violation)
- **Severity**: 🔴 Blocker
- **Affected Scope**: Entire DetailedRange (lines 47..95)
- **Rationale**: Under `resources/document_standards/implementation-readiness-standard.md`, an implementation plan must partition the work into logical, incremental phases with explicit stability checkpoints and zero design choices left to the implementer. Lines 47..95 contain only a static file tree (`## Project Structure`), a two-line complexity note, and a forward reference (`## Phase 0 and Phase 1`). `plan.md` itself completely lacks Section 10 (`## Task Decomposition & Implementation Phases`), deferring all execution to `tasks.md`. An engineer or AI session reading `plan.md` alone has no step-by-step instructions for data structures, component hierarchies, form validation, or route registration. `plan.md` must incorporate the structured phased execution breakdown directly.

### Finding IR-2: Unspecified Form Validation and State Transitions
- **Severity**: 🔴 Blocker
- **Affected Scope**: Section 4 (Source Code, line 74 `InquiryForm.tsx`, line 75 `submitInquiry.ts`)
- **Rationale**: The plan mentions `InquiryForm.tsx` but does not define:
  1. The form library and validation schema (Constitution Principle II mandates React Hook Form with Zod validation).
  2. The exact field validation constraints (e.g. required string lengths, email/phone format if collected, maximum character limits).
  3. The exact UI state transitions: how the form transitions between `editing` → `submitting` (disabled submit button with spinner) → `rejected/retry` (error banner displayed, form inputs preserved) or `accepted` (success banner).
  Leaving these decisions to the developer violates the Zero-Decision Rule.

### Finding IR-3: Missing Test Plan Detailing Concrete Test Scenarios & Assertions
- **Severity**: 🟡 Major
- **Affected Scope**: Section 4 (Source Code, lines 81–85)
- **Rationale**: The plan lists three test files (`partnerships-audience.test.ts`, `partnerships-blueprint.test.ts`, `services-fragments.test.ts`) but provides zero test specifications, test cases, or expected assertions within `plan.md`. The plan must explicitly detail the test cases for each file (e.g. initial audience state, memory switch latency assertion, 8-step array verification, RTL direction checks, hash fragment resolution, and reduced-motion event handling).

---

## 2. Codebase Details Auditor Findings (`egm-codebase-details`)

### Finding CD-1: Translation File Path Collision & Broken i18n Architecture
- **Severity**: 🔴 Blocker
- **Affected Scope**: Lines 77–79 (`frontend/src/i18n/locales/en/partnerships.json`, `frontend/src/i18n/locales/ar/partnerships.json`, `frontend/src/i18n/locales/{en,ar}/services.json`)
- **Rationale**: In the live repository, localization files are located strictly in:
  - `frontend/src/locales/en/translation.json`
  - `frontend/src/locales/ar/translation.json`
  The directory `frontend/src/i18n/locales/` does not exist. Furthermore, `frontend/src/i18n/index.ts` statically imports `enTranslation` and `arTranslation` from `../locales/{lang}/translation.json` and registers them under a single default `translation` namespace. Creating separate JSON files under `frontend/src/i18n/locales/` without modifying `i18n/index.ts` will result in missing translation keys and broken UI text. The plan must specify adding keys directly to `frontend/src/locales/{en,ar}/translation.json` or explicitly modifying `frontend/src/i18n/index.ts` to load namespaces.

### Finding CD-2: Missing Ingress File Modifications (`Header.tsx` & `App.tsx`)
- **Severity**: 🔴 Blocker
- **Affected Scope**: Lines 67–85 (`Source Code`)
- **Rationale**: For the new `/partnerships` and `/services` routes to be discoverable and compliant with Constitution Principle VI, navigation links must be added to the platform header. In the existing codebase, navigation links are defined in `frontend/src/components/layout/Header.tsx` (lines 46–52). Omitting `frontend/src/components/layout/Header.tsx` from the file list means no navigation triggers will be created.

### Finding CD-3: Missing Operation Identifiers on File Paths
- **Severity**: 🟡 Major
- **Affected Scope**: Lines 67–85 (`Source Code`)
- **Rationale**: Per the Implementation Readiness standard, every file listed in the project structure must be prefixed with an unambiguous operation tag: `[Create]`, `[Modify]`, or `[Delete]`. The current plan uses informal inline comments (e.g., `# register partnerships and services`) without explicit tags.

### Finding CD-4: Omission of `contracts/` and `tasks.md` from Documentation Manifest
- **Severity**: 🟢 Nit
- **Affected Scope**: Lines 49–62 (`Documentation (this feature)`)
- **Rationale**: Line 61 states `tasks.md # created by /speckit-tasks, not this command`. Because `tasks.md` has already been generated in `specs/009-partnerships-corporate/tasks.md`, it is a permanent documentation artifact and must be cataloged without disclaimer notes.

---

## 3. Style & Editorial Findings (`egm-style`)

### Finding SY-DET-1: Ambiguous Implementation Directives in Structure Notes
- **Severity**: 🟡 Major
- **Affected Scope**: Line 87 ("Backend work waits for the shared lead feature that will accept contracts/partnership-inquiry.json.")
- **Rationale**: The phrase "Backend work waits" is passive and vague. State explicitly: "No backend code changes or migrations are included in this feature; inquiry submission dispatches an HTTP POST request to the future lead endpoint and gracefully handles non-200 responses on the client."

### Finding SY-DET-2: Vague Milestone Phrasing in Blueprint Descriptions
- **Severity**: 🟢 Nit
- **Affected Scope**: Line 73 (`features/partnerships/blueprint.ts`)
- **Rationale**: The plan references "eight ordered steps" without listing their exact identifiers and names. The plan must list the canonical titles (Steps 1–8) directly so implementers do not invent ad-hoc step names.
