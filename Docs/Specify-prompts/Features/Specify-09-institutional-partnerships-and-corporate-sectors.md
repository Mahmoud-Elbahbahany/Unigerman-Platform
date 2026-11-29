# Feature Specification Prompt: Institutional Academic Partnerships Portal & Diversified Corporate Sectors

> **Prompt File:** `Docs/Specify-prompts/Specify-09-institutional-partnerships-and-corporate-sectors.md`  
> **Execution Order:** Step 09 of 10  
> **Suggested Branch Name:** `009-partnerships-corporate`  
> **Target Feature Directory:** `specs/009-partnerships-corporate`  
> **Prerequisites:** Step 03 (`specs/003-spa-foundation-i18n`)  
> **Primary Components:** `CMP-001` (React 19 Client SPA), `CMP-006` (Institutional Partnerships & Lead Module)  
> **Primary Requirements & References:** `BR-006`, `BR-008`, `FR-016`, `FR-017`, `KPI-004`, Constitution Principles II, VI

---

## Speckit execution contract

Pass this entire file as the only argument to one `/speckit-specify` invocation. Do not invoke `/speckit-specify` again from inside this file.

- `SPECIFY_FEATURE_DIRECTORY` is the **Target Feature Directory** in the header above. Create `spec.md` only there.
- `GIT_BRANCH_NAME` is the **Suggested Branch Name** in the header above.
- Fill `.specify/templates/spec-template.md` in order: user stories (priority, why, independent test, Given/When/Then), edge cases, functional requirements, key entities, success criteria, assumptions.
- Keep the constitution and the analysis bindings in this file. They are decided requirements, not optional implementation notes.
- Emit `[NEEDS CLARIFICATION: ...]` only for the items listed under **Open clarifications** below. If that list says none, emit zero markers and do not stop to ask.

### Open clarifications

- None. Do not add clarification markers.

---

## Feature Description & Context ($ARGUMENTS)

### 1. Business Context & Strategic Purpose
Beyond direct B2C student services, UniGerman is the official institutional partner of **MCI in Egypt** and drives high-value B2B institutional partnerships with Egyptian private and public universities. The platform presents an executive **8-step blueprint** to establish accredited German Faculties at Egyptian higher education institutions, aiming to secure at least **5 bilateral university MoUs** annually. Additionally, UniGerman operates diversified secondary corporate arms (Vehicle Trading & Rental, Agricultural Reclamation, Educational Exhibition Management) that require dedicated, high-credibility presentation sections with smooth hash navigation.

### 2. Detailed Scope
- **In Scope:**
  - Institutional Academic Partnerships Portal (`/partnerships`):
    - Interactive Tabbed Interface:
      - **Schools Tab:** Tailored for international and national secondary schools (IGCSE, American, Thanaweya Amma) seeking German language integration, teacher training, and direct university pipeline pathways.
      - **Universities Tab:** Executive presentation for University Deans, Board of Trustees, and higher education leaders.
    - 8-Step German Faculty Cooperation Blueprint (Bilingual EN/AR):
      1. Institutional Feasibility & Strategic Alignment.
      2. Curriculum Compatibility & Dual-Degree Framework.
      3. Ministry of Higher Education & Supreme Council of Universities Regulatory Licensing.
      4. German Academic Partner Twinning (MCI & Partner Universities).
      5. Faculty Training, Exchange & German Accreditation.
      6. Student Intake, Language Foundation (A1–B2) & Studienkolleg Equivalency.
      7. Turnkey Academic Delivery & Quality Auditing.
      8. Dual Degree Issuance & German Labor Market Alumni Migration.
    - Executive Partnership Inquiry CTA: Direct link/modal to submit institutional inquiries (routed to `CMP-006`).
  - Diversified Corporate Sectors Presentation (`/services`):
    - High-impact promotional sections with smooth fragment anchor navigation:
      - `#cars`: UniGerman Car Trading & Rental (commercial fleet leasing, luxury rentals).
      - `#agriculture`: Agricultural Land Reclamation & Investment (sustainable desert farming in Egypt).
      - `#events`: International Educational Fair & Exhibition Management.
    - Robust URL Fragment Navigation: Direct visits to `/services#cars` or `/services#agriculture` must scroll cleanly into view without hydration glitches or layout jumps.
    - Bilingual RTL typography and imagery optimized for executive stakeholders.
- **Analysis binding (must survive into spec.md):**
  - Sources: `BRD.md` `BR-006`, `BR-008`, persona Prof. Tarek, `STK-04`, `STK-05`, `ASM-004`.
  - Actor: a private-university dean reviewing an 8-step German Faculty blueprint (accreditation through MoU). German partners (`STK-05`, including MCI) are an audience of the same page, not a separate product.
  - `ASM-004`: study-in-Germany and university partnerships stay the primary navigation. Cars, agriculture, and events remain secondary sections on `/services`.
