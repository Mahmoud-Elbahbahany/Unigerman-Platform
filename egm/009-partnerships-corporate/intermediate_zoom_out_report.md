# Intermediate Zoom Out Review Report: Institutional Partnerships and Corporate Sectors

**Target Document**: `specs/009-partnerships-corporate/plan.md`  
**Reviewer**: `egm-zoom-out` (Skeptical Architect Persona)  
**Target Scope**: Full Document (`plan.md`, lines 1..95)  
**Standard**: `resources/document_standards/zoom-out-standard.md`  
**Input Artifacts**: `zoom_out_report.md`, `comprehension_report.md`, `critic_report.md`  
**Goldfish Context**: `specs/009-partnerships-corporate/*`, `.specify/memory/constitution.md`

---

## 1. High-Altitude Sanity & Scope Gate

The Intermediate Zoom Out review audits the accumulated findings from the Initial Zoom Out (Stage 5), Comprehension (Stage 6), and Critic (Stage 7) reviews to ensure the design maintains architectural simplicity, prevents scope creep, and avoids introducing speculative complexity.

### Critical Assessment of Proposed Remediations

1. **Rejection of Speculative Mock Servers or Complex Outbox Buffers**:
   - *Critic Finding DC-1 & Catalyst IC-2*: The Critic correctly flagged that firing network requests to a non-existent `/api/v1/leads/` route triggers red browser console errors. However, any proposal to introduce a mock Service Worker, an in-memory client queue, or IndexedDB offline caching is **firmly rejected**.
   - *Architectural Directive*: The client submission helper (`submitInquiry.ts`) must simply catch fetch/axios rejections, return a normalized `{ ok: false, retryable: true }` state to the UI, and allow `InquiryForm.tsx` to display the localized retry banner while retaining form input values in React Hook Form state. Zero new storage abstractions are required.

2. **Ratification of Zero-Cost Layout Stability (CSS Aspect Ratios)**:
   - *Catalyst Finding IC-1*: The proposal to prevent Cumulative Layout Shift (CLS) on the services page by enforcing Tailwind CSS aspect ratios (`aspect-video` / `min-h-[240px]`) on editorial image containers is **accepted**. It solves the anchor jump race condition at compile time with zero runtime JavaScript overhead.

3. **Ratification of Codebase Convention Alignment**:
   - *Zoom Out Finding ZO-1*: The proposal to force new directory paths (`frontend/src/i18n/locales/`) is an unnecessary fragmentation of the codebase. The plan must be updated to place new translation strings directly into `frontend/src/locales/{en,ar}/translation.json` under scoped namespaces (`partnerships: { ... }`, `services: { ... }`), matching the existing Vite/i18next setup in `frontend/src/i18n/index.ts`.

4. **Ratification of Navigation Ingress (`Header.tsx`)**:
   - *Zoom Out Finding ZO-2*: The plan's omission of `Header.tsx` creates an orphaned route structure. Including `frontend/src/components/layout/Header.tsx` to render a localized "Partnerships" link (and secondary "Services" link) is mandatory to satisfy Constitution Principle VI and User Story 1.

---

## 2. Intermediate Zoom Out Review Findings

### Finding ZO-INT-1: Direct Inclusion of Mandatory Structural Sections in `plan.md`
- **Severity**: 🔴 Blocker
- **Affected Scope**: Entire Document (`plan.md`, lines 1..95)
- **Rationale**: The Critic review correctly noted that `plan.md` omits `## Problem Statement`, `## Goals & Non-Goals`, `## Alternatives Considered`, and `## Risks & Mitigations`. While some rationales are noted in `research.md`, leaving them out of `plan.md` forces engineers and AI implementation sessions to hunt across multiple satellite files. Integrating these sections into `plan.md` grounds the implementation without expanding runtime code scope.

### Finding ZO-INT-2: Prevention of Premature Client-Side Route Nesting
- **Severity**: 🟡 Major
- **Affected Scope**: Section 4 (Source Code, line 68)
- **Rationale**: The plan specifies `routes/index.tsx # register partnerships and services`. The plan must ensure that `PartnershipsPage` and `ServicesPage` are mounted directly inside the existing `/:lang` language layout wrapper (`<Route path="/:lang" element={<LanguageLayout />}>`) as sibling route elements (`<Route path="partnerships" element={<PartnershipsPage />} />` and `<Route path="services" element={<ServicesPage />} />`). Any speculative nested routers or separate layout hierarchies must be avoided.

### Finding ZO-INT-3: Elimination of Redundant Feature File Splitting
- **Severity**: 🟢 Nit
- **Affected Scope**: Section 4 (Source Code, lines 71–76)
- **Rationale**: In `frontend/src/features/partnerships/`, maintaining separate files for `audiences.ts` (a 5-line type and label map) and `blueprint.ts` adds unnecessary file proliferation. Merging the static data structures into `frontend/src/features/partnerships/constants.ts` or keeping `blueprint.ts` as the single data definition module simplifies imports and maintainability.
