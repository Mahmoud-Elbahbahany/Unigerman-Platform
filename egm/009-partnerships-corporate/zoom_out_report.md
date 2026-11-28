# Initial Zoom Out Review Report: Institutional Partnerships and Corporate Sectors

**Target Document**: `specs/009-partnerships-corporate/plan.md`  
**Reviewers**: `egm-zoom-out` (Skeptical Architect), `egm-inventive-catalyst` (TRIZ Inventive Catalyst)  
**Target Scope**: Full File (`plan.md`, lines 1..95)  
**Standard**: `resources/document_standards/zoom-out-standard.md` & TRIZ Software Architecture Patterns  
**Goldfish Context**: `specs/009-partnerships-corporate/*`, `.specify/memory/constitution.md`

---

## 1. Zoom Out Review Findings (`egm-zoom-out`)

### Finding ZO-1: Disconnected i18n Dictionary Architecture Violates Codebase Conventions
- **Severity**: 🔴 Blocker
- **Affected Scope**: Section 4 (Project Structure, lines 77–79)
- **Rationale**: The plan specifies placing new localization files at `frontend/src/i18n/locales/en/partnerships.json`, `frontend/src/i18n/locales/ar/partnerships.json`, and `frontend/src/i18n/locales/{en,ar}/services.json`. However, the established codebase convention (`frontend/src/i18n/index.ts`) statically imports single monolithic dictionary objects from `frontend/src/locales/en/translation.json` and `frontend/src/locales/ar/translation.json`. Introducing a disjoint directory structure (`frontend/src/i18n/locales/`) without specifying dynamic i18next namespace loading, or modifying `frontend/src/i18n/index.ts` to merge multiple resource bundles, causes translations to fail silently at runtime. The architecture must align with existing convention by either nesting keys (`partnerships.*`, `services.*`) into the existing `translation.json` files or explicitly updating `i18n/index.ts` to register new namespaces.

### Finding ZO-2: Missing Navigation Integration Breaks Primary Platform Positioning
- **Severity**: 🔴 Blocker
- **Affected Scope**: Section 2 (Technical Context, line 27), Section 4 (Project Structure, lines 67–85)
- **Rationale**: The plan asserts in constraints that "Primary navigation keeps study-in-Germany and partnerships ahead of cars, agriculture, and events" and Constitution Principle VI mandates accessible navigation. However, Section 4 (`Source Code`) completely omits `frontend/src/components/layout/Header.tsx` and `frontend/src/components/layout/Footer.tsx` from the modified files list. The existing header currently renders only a hardcoded link to catalog (`t('nav.catalog')`). Without explicit changes to `Header.tsx` to mount `/partnerships` and optional `/services` links with proper RTL flex ordering and mobile drawer handling, the newly added pages remain inaccessible from the platform UI.

### Finding ZO-3: Premature Component Splitting & Over-Abstraction in Feature Directories
- **Severity**: 🟡 Major
- **Affected Scope**: Section 4 (Source Code, lines 71–76)
- **Rationale**: The plan introduces 4 distinct files for a purely static content switch: `audiences.ts`, `blueprint.ts`, `InquiryForm.tsx`, and `submitInquiry.ts`. `audiences.ts` only holds a two-value union (`'universities' | 'schools'`) and static text for schools. Splitting trivial state definitions and static text into separate files increases mental overhead without adding architectural value. A simpler, more cohesive organization keeps domain data structures (`blueprint.ts` and school copy) unified, while keeping form submission handling co-located or unified with the existing `api/client.ts` infrastructure.

### Finding ZO-4: Underspecified Shared Lead Integration Fallback Strategy
- **Severity**: 🟡 Major
- **Affected Scope**: Section 1 (Summary, lines 9–10), Section 2 (Technical Context, lines 17, 27), Section 4 (Source Code, line 75)
- **Rationale**: The plan relies on `submitInquiry.ts` forwarding payloads to `POST /api/v1/leads/`. Because the backend lead endpoint does not yet exist, the plan states "Until that path accepts the payload, the visitor sees a retry message." However, firing HTTP requests to an unmounted backend route causes `404 Not Found` or network connection refused errors in production console logs. The plan fails to specify whether client-side contract simulation (mock adapter or graceful local rejection) should be used during pre-release staging, or whether real network calls should be dispatched directly against the backend.

---

## 2. Inventive Catalyst Review Findings (`egm-inventive-catalyst`)

### Finding IC-1: Fragment Scroll Contradiction (Layout Stability vs. Late-Loading Asset Shifts)
- **Severity**: 🟡 Major
- **Affected Scope**: Section 1 (Summary, line 9), Section 2 (Technical Context, line 25), Section 4 (lines 76, 84)
- **False Compromise**: The spec demands that direct visits to `#cars`, `#agriculture`, and `#events` must settle with the section heading strictly in view without jumping, while also mandating Cumulative Layout Shift (CLS) under 0.05. However, images loading asynchronously in the DOM cause layout reflows that push previously scrolled anchor headings out of view. Forcing repeated JavaScript-driven `scrollIntoView()` corrections creates visible layout jitter, violating the sub-0.05 CLS constraint and triggering scroll disorientation.
- **Proposed Resolution**:
  - Apply TRIZ Pattern #10 (Preliminary Action / Beforehand Cushioning) and Pattern #32 (Color / Optical Changes / Dimensionality):
  - Enforce explicit `aspect-ratio` or fixed `min-height` reservations on all corporate sector media containers using Tailwind CSS (e.g. `aspect-video sm:aspect-[16/9]`).
  - By reserving container geometry in the DOM prior to image asset decoding, the initial layout renders at exact final height, allowing a single instantaneous or smooth scroll calculation without iterative reflows or heading drift.
- **Secondary Operational Trade-offs**: Requires defining fixed responsive aspect ratios for editorial images in design tokens.
- **Ideal Final Result (IFR)**: Document height is topologically invariant before and after image loading, allowing native and programmatic fragment alignment on the first pass with zero CLS drift.

### Finding IC-2: Offline Inquiry Form vs. Real-Time Feedback Contradiction
- **Severity**: 🟡 Major
- **Affected Scope**: Section 1 (Summary, line 9), Section 2 (Storage, line 17), Contract `partnership-inquiry.json`
- **False Compromise**: The feature is strictly client-only and introduces no persistence, mailbox, or backend storage, yet requires an institutional inquiry form where university deans and school leaders expect reliable communication confirmation. Discarding form data or presenting a generic "retry" banner when the backend path returns 404 risks alienating high-value executive stakeholders (targeting 5 bilateral university MoUs annually).
- **Proposed Resolution**:
  - Apply TRIZ Pattern #24 (Intermediary) & Pattern #25 (Self-Service):
  - On the client side, implement non-destructive retry state: when an inquiry submission fails due to an unavailable endpoint, preserve all form inputs in component state (or session storage) and present a prominent alternative communication channel (e.g. verified institutional contact link or advisory email) alongside the retry button.
- **Secondary Operational Trade-offs**: Requires UX copy clarifying that data has not left the browser while offering immediate alternate contact methods.
- **Ideal Final Result (IFR)**: High-value institutional inquiries cannot be lost due to backend availability; the client provides continuous transparency and alternative engagement pathways without requiring bespoke database infrastructure.
