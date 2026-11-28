# Implementation Plan: Institutional Partnerships and Corporate Sectors

**Branch**: `009-partnerships-corporate` | **Date**: 2026-11-28 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from [spec.md](spec.md)

---

## 1. Summary

This feature implements two public, fully bilingual (English and Arabic RTL) pages on the existing React 19 Single-Page Application (SPA):
1. **Institutional Academic Partnerships Portal** (`/:lang/partnerships`): Presents high-level partnership pathways for Egyptian and international academic leaders. Universities is the default active audience, featuring an eight-step German Faculty blueprint with expandable deliverables and non-binding guidance planning windows. A client-side in-memory toggle switches to the secondary Schools presentation without reloading or altering the URL address. An executive inquiry form allows leaders to submit collaboration requests.
2. **Corporate Services Sections** (`/:lang/services`): Exposes three secondary commercial sectors: car fleet leasing and luxury rental (`#cars`), sustainable desert agricultural land reclamation (`#agriculture`), and international educational fair and exhibition management (`#events`). Direct URL visits and in-page anchor clicks settle smoothly on section headings after layout calculation, with immediate jumps when `prefers-reduced-motion` is detected.

All editorial copy resides statically in the client application dictionaries (`frontend/src/locales/{en,ar}/translation.json`). No new backend services, Django models, database tables, or payment gateways are introduced. Inquiry submissions forward payloads to the platform's future shared lead contract (`POST /api/v1/leads/`), catching network rejections gracefully and presenting a resilient retry state while preserving user inputs.

---

## 2. Problem Statement

UniGerman's public platform currently lacks dedicated digital surfaces for institutional stakeholders and diversified corporate offerings:
1. **Institutional Partnerships**: Prospective university deans, trustees, and school administrators have no formal presentation outlining how to co-establish an accredited German Faculty or secondary school German pathway. Bilateral academic partnerships represent a primary commercial driver (annual target of ≥5 qualified university memoranda of understanding per `KPI-004`), yet currently rely entirely on offline collateral.
2. **Corporate Sectors**: Commercial business divisions (vehicle leasing, agricultural investment, and educational event logistics) lack an authoritative public web presence, forcing fragmented offline communication.
3. **Architectural Guardrails**: Corporate sectors must not overshadow the platform's core identity ("Study in Germany" and academic partnerships), must operate within existing static i18n infrastructure without recurring CMS overhead, and must comply strictly with bilingual RTL and mobile-first accessibility standards (Constitution Principles II and VI).

---

## 3. Goals & Non-Goals

### 3.1 Goals
- Deliver `/en/partnerships` and `/ar/partnerships` with seamless, in-memory switching between Universities and Schools (< 20ms switch latency per `SC-001`).
- Render the complete eight-step German Faculty cooperation blueprint in exact sequential order with collapsible deliverables and bilingual planning guidance windows.
- Provide a validated, accessible institutional inquiry form collecting institution, role, audience, and intent, submitting to `POST /api/v1/leads/` with non-destructive client retry handling.
- Deliver `/en/services` and `/ar/services` with stable anchor navigation to `#cars`, `#agriculture`, and `#events` without layout shift (Cumulative Layout Shift < 0.02 base, < 0.05 during transition per `SC-003`).
- Maintain full bidirectional RTL layout mirroring, accessible keyboard navigation, and minimum 44px touch targets.
- Ensure primary platform navigation prioritizes study-in-Germany and university partnerships over commercial sectors (`FR-010`).

### 3.2 Non-Goals
- **No Backend Persistence or New API Endpoints**: No Django models, migrations, or database tables are created. Inquiries are not stored in PostgreSQL in this milestone.
- **No Standalone Mailbox or CRM Workflow**: No transactional emails, webhook listeners, or administrative dashboards are introduced for inquiries.
- **No Online Payment Processing**: Retainers and institutional agreements remain strictly offline agreements (Constitution Principle IV).
- **No CMS or Runtime Content Authoring**: Editorial copy is bundled statically in the frontend build.
- **No E-Commerce or Booking Transactions**: Corporate sections do not accept vehicle bookings, agricultural land sales, or event ticket sales.

