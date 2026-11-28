# Consolidated Review Report: Institutional Partnerships and Corporate Sectors

**Target Document**: `specs/009-partnerships-corporate/plan.md`  
**Execution Preset**: Consolidated Report with all Review Rubrics (Uninterrupted Full Flow)  
**Output Directory**: `egm/009-partnerships-corporate/`  
**Stages Executed**:
1. Stage 5: Initial Zoom Out Review (`zoom_out_report.md`)
2. Stage 6: Comprehension Test (`comprehension_report.md`)
3. Stage 7: Critic Review (`critic_report.md`)
4. Stage 8: Intermediate Zoom Out Review (`intermediate_zoom_out_report.md`)
5. Stage 9: Implementation Readiness Test (`implementation_readiness_report.md`)

**Overall Status**: 🔴 **CHANGES REQUIRED (REVISE BEFORE IMPLEMENTATION)**  
**Finding Totals**: 5 Blockers | 7 Majors | 3 Nits (Consolidated from 24 Raw Findings)

---

## 1. Executive Summary

The Goldfish Review Swarm conducted an exhaustive, multi-perspective adversarial review of `specs/009-partnerships-corporate/plan.md` across 5 sequential stages.

The underlying functional direction—creating bilingual public pages for institutional academic partnerships (`/partnerships`) and secondary corporate sectors (`/services`) using static dictionaries and client-side memory state without introducing unnecessary databases or microservices—conforms directly to the project's constitutional principles (Principles I, II, and VI).

However, the uninterrupted 5-stage audit revealed **5 Critical Blockers** and several **Major** issues that must be remediated in `plan.md` before proceeding to code execution:
1. **Broken i18n Architecture**: The plan directs translation strings to a non-existent directory (`frontend/src/i18n/locales/`), colliding with the established single-namespace architecture in `frontend/src/locales/{en,ar}/translation.json` and causing missing translation errors at runtime.
2. **Missing Navigation Ingress**: The plan omits `frontend/src/components/layout/Header.tsx` from its file changes, rendering the new pages inaccessible from the platform's primary navigation header.
3. **Missing Phased Implementation & Verification Checkpoints**: The plan contains only 95 lines and defers all implementation tasks to satellite files, violating the Zero-Decision Rule and omitting step-by-step phased execution instructions.
4. **Missing Mandatory Specification Sections**: The plan omits mandatory sections required by the Feature Specification Standard: `## Problem Statement`, `## Goals & Non-Goals`, `## Alternatives Considered`, and `## Risks & Mitigations`.
5. **Unspecified Form Validation & Network Rejection**: The inquiry form lacks an explicit Zod validation schema and fails to define client-side error boundaries for handling the unbuilt `/api/v1/leads/` route, risking unhandled console rejections and spamming retry loops.

---

## 2. Traceability Matrix

