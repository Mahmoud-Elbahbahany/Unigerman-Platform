# Comprehension Test Report: Institutional Partnerships and Corporate Sectors

**Target Document**: `specs/009-partnerships-corporate/plan.md`  
**Reviewer**: `egm-comprehension` (Naive Reader Persona)  
**Target Scope**: FeatureRange (lines 1..46) & DetailedRange (lines 47..95)  
**Standard**: Self-containment & clarity (Zero Assumed Institutional Knowledge)

---

## What This Feature Does (Naive Reader Paraphrase)

This feature adds two public web pages to the UniGerman website, available in both English and Arabic. 

The first page is an "Institutional Partnerships" portal located at `/en/partnerships` and `/ar/partnerships`. When a visitor arrives, it first presents a step-by-step roadmap for universities wanting to set up an accredited German Faculty in Egypt. The roadmap outlines eight sequential stages from initial feasibility to dual-degree graduation. Each stage can be expanded to show specific requirements and an estimated planning window. A visitor can also toggle a view to read about partnership options for secondary schools (such as German language lessons and teacher training). The page includes a form where university deans and school officials can submit an inquiry expressing interest.

The second page is a "Services" page at `/en/services` and `/ar/services` that introduces three commercial business arms: car trading and rental, agricultural land development, and educational event management. Visitors can click direct links or visit addresses with specific tags (like `#cars`, `#agriculture`, or `#events`) to scroll directly to those sections.

The feature only adds frontend visual pages and text. It does not store submitted inquiries in a database, does not set up a mailbox, does not accept payments, and does not build a backend dashboard. If someone submits an inquiry before the backend system is built to receive it, the page tells them to try again later.

---

## How It Works Technically (Naive Reader Paraphrase)

The feature is built entirely inside the client Single-Page Application (SPA) using React 19, TypeScript, and Tailwind CSS. No new backend Python or Django services, databases, or API routes are created.

All written content—the eight roadmap steps, school descriptions, and the three corporate overviews—is stored as static text inside bilingual dictionary files in the frontend repository (`en` and `ar`). When a visitor toggles between "Universities" and "Schools", React changes the displayed content in memory using local component state, taking less than 20 milliseconds without reloading the browser or altering the URL.

When a user visits the services page with an anchor link (such as `#cars`), the browser scrolls down to that section heading after the page layout finishes settling. If the visitor's operating system requests reduced motion, the page jumps instantly rather than animating. If an unrecognized tag is used, the page simply remains at the top.

The institutional inquiry form gathers five fields: institution name, sender role, audience type, intent description, and page language. When submitted, a small client helper attempts to send this data via an HTTP POST request to an endpoint at `/api/v1/leads/`. Because that endpoint belongs to a future feature and is not yet implemented, the submission fails and the form displays a retry notification while keeping the user's entered text intact.

Automated tests in Vitest verify that the audience switch works without changing the address, that all eight roadmap steps exist in order in both languages, and that link tags scroll to the proper sections.

---

## Comprehension Findings & Ambiguities

### Finding Comp-1: Unexplained Institutional Acronyms and Frameworks
- **Severity**: 🟡 Major
- **Affected Scope**: Line 9 ("German Faculty blueprint"), Line 15 ("specs/003-spa-foundation-i18n"), Line 27 ("prefers-reduced-motion")
- **Naive Reader Observation**: The document assumes deep prior knowledge of external institutions, platform history, and browser specifications. "German Faculty blueprint" appears without defining what a German Faculty is or what authority governs its accreditation. The text references `specs/003-spa-foundation-i18n` without explaining what routing patterns or language providers it exports. Acronyms like SPA, RTL, and CLS are used without definition.
- **Clarification Needed**: Add a brief glossary or inline definitions explaining the German Faculty concept, expand acronyms on first use, and specify the imported route utilities directly.

### Finding Comp-2: Ambiguous Meaning of "Guidance Planning Window"
- **Severity**: 🟡 Major
- **Affected Scope**: Line 9 ("planning window marked as guidance"), Line 19 ("blueprint completeness")
- **Naive Reader Observation**: The document states that each blueprint step has a "planning window marked as guidance" but never defines what a guidance window looks like. Is it a date range, a number of months, a semester count, or an arbitrary descriptive string? The reader cannot verify whether `"Q1-Q2"`, `"6–12 months"`, or `"Subject to Ministry review"` qualifies as valid content.
- **Clarification Needed**: Explicitly define the data format and semantic expectations for planning windows in the plan summary, confirming that it is an editorial string and giving concrete bilingual examples.

### Finding Comp-3: Unclear Network Behavior for Future Shared Lead Path
- **Severity**: 🟡 Major
- **Affected Scope**: Line 9 ("submits only to the later shared lead contract... visitor sees a retry message"), Line 75 (`submitInquiry.ts`)
- **Naive Reader Observation**: The text states that the inquiry form "submits only to the later shared lead contract" and shows a "retry message" until that path accepts it. A developer reading this cannot tell what `submitInquiry.ts` actually does today: Does it execute a real `fetch('/api/v1/leads/')` that will fail with an HTTP 404/500? Does it stub the network call with a mock function? Does it validate inputs with Zod before attempting to send?
- **Clarification Needed**: Clarify whether `submitInquiry.ts` executes an actual HTTP request via the platform `apiClient` or operates as an interface stub, and define the exact HTTP response codes that trigger the retry state versus success state.

### Finding Comp-4: Undefined Transition Mechanics for Fragment Anchors
- **Severity**: 🟢 Nit
- **Affected Scope**: Line 9 ("exposes #cars, #agriculture, and #events, including direct visits and reduced-motion jumps")
- **Naive Reader Observation**: The text mentions "reduced-motion jumps" and "settling after layout" without explaining how this is accomplished in a React SPA. In typical SPAs, navigating to a hash fragment on a page that is still rendering components often fails because the DOM elements do not exist yet when the route mounts.
- **Clarification Needed**: Explicitly state the technical mechanism used (e.g., a `useEffect` layout hook checking `document.getElementById` and observing image load events or media dimensions) to ensure implementers do not rely on standard browser anchor jumps that fail on initial mount.