---

## 4. Alternatives Considered

1. **Headless CMS or Django Page Models**:
   - *Considered*: Building a CMS module or Django database-backed page models to allow runtime copy edits.
   - *Rejected*: Violates Constitution Principle II (keeping staff editing out of the public client) and adds maintenance complexity for content that updates infrequently. Static bilingual dictionaries completely satisfy requirements with zero operational cost.
2. **URL Query Parameter or Hash for Audience State (`/partnerships?audience=schools`)**:
   - *Considered*: Encoding the active audience in the URL to allow deep-linking directly to the Schools tab.
   - *Rejected*: Clarification 2026-11-28 explicitly mandates that switching audiences must not change the address bar, ensuring shared links consistently land on the primary dean blueprint (Universities).
3. **Browser Native Anchor Scrolling Only**:
   - *Considered*: Relying purely on default browser `#hash` behavior without JavaScript coordination.
   - *Rejected*: In an asynchronous React SPA, the browser attempts to scroll before child components and images render. Late-loading images push headings out of view, causing test failures and exceeding CLS limits. A layout-aware scroll hook with CSS aspect ratio reservations resolves this deterministically.

---

## 5. Technical Context

**Language/Version**: TypeScript 5.x strict mode on existing React 19.3.1 SPA; Node.js 26.13.1 LTS runtime.

**Primary Dependencies**: React Router 7 (`react-router-dom`), `react-i18next`, React Hook Form, Zod, Tailwind CSS 3.4+, Lucide React icons.

**Storage**: Static JSON dictionaries in `frontend/src/locales/{en,ar}/translation.json`. Active audience state is held in React component memory. Form inputs remain in React Hook Form state across retry attempts.

**Testing**: Vitest for audience switching, blueprint step ordering, and hash fragment resolution. Playwright for end-to-end bilingual browser checks (`/en` and `/ar`) and reduced-motion assertions.

**Target Platform**: Current Chrome, Firefox, Edge, and Safari; mobile-first layout at 375px width with zero horizontal scroll.

**Performance Goals**: Audience switch < 20ms without network calls. Base CLS < 0.02; transition CLS < 0.05.

**Constraints**: Constitution Principles II and VI. URLs must be language-prefixed (`/en/` and `/ar/`). Arabic requires full RTL mirroring. Touch targets ≥ 44px. `prefers-reduced-motion` must trigger instant jumps instead of smooth animation. Unknown fragments (`#unknown`) must settle at top of page without errors.

---

## 6. Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Gate | Result | Analysis |
|---|---|---|
| **I. PostgreSQL and money** | Pass | No database tables, models, migrations, or monetary transactions are introduced. |
| **II. Separate SPA and API** | Pass | All code resides on the frontend server (`frontend/src/`). Communication with the future lead API strictly adheres to REST JSON contracts (`POST /api/v1/leads/`). |
| **III. Auth and staff isolation** | Pass | Completely public pages. No staff UI is exposed in the public React client; no authentication credentials or sessions are required. |
| **IV. Payments** | Pass | Institutional contracts and retainers remain offline. No payment gateway integration. |
| **V. Secrets and topology** | Pass | No environment secrets or Docker Compose modifications. Frontend builds statically into Nginx static web root. |
| **VI. Bilingual RTL and screen states** | Pass | Ships English and Arabic together in unified dictionaries. Arabic enforces bidirectional RTL mirroring. Inquiry form implements `editing`, `submitting` (disabled), `retry` (error with inputs preserved), and `accepted` states. Accessible touch targets (≥ 44px) and `prefers-reduced-motion` compliance enforced. |
| **VII. Modular monolith** | Pass | No new backend Django applications or services are introduced. |

---

## 7. Architecture & Component Boundaries

### 7.1 Page Layouts & Component Tree