- **Out of Scope:**
  - Backoffice CRM system for partnership tracking (inquiries captured via the unified lead endpoint in Step 10).
  - Online payment for institutional retainers (handled via offline institutional agreements).

---

## User Scenarios & Acceptance Criteria

### User Story 1 — University Dean Explores the 8-Step German Faculty Blueprint (Priority: P1)
As a private university dean or trustee in Cairo, I want to review the 8-step blueprint for establishing a German Faculty so that I can understand accreditation milestones and initiate partnership discussions.

**Independent Test:**
Navigate to `/en/partnerships` and `/ar/partnerships`. Click the "Universities" tab. Verify the 8-step roadmap renders all 8 phases clearly with descriptions, accreditation requirements, and timeline estimates. Click the institutional CTA to verify lead capture.

**Acceptance Scenarios:**
1. **Given** a user visiting `/partnerships`, **When** they toggle between "Schools" and "Universities" tabs, **Then** the interface updates instantly in client memory (< 20ms) without page refresh.
2. **Given** the Universities tab, **When** viewed in Arabic RTL, **Then** the 8-step roadmap flows right-to-left naturally with clear numbering, Arabic terminology, and zero text truncation.
3. **Given** any step in the blueprint, **When** expanded, **Then** detailed regulatory and academic deliverables are displayed with accessible keyboard navigation.

---

### User Story 2 — Smooth Fragment Navigation to Corporate Sectors (Priority: P2)
As a commercial client interested in vehicle rental or agricultural investment, I want to click a direct link with an anchor hash (`/services#cars`) and land smoothly at that section.

**Independent Test:**
Open a fresh browser window and navigate directly to `/en/services#agriculture`. Verify that the page loads and automatically scrolls smoothly to the Agricultural Investment section with the section heading visible in the viewport.

**Acceptance Scenarios:**
1. **Given** direct URL navigation to `/services#cars`, **When** the page renders, **Then** the viewport scrolls smoothly to the `#cars` anchor without hydration errors or layout shift.
2. **Given** in-page navigation clicking "Agricultural Investment", **When** clicked, **Then** the URL updates and the viewport animates cleanly to `#agriculture`.
3. **Given** viewport tested at 375px mobile width, **When** viewing the corporate service cards, **Then** images scale responsively with zero horizontal overflow.

---

## Requirements & Business Rules

### Functional & Technical Requirements
- **FR-016:** React SPA renders Institutional Partnerships portal (`/partnerships`) with interactive tabs for Schools and Universities, showcasing the 8-step German Faculty blueprint in English and Arabic.
- **FR-017:** System provides corporate service promotional sections on `/services` for Car Trading (`#cars`), Agricultural Investment (`#agriculture`), and Exhibition Management (`#events`).
- **BR-006:** Institutional Academic Partnerships Portal driving executive university MoUs.
- **BR-008:** Secondary Corporate Sector Promotion.
- **KPI-004:** Target >= 5 qualified bilateral university MoUs signed per annum.
- **NFR-005:** Vitest covers tab state and hash-fragment targets. Playwright covers `/partnerships` and `/services#cars`, `#agriculture`, and `#events` in English and Arabic. Both run in the Specify-01 CI gate.
- **NFE-002:** Cumulative Layout Shift (CLS) < 0.05 during scroll and tab switching.

### Constitutional Constraints (Constitution v1.6.0)
- **Principle II:** Standalone React SPA served via Nginx. URL path prefix includes language (`/en/` and `/ar/`).
- **Principle VI:** Bilingual English and Arabic shipped together with RTL mirroring. Touch targets >= 44 CSS pixels. Respect `prefers-reduced-motion` during anchor scrolling.

---

## Edge Cases & Error Handling
1. **Unknown Hash Anchor:** If a visitor arrives at `/services#nonexistent`, the page defaults gracefully to the top of `/services` without throwing client exceptions.
2. **Deep-linking with Slow Network:** If an external link arrives with `#agriculture` while images are loading, the browser ensures the final scroll position locks correctly after media layout settles.
3. **Reduced Motion Accessibility:** If the user has `prefers-reduced-motion: reduce` enabled in their operating system, anchor scrolling must jump instantaneously rather than animating smoothly.

---

## Success Criteria & Measurable Outcomes
- **SC-001:** Tab switching between Schools and Universities occurs in < 20ms in client state.
- **SC-002:** 100% of direct hash links (`#cars`, `#agriculture`, `#events`) land at the exact target anchor.
- **SC-003:** CLS (Cumulative Layout Shift) score on `/partnerships` and `/services` is < 0.02.
- **SC-004:** All 8 blueprint stages render complete bilingual descriptions verified by academic stakeholders.
