# Feature Specification: Institutional Partnerships and Corporate Sectors

**Feature Branch**: `009-partnerships-corporate`

**Created**: 2026-11-28

**Status**: Draft

**Input**: User description: "Specify-09-institutional-partnerships-and-corporate-sectors.md"

## Clarifications

### Session 2026-11-28

- Q: Which audience is shown when someone first opens the partnerships page? → A: Universities, because university memoranda are the primary outcome.
- Q: Must each blueprint step publish a fixed number of months? → A: No. Each step shows one planning window marked as guidance. Acceptance checks that the window is present in both languages, not a specific duration.
- Q: What happens to an institutional inquiry before the shared lead path can accept it? → A: The visitor can complete the inquiry on the partnerships page. It is received only when the shared lead path accepts it. Otherwise they see a plain retry message. No separate mailbox and no payment.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - University dean reviews the German Faculty blueprint (Priority: P1)

A private-university dean, trustee, or board member in Egypt opens the partnerships experience and reviews an eight-step blueprint for establishing an accredited German Faculty, from feasibility through a signed memorandum of understanding and alumni pathways. German academic partners, including MCI, are readers of the same presentation, not a separate product. The dean can start an institutional inquiry from that page.

**Why this priority**: Bilateral university partnerships are the primary commercial outcome of this feature. The annual target is at least five qualified university memoranda of understanding. Study-in-Germany services and university partnerships remain the primary navigation of the platform.

**Independent Test**: Open the English and Arabic partnerships pages, select Universities, and confirm all eight phases show a description, the accreditation or regulatory milestone for that phase, and a time expectation. Start the institutional inquiry and confirm the visitor can submit it and sees a clear result.

**Acceptance Scenarios**:

1. **Given** a visitor opening the partnerships page for the first time, **When** the page is shown, **Then** the Universities presentation is active. Switching to Schools or back to Universities replaces that presentation in place, in under 20 milliseconds, without reloading the page or changing the partnerships address.
2. **Given** the Universities presentation in Arabic, **When** the visitor reads the eight-step roadmap, **Then** the sequence flows from right to left, numbering stays clear, Arabic terms are complete, and no label is cut off.
3. **Given** any blueprint step, **When** the visitor expands it with a pointer or keyboard, **Then** the regulatory and academic deliverables for that step are shown, focus remains visible, and the control can be collapsed again.

---

### User Story 2 - School leader reviews a German pathway (Priority: P2)

An international or national secondary school leader (IGCSE, American, or Thanaweya Amma) opens the Schools presentation to see how German language integration, teacher training, and a direct university pathway would work for their school, and can start the same institutional inquiry.

**Why this priority**: Schools are a defined audience of the partnerships portal and a feeder into university partnerships. They do not replace the dean journey as the primary outcome.

**Independent Test**: On the English and Arabic partnerships pages, select Schools and confirm the school-specific offer is shown in full, distinct from the university blueprint, with a working inquiry action.

**Acceptance Scenarios**:

1. **Given** the partnerships page, **When** the visitor selects Schools, **Then** the page presents German language integration, teacher training, and a university pipeline for secondary schools, in the active language.
2. **Given** the Schools presentation, **When** the visitor starts an institutional inquiry, **Then** the inquiry identifies the sender as a school audience and confirms the outcome of the submission.

---

### User Story 3 - Commercial visitor lands on a corporate sector (Priority: P2)

A commercial visitor interested in vehicle rental, agricultural investment, or educational exhibitions follows a direct address that names that sector and arrives with the matching section heading in view. The same movement works from links on the services page. Cars, agriculture, and events stay secondary sections; they do not take over primary navigation.

**Why this priority**: Diversified corporate arms need a credible public presence, while remaining secondary to study-in-Germany and university partnerships.

**Independent Test**: In a fresh visit, open the English services address ending in the agriculture fragment and confirm the page settles with the Agricultural Investment heading in view. Repeat for cars and events, in English and Arabic.

**Acceptance Scenarios**:

1. **Given** a direct visit to the services page with the cars fragment, **When** the page is shown, **Then** the view moves to the cars section with its heading visible, without a visible jump or a failed page.
2. **Given** the visitor is already on the services page, **When** they choose Agricultural Investment, **Then** the address updates to the agriculture fragment and the view moves cleanly to that section.
3. **Given** a 375 pixel-wide screen, **When** the visitor views the corporate sections, **Then** images fit the width and the page does not scroll sideways.
4. **Given** Arabic is active, **When** the visitor reads any corporate section, **Then** the layout mirrors for right-to-left reading and executive copy remains fully readable.

---

### Edge Cases