```text
LanguageLayout (/:lang)
├── Header.tsx (Modified: adds nav.partnerships)
├── Routes
│   ├── PartnershipsPage (/:lang/partnerships)
│   │   ├── AudienceSwitcher (Universities [Default] vs Schools)
│   │   ├── UniversitiesView (Conditional render)
│   │   │   ├── BlueprintHeader
│   │   │   └── BlueprintAccordion (8 ordered steps with expandable deliverables)
│   │   ├── SchoolsView (Conditional render: language integration, teacher training, pipeline)
│   │   └── InquiryForm (React Hook Form + Zod, submits to /api/v1/leads/)
│   └── ServicesPage (/:lang/services)
│       ├── ServicesHero
│       ├── SectorNavPills (#cars, #agriculture, #events)
│       ├── SectorSection id="cars" (Fleet leasing & luxury rental, aspect-ratio container)
│       ├── SectorSection id="agriculture" (Desert reclamation, aspect-ratio container)
│       └── SectorSection id="events" (Educational exhibitions, aspect-ratio container)
└── Footer.tsx
```

### 7.2 Audience State & In-Memory Switching

The active audience is managed via local React state:
```typescript
export type PartnershipAudience = 'universities' | 'schools';
const [audience, setAudience] = useState<PartnershipAudience>('universities');
```
- Initial state is strictly `'universities'`.
- Switching invokes `setAudience('schools')` directly in memory without modifying `window.location` or pushing browser history entries, ensuring switch times remain under 20ms with zero network overhead.

### 7.3 Hash Fragment Scroll & Reduced Motion Mechanics

A dedicated hook (`useFragmentScroll`) coordinates post-mount scrolling:
1. Listens to `location.hash` and DOM ready state.
2. Identifies valid fragment targets (`cars`, `agriculture`, `events`). If the fragment is unknown or missing, the page remains at the top (`window.scrollTo({ top: 0 })`) without raising errors.
3. Queries `window.matchMedia('(prefers-reduced-motion: reduce)').matches`.
4. Executes `element.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'start' })`.
5. Image containers enforce Tailwind `aspect-video sm:aspect-[16/9]` with a minimum height (`min-h-[240px]`), reserving geometry prior to asset download and guaranteeing CLS < 0.05.

### 7.4 Institutional Inquiry Form, Zod Schema & Network Failure Boundary

Form validation is governed strictly by Zod:
```typescript
export const inquirySchema = z.object({
  institution: z.string().trim().min(2, 'inquiry.errors.institutionRequired').max(120),
  role: z.string().trim().min(2, 'inquiry.errors.roleRequired').max(80),
  audience: z.enum(['schools', 'universities']),
  intent: z.string().trim().min(10, 'inquiry.errors.intentRequired').max(1000),
  locale: z.enum(['en', 'ar']),
});
export type InquiryFormData = z.infer<typeof inquirySchema>;
```

**Network Failure Boundary (`submitInquiry.ts`)**:
```typescript
export async function submitInquiry(data: InquiryFormData): Promise<{ ok: boolean; messageKey: string }> {
  try {
    const payload = { kind: 'institutional-partnership', ...data };
    const response = await fetch('/api/v1/leads/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (response.status === 201) {
      return { ok: true, messageKey: 'inquiry.success' };
    }
    return { ok: false, messageKey: 'inquiry.retry' };
  } catch (_err) {
    // Gracefully catch 404/500/network error without throwing unhandled console rejections
    return { ok: false, messageKey: 'inquiry.retry' };
  }
}
```
- On `{ ok: false }`, the UI displays a localized retry banner (`t('partnerships.inquiry.retryMessage')`). All entered fields remain untouched in the form inputs so the user can re-submit without retyping.

---

## 8. Risk Assessment & Mitigations

| Risk | Severity | Mitigation |
|---|---|---|
| **CLS from late-loading corporate images** | High | Apply fixed CSS aspect ratios (`aspect-video sm:aspect-[16/9]`) and container min-heights on all media wrappers so layout height is locked prior to image decode. |
| **Unhandled console errors on unbuilt lead API** | High | Implement a defensive `try...catch` wrapper in `submitInquiry.ts` that catches network exceptions, returns a structured status object, and suppresses uncaught runtime errors. |
| **Audience switch address leakage** | Medium | Maintain audience selection strictly in React component state (`useState`); do not synchronize audience selection to URL hash or search parameters. |
| **RTL layout breakage on blueprint accordion** | Medium | Use logical Tailwind CSS properties (`ms-*`, `me-*`, `text-start`, `text-end`, `rtl:space-x-reverse`) and verify RTL accordion chevron rotation under Arabic locale. |
| **Oversized inquiry submissions / XSS** | Low | Enforce strict field character caps (Zod `.max()`) and render user strings via React's default text escaping to prevent XSS. |