| Consolidated ID | Priority | Category | Raw Finding References | Summary of Core Remediation |
| :--- | :--- | :--- | :--- | :--- |
| **ACT-B01** | 🔴 Blocker | Readiness | IR-1, IR-3 | Incorporate phased implementation breakdown (Phases 1–5), verification checkpoints, and explicit test suite assertions directly into `plan.md`. |
| **ACT-B02** | 🔴 Blocker | Architecture | ZO-1, CD-1 | Align translation paths with codebase convention: add keys directly to `frontend/src/locales/{en,ar}/translation.json` under `partnerships` and `services` namespaces. |
| **ACT-B03** | 🔴 Blocker | Ingress | ZO-2, CD-2 | Add `frontend/src/components/layout/Header.tsx` to `Source Code Changes` to mount localized navigation links for Partnerships and Services. |
| **ACT-B04** | 🔴 Blocker | Governance | ST-1, ZO-INT-1 | Integrate mandatory standard sections: `## Problem Statement`, `## Goals & Non-Goals`, `## Alternatives Considered`, and `## Risks & Mitigations`. |
| **ACT-B05** | 🔴 Blocker | Form / Error | IR-2, DC-1, DC-3, ZO-4, Comp-3 | Define Zod validation schema, max string limits, and a graceful client error-handling wrapper in `submitInquiry.ts` returning `{ ok: false, retryable: true }`. |
| **ACT-M01** | 🟡 Major | Layout / CLS | IC-1, DC-2, Comp-4 | Enforce Tailwind CSS aspect ratio reservations (`aspect-video` / `min-h-[240px]`) on media containers to prevent layout shifts during fragment jumps. |
| **ACT-M02** | 🟡 Major | Architecture | ZO-3, ZO-INT-3 | Co-locate audience state and blueprint definitions into `blueprint.ts` or a unified constants module to avoid excessive micro-files. |
| **ACT-M03** | 🟡 Major | Routing | ZO-INT-2 | Specify explicit mounting of `partnerships` and `services` routes inside the existing `/:lang` route tree in `frontend/src/routes/index.tsx`. |
| **ACT-M04** | 🟡 Major | Traceability | ST-2 | Add explicit requirement traceability mapping `FR-001` through `FR-012`, `BR-006`, `BR-008`, and `KPI-004`. |
| **ACT-M05** | 🟡 Major | Operations | CD-3 | Prefix every file entry in `Source Code` with unambiguous operation tags: `[Create]`, `[Modify]`, or `[Delete]`. |
| **ACT-M06** | 🟡 Major | Clarity | Comp-1, Comp-2, SY-DET-2 | Define German Faculty accreditation, expand acronyms, list canonical 8-step blueprint titles, and clarify guidance planning window semantics. |
| **ACT-M07** | 🟡 Major | Style / Tone | SY-1, SY-DET-1 | Replace passive phrasing with active, imperative technical directives throughout the plan. |
| **ACT-N01** | 🟢 Nit | Formatting | ST-3 | Normalize metadata links in document header to uniform relative markdown references. |
| **ACT-N02** | 🟢 Nit | Manifest | CD-4 | Formally catalog `specs/009-partnerships-corporate/tasks.md` and `contracts/` in the documentation manifest. |
| **ACT-N03** | 🟢 Nit | Editorial | SY-2 | Replace ambiguous adjectives ("expandable deliverables", "secondary") with concrete UI terminology. |

---

## 3. Prioritized Action Items

### 3.1 🔴 Blockers (Must Fix Immediately)

1. **[ACT-B01] Incorporate Phased Implementation Breakdown & Verification Checkpoints**
   - **File**: `specs/009-partnerships-corporate/plan.md`
   - **Fix**: Add a dedicated Section 10 (`## Task Decomposition & Implementation Phases`) to `plan.md` defining:
     - **Phase 1: Setup & Foundational Routing**: Register routes in `routes/index.tsx`, update `Header.tsx`, add translation keys in `frontend/src/locales/{en,ar}/translation.json`.
     - **Phase 2: Blueprint & Audience State (US1 & US2)**: Implement `features/partnerships/blueprint.ts`, `PartnershipsPage.tsx`, and audience tab switching.
     - **Phase 3: Institutional Inquiry Form**: Implement `InquiryForm.tsx` with React Hook Form + Zod validation, and `submitInquiry.ts` with error handling.
     - **Phase 4: Corporate Services & Fragment Navigation (US3)**: Implement `features/services/sections.ts`, `ServicesPage.tsx`, and reduced-motion fragment scroll.
     - **Phase 5: Verification & Tests**: Unit tests in Vitest and browser E2E validation in Playwright.

2. **[ACT-B02] Align i18n Localization Paths with Live Repository Structure**
   - **Files**: `specs/009-partnerships-corporate/plan.md`, `frontend/src/locales/en/translation.json`, `frontend/src/locales/ar/translation.json`
   - **Fix**: Remove references to `frontend/src/i18n/locales/en/partnerships.json`. In Section 4 (`Source Code`), list:
     - `[Modify] frontend/src/locales/en/translation.json` (add `partnerships` and `services` dictionary keys)
     - `[Modify] frontend/src/locales/ar/translation.json` (add `partnerships` and `services` dictionary keys)