- An unknown fragment on the services page (for example a fragment that matches no section) leaves the visitor at the top of the services page and does not show an error screen.
- A direct fragment link that arrives while images are still loading ends with the named section locked in view after the layout settles, rather than stopping short of the heading.
- When the visitor has asked the system to reduce motion, movement to a named section jumps immediately instead of animating.
- Switching Schools and Universities, and moving to a named section, does not shift surrounding content. Cumulative layout shift on the partnerships and services pages stays under 0.02, and under 0.05 while switching tabs or scrolling to a section.
- A very long Arabic or English step title wraps, and the full wording remains available.
- If the shared inquiry path cannot accept a submission, the visitor sees a plain explanation and a way to try again. A successful submission states that the inquiry was received. The page does not imply that a memorandum is already signed.
- Primary controls, including tabs and the inquiry action, are at least 44 pixels on the shortest side and work with a keyboard and a screen reader. Icon-only controls have an accessible name.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The platform MUST offer an Institutional Academic Partnerships experience at the partnerships address in both English (`/en/partnerships`) and Arabic (`/ar/partnerships`).
- **FR-002**: The partnerships experience MUST offer two audiences the visitor can switch between without a page reload: Schools and Universities. The active audience MUST be obvious. The first view MUST be Universities. Switching audiences MUST NOT change the partnerships address.
- **FR-003**: The Schools audience MUST explain German language integration, teacher training, and a direct university pathway for international and national secondary schools, including IGCSE, American, and Thanaweya Amma.
- **FR-004**: The Universities audience MUST present an executive eight-step German Faculty cooperation blueprint, in English and Arabic, in this order: (1) Institutional Feasibility and Strategic Alignment; (2) Curriculum Compatibility and Dual-Degree Framework; (3) Ministry of Higher Education and Supreme Council of Universities regulatory licensing; (4) German academic partner twinning, including MCI and partner universities; (5) Faculty training, exchange, and German accreditation; (6) Student intake, language foundation from A1 to B2, and Studienkolleg equivalency; (7) Turnkey academic delivery and quality auditing; (8) Dual degree issuance and German labor-market alumni pathways.
- **FR-005**: Each blueprint step MUST show a short description, the accreditation or regulatory milestone, one planning window marked as guidance rather than a contractual duration, and expandable regulatory and academic deliverables. Acceptance of the window checks that it is present and complete in English and Arabic, not that it equals a fixed number of months.
- **FR-006**: The partnerships experience MUST provide an executive inquiry action for schools and universities. The visitor MUST be able to enter the institution, the sender’s role, the audience (school or university), and the intent on the partnerships page. The inquiry is received only when the platform’s shared lead path accepts it. If that path cannot accept it, the visitor sees a plain explanation and a way to try again. This feature MUST NOT introduce a separate mailbox, a partnership tracking office, or online payment for institutional retainers.
- **FR-007**: The platform MUST present three secondary corporate sectors on the services address: car trading and rental (commercial fleet leasing and luxury rentals) at the cars fragment, agricultural land reclamation and investment (sustainable desert farming in Egypt) at the agriculture fragment, and international educational fair and exhibition management at the events fragment.
- **FR-008**: A direct visit to `/en/services` or `/ar/services` with `#cars`, `#agriculture`, or `#events` MUST bring that section’s heading into view after the page is ready. Choosing a sector from the page MUST update the address fragment and bring the same heading into view.
- **FR-009**: English and Arabic MUST both be available for every partnerships and services section in this feature. Arabic MUST use right-to-left mirroring. The visitor’s language MUST appear in the address.
- **FR-010**: Study-in-Germany and university partnerships MUST remain the primary navigation. Cars, agriculture, and events MUST remain secondary sections on the services page (assumption ASM-004).
- **FR-011**: Automated checks in the project quality gate MUST cover audience switching and the three named service fragments, and a browser pass MUST cover the partnerships page and each services fragment in English and Arabic before release.
- **FR-012**: Traceability only. This feature records business outcomes BR-006 and BR-008, published requirements FR-016 and FR-017, and annual target KPI-004 (at least five qualified bilateral university memoranda). It adds no behavior beyond FR-001 through FR-011.

### Key Entities

- **Partnership audience**: Schools or Universities. Determines which presentation is shown and how an inquiry is labeled.
- **Blueprint step**: One of the eight ordered phases. Holds a bilingual title, description, accreditation or regulatory milestone, time expectation, and expandable deliverables.
- **Institutional inquiry**: A request started from the partnerships page by a school or university leader. Holds institution, role, audience, and intent. Follow-up lives in the shared lead path, outside this feature.
- **Corporate sector**: One of cars, agriculture, or events. Holds a bilingual executive summary, imagery, and a stable address fragment on the services page.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Switching between Schools and Universities completes in under 20 milliseconds without reloading the page.
- **SC-002**: Every direct visit to the cars, agriculture, and events fragments, in English and Arabic, finishes with that section’s heading in view.
- **SC-003**: Cumulative layout shift on the partnerships and services pages stays under 0.02, including during audience switches and movement to a named section (movement itself stays under 0.05).
- **SC-004**: Academic stakeholders confirm that all eight blueprint stages show complete English and Arabic descriptions, milestones, and a planning window marked as guidance. The check passes when each window is present and readable in both languages. It does not require a predetermined number of months.
- **SC-005**: A dean can review the full blueprint and submit an institutional inquiry in one sitting, in either language, without contacting support to find the inquiry action.
- **SC-006**: The public site continues to support the business target of at least five qualified bilateral university memoranda in a year by giving deans a complete, bilingual blueprint and a working inquiry. Signing the memoranda remains an offline institutional process.

## Assumptions

- The public site shell, language in the address, and English/Arabic switching already exist from the earlier foundation work. This feature adds the partnerships and corporate-sector content on top of that shell.
- Constitution rules that apply here are the language-prefixed public addresses, English and Arabic shipped together with Arabic mirroring, touch targets of at least 44 pixels, keyboard access, and respect for reduced-motion preferences. No staff administration screen is part of this feature.
- Prof. Tarek (the university decision-maker persona), Egyptian university stakeholders, and German partners including MCI are audiences of the same partnerships presentation.
- Inquiry storage, assignment, and staff follow-up are provided by the later unified lead capability. This feature starts that inquiry and shows acceptance or a retry. It does not build a partnership pipeline.
- Institutional retainers are agreed offline. This feature does not collect payment.
- Each blueprint step shows one planning window marked as guidance for executives. The window is editorial content. It is not a contractual deadline and not a fixed duration that this specification freezes in advance.
- Corporate sector copy is promotional. It does not accept vehicle bookings, land purchases, or exhibition registrations inside this feature.
- Primary navigation continues to favor study-in-Germany and university partnerships over the three corporate sections.