---

## 9. Project Structure

### 9.1 Documentation Artifacts

| Document Path | Purpose | Status |
|---|---|---|
| `specs/009-partnerships-corporate/spec.md` | Feature requirements, user stories, and acceptance criteria | Complete |
| `specs/009-partnerships-corporate/plan.md` | Implementation plan, technical architecture, and execution phases | Current Document |
| `specs/009-partnerships-corporate/research.md` | Technical decisions on static copy, memory state, and scroll mechanics | Complete |
| `specs/009-partnerships-corporate/data-model.md` | Client content entities, blueprint step schema, and form shapes | Complete |
| `specs/009-partnerships-corporate/quickstart.md` | Testing and manual verification instructions | Complete |
| `specs/009-partnerships-corporate/contracts/public-routes.md` | Public route specifications and anchor fragment behaviors | Complete |
| `specs/009-partnerships-corporate/contracts/partnership-inquiry.json` | JSON schema for future shared lead endpoint | Complete |
| `specs/009-partnerships-corporate/tasks.md` | Actionable task checklist generated by `/speckit-tasks` | Complete |

### 9.2 Source Code Changes

```text
frontend/src/
├── [Modify] routes/index.tsx                      # Register partnerships and services routes inside LanguageLayout
├── [Modify] components/layout/Header.tsx          # Mount localized Partnerships navigation link
├── [Create] pages/PartnershipsPage.tsx            # Main partnerships page container
├── [Create] pages/ServicesPage.tsx                # Corporate sectors page with fragment anchor handling
├── [Create] features/partnerships/
│   ├── blueprint.ts                              # Canonical 8-step blueprint definitions, titles & school copy
│   ├── InquiryForm.tsx                           # Institutional inquiry form with Zod validation
│   └── submitInquiry.ts                          # Lead submission client with graceful retry error handling
├── [Create] features/services/
│   ├── sections.ts                               # Sector definitions (#cars, #agriculture, #events)
│   └── useFragmentScroll.ts                      # Layout-aware scroll hook with reduced-motion support
├── [Create] schemas/
│   └── inquirySchema.ts                          # Zod validation schema for institutional inquiries
├── [Modify] locales/en/translation.json          # English dictionary entries for partnerships and services
└── [Modify] locales/ar/translation.json          # Arabic dictionary entries for partnerships and services

frontend/tests/
├── [Create] partnerships-audience.test.ts        # Vitest: Default universities, in-memory switch, address stability
├── [Create] partnerships-blueprint.test.ts       # Vitest: 8 ordered steps, milestones, guidance planning windows
└── [Create] services-fragments.test.ts           # Vitest: Valid fragments, unknown fragment fallback, reduced motion
```

---

## 10. Task Decomposition & Implementation Phases

### Phase 1: Setup, Routing & Foundational i18n
**Purpose**: Register public route targets and populate bilingual copy dictionaries.
- **Task 1.1**: Update `frontend/src/locales/en/translation.json` with keys for `partnerships` (hero, audiences, blueprint steps 1–8, inquiry form) and `services` (sectors, descriptions).
- **Task 1.2**: Update `frontend/src/locales/ar/translation.json` with matching Arabic translations ensuring complete RTL terminology.
- **Task 1.3**: Update `frontend/src/routes/index.tsx` to import and register `<Route path="partnerships" element={<PartnershipsPage />} />` and `<Route path="services" element={<ServicesPage />} />` inside `<Route path="/:lang" element={<LanguageLayout />}>`.
- **Task 1.4**: Update `frontend/src/components/layout/Header.tsx` to add `t('nav.partnerships')` link alongside catalog navigation.
- *Checkpoint*: `/en/partnerships` and `/en/services` resolve without 404s. Header navigation displays the new link.