3. **[ACT-B03] Add Navigation Header Changes to Project Structure**
   - **Files**: `specs/009-partnerships-corporate/plan.md`, `frontend/src/components/layout/Header.tsx`
   - **Fix**: Add `[Modify] frontend/src/components/layout/Header.tsx` to `Source Code Changes`. Specify rendering a localized "Partnerships" link (`t('nav.partnerships')`) adjacent to catalog, and an optional "Services" link in the secondary navigation / footer.

4. **[ACT-B04] Integrate Mandatory Specification Sections into `plan.md`**
   - **File**: `specs/009-partnerships-corporate/plan.md`
   - **Fix**: Add the following sections following `feature-spec-standard.md`:
     - `## Problem Statement`: Articulate the lack of bilateral university visibility and corporate arm discoverability.
     - `## Goals & Non-Goals`: Explicitly list the two new public pages, 8 blueprint steps, 3 corporate sectors, and exclude backend storage/payments.
     - `## Alternatives Considered`: Document the rejection of a CMS/Django page model and URL hash audience routing (incorporating decisions from `research.md`).
     - `## Risks & Mitigations`: Document late-loading image CLS, orphaned lead API submissions, and client-side reduced-motion handling.

5. **[ACT-B05] Define Form Validation Schema & Client-Side Network Error Boundary**
   - **Files**: `specs/009-partnerships-corporate/plan.md`, `frontend/src/features/partnerships/InquiryForm.tsx`, `frontend/src/features/partnerships/submitInquiry.ts`
   - **Fix**:
     - Specify Zod schema: `institution` (min 2, max 120 chars), `role` (min 2, max 80 chars), `audience` (`'schools' | 'universities'`), `intent` (min 10, max 1000 chars), `locale` (`'en' | 'ar'`).
     - In `submitInquiry.ts`, wrap the `POST /api/v1/leads/` fetch call in a `try...catch` block. On network failure or HTTP status in `[0, 404, 409, 422, 500, 503]`, return `{ ok: false, error: 'RETRY' }` without throwing unhandled exceptions to the console.

---

### 3.2 🟡 Majors (Address in Revision)

1. **[ACT-M01] Enforce Tailwind Aspect Ratios for Layout Stability**
   - Specify `aspect-video` or `min-h-[240px]` on all corporate sector media containers in `ServicesPage.tsx` to ensure layout geometry is established prior to image asset decoding.
2. **[ACT-M02] Consolidate Feature Data Files**
   - Combine audience types and blueprint data into `features/partnerships/blueprint.ts` to reduce file overhead.
3. **[ACT-M03] Explicit Route Mounting Specification**
   - Document the exact JSX additions in `frontend/src/routes/index.tsx` under `<Route path="/:lang" element={<LanguageLayout />}>`:
     ```tsx
     <Route path="partnerships" element={<PartnershipsPage />} />
     <Route path="services" element={<ServicesPage />} />
     ```
4. **[ACT-M04] Requirement Traceability**
   - Add a traceability table mapping `FR-001` through `FR-012` to their implementation files and phases.
5. **[ACT-M05] Standardize File Operation Identifiers**
   - Format all file entries in Section 4 with `[Create]`, `[Modify]`, or `[Delete]` tags.
6. **[ACT-M06] Clarify Domain Terminology and Planning Windows**
   - Define "German Faculty blueprint" and provide explicit bilingual examples of planning guidance strings (e.g., "12–18 months (Guidance) / 12–18 شهرًا (تقديري)").
7. **[ACT-M07] Calibrate Technical Tone**
   - Replace passive phrases with direct, active engineering requirements.

---

### 3.3 🟢 Nits (Polish Before Finalization)

1. **[ACT-N01]** Normalize document header metadata to uniform relative markdown file references.
2. **[ACT-N02]** Add `contracts/` and `tasks.md` to the documentation manifest table in Section 4.
3. **[ACT-N03]** Replace subjective adjectives ("expandable deliverables", "secondary") with concrete UI terms.