### Phase 2: User Story 1 & 2 - University Blueprint & School Pathway (MVP)
**Purpose**: Render the 8-step German Faculty blueprint, school offer, and audience switcher.
- **Task 2.1**: Implement `frontend/src/features/partnerships/blueprint.ts` defining:
  - Canonical 8 steps: (1) Feasibility, (2) Curriculum, (3) Regulatory Licensing, (4) Academic Partner Twinning (MCI), (5) Faculty Training, (6) Student Intake & Language, (7) Academic Delivery, (8) Dual Degree & Labor Market.
  - Guidance planning window editorial strings (e.g., "12–18 months (Guidance) / 12–18 شهرًا (تقديري)").
  - Secondary school pathway copy (language integration, teacher training, pipeline).
- **Task 2.2**: Implement `frontend/src/pages/PartnershipsPage.tsx` with audience toggle controls (`Universities` default, `Schools` secondary) and collapsible accordion panels for each blueprint step.
- *Checkpoint*: Deans can review all 8 steps in order in English and Arabic. Switching to Schools swaps presentation in place without address changes.

### Phase 3: Institutional Inquiry Form & Validation
**Purpose**: Deliver validated inquiry submission with graceful offline retry handling.
- **Task 3.1**: Create `frontend/src/schemas/inquirySchema.ts` enforcing field length constraints via Zod.
- **Task 3.2**: Create `frontend/src/features/partnerships/submitInquiry.ts` dispatching `POST /api/v1/leads/` wrapped in a defensive `try...catch` block returning `{ ok: false, messageKey: 'retry' }` on network rejection.
- **Task 3.3**: Create `frontend/src/features/partnerships/InquiryForm.tsx` using React Hook Form:
  - Accessible inputs with visible labels and error messages.
  - Submit button with pending state spinner (disabled while submitting).
  - Localized retry alert preserving input values on failure; localized confirmation banner on success.
- *Checkpoint*: Submitting the form with missing fields highlights validation errors. Submitting valid data shows the retry message without crashing the browser console.

### Phase 4: User Story 3 - Corporate Sectors & Fragment Navigation
**Purpose**: Render secondary corporate sections and coordinate layout-stable anchor scrolling.
- **Task 4.1**: Create `frontend/src/features/services/sections.ts` defining sector metadata for `#cars`, `#agriculture`, and `#events`.
- **Task 4.2**: Implement `frontend/src/features/services/useFragmentScroll.ts` observing `location.hash`, handling element discovery, and executing smooth or instant scrolling based on `prefers-reduced-motion`.
- **Task 4.3**: Create `frontend/src/pages/ServicesPage.tsx` rendering all three sectors with fixed aspect ratio media containers (`aspect-video sm:aspect-[16/9] min-h-[240px]`) and in-page navigation pills.
- *Checkpoint*: Visiting `/en/services#agriculture` lands cleanly on the Agriculture heading. Unknown fragments (`#test`) stay at the top. Reduced motion triggers immediate jumps.

### Phase 5: Verification, Automated Tests & Quality Gate
**Purpose**: Execute complete automated test suite and verify compliance.
- **Task 5.1**: Implement `frontend/tests/partnerships-audience.test.ts` (asserts default audience is Universities, switch latency < 20ms, URL unchanged).
- **Task 5.2**: Implement `frontend/tests/partnerships-blueprint.test.ts` (asserts 8 steps in order, presence of guidance windows, collapsible states).
- **Task 5.3**: Implement `frontend/tests/services-fragments.test.ts` (asserts fragment matching, unknown fragment fallback, reduced-motion behavior).
- **Task 5.4**: Execute `npm test` across all three test suites.
- *Checkpoint*: All tests pass with zero regressions.

---

## 11. Test Plan & Assertions

### Test Suite 1: `partnerships-audience.test.ts`
- **T1.1**: Renders `PartnershipsPage` and asserts `Universities` tab has `aria-selected="true"`.
- **T1.2**: Simulates user clicking `Schools` tab. Asserts `SchoolsView` renders and `UniversitiesView` unmounts.
- **T1.3**: Asserts `window.location.pathname` remains unchanged during audience toggle.
- **T1.4**: Measures toggle execution duration and asserts switch completes in under 20ms.

### Test Suite 2: `partnerships-blueprint.test.ts`
- **T2.1**: Asserts exactly 8 blueprint steps are rendered in strict ascending order (1 through 8).
- **T2.2**: Asserts each blueprint step contains non-empty title, summary, milestone, and `planningWindow` string.
- **T2.3**: Asserts clicking a blueprint accordion header expands the deliverables list and sets `aria-expanded="true"`.
- **T2.4**: Renders in Arabic (`lng='ar'`) and verifies that step order and accordion controls render with RTL flex direction.

### Test Suite 3: `services-fragments.test.ts`
- **T3.1**: Mounts `ServicesPage` with `#cars`, `#agriculture`, and `#events`, asserting that `scrollIntoView` is called on the target section element.
- **T3.2**: Mounts `ServicesPage` with an unknown fragment `#nonexistent`, asserting `window.scrollTo` is called with `{ top: 0 }` and no exception is thrown.
- **T3.3**: Mocks `window.matchMedia('(prefers-reduced-motion: reduce)')` to return `true`. Asserts `scrollIntoView` is invoked with `behavior: 'auto'`.

---

## 12. Requirement Traceability Matrix

| Requirement | Description | Plan Section | Implementation Artifacts | Test Verification |
|---|---|---|---|---|
| **FR-001** | Bilingual partnerships experience at `/:lang/partnerships` | Sec 1, 7.1, 10 | `PartnershipsPage.tsx`, `translation.json` | Manual / Playwright |
| **FR-002** | Two audiences with in-memory switch (< 20ms) | Sec 1, 7.2, 10 | `PartnershipsPage.tsx` | `partnerships-audience.test.ts` |
| **FR-003** | Schools presentation covering German pathways | Sec 7.1, 10 | `blueprint.ts`, `translation.json` | `partnerships-audience.test.ts` |
| **FR-004** | 8-step German Faculty blueprint in exact order | Sec 1, 7.1, 10 | `features/partnerships/blueprint.ts` | `partnerships-blueprint.test.ts` |
| **FR-005** | Expandable deliverables & guidance planning window | Sec 7.1, 10 | `PartnershipsPage.tsx`, `blueprint.ts` | `partnerships-blueprint.test.ts` |
| **FR-006** | Institutional inquiry form with retry on lead route | Sec 7.4, 10 | `InquiryForm.tsx`, `submitInquiry.ts` | Vitest / Manual |
| **FR-007** | Three secondary corporate sectors on `/:lang/services` | Sec 1, 7.1, 10 | `ServicesPage.tsx`, `sections.ts` | `services-fragments.test.ts` |
| **FR-008** | Fragment navigation to `#cars`, `#agriculture`, `#events` | Sec 7.3, 10 | `useFragmentScroll.ts`, `ServicesPage.tsx` | `services-fragments.test.ts` |
| **FR-009** | English and Arabic with bidirectional RTL mirroring | Sec 5, 7.1, 10 | `translation.json`, Tailwind RTL utilities | Manual / Playwright |
| **FR-010** | Primary navigation leads with Study in Germany & Partnerships | Sec 1, 7.1, 10 | `frontend/src/components/layout/Header.tsx` | Visual Inspection |
| **FR-011** | Automated test coverage for audience & fragment navigation | Sec 10, 11 | `frontend/tests/*.test.ts` | `npm test` |
| **FR-012** | Traceability mapping for BR-006, BR-008, KPI-004 | Sec 2, 12 | `specs/009-partnerships-corporate/plan.md` | Audit Verification |

---

## 13. Complexity Tracking

No constitutional violations or exceptions are introduced. The design strictly leverages static compilation, existing i18next dictionaries, and React memory state, avoiding unnecessary backend infrastructure.
