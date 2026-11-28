# Critic Review Report: Institutional Partnerships and Corporate Sectors

**Target Document**: `specs/009-partnerships-corporate/plan.md` (FeatureRange: lines 1..46)  
**Standard**: `resources/document_standards/feature-spec-standard.md` & EGM Copy Editing Standards  
**Reviewers**: `egm-design` (Hostile Design Critic), `egm-structural` (Document Architect), `egm-style` (Technical Copy Editor)  
**Goldfish Context**: `specs/009-partnerships-corporate/*`, `.specify/memory/constitution.md`

---

## 1. Design & Architecture Critic Findings (`egm-design`)

### Finding DC-1: Unhandled Console Noise & Broken Network Telemetry on Orphaned Inquiry Submissions
- **Severity**: 🔴 Blocker
- **Affected Scope**: Section 1 (Summary, line 9), Section 2 (Technical Context, line 17), Section 3 (Constitution Check, line 38)
- **Rationale**: The plan specifies that `InquiryForm.tsx` dispatches submissions directly to a later shared lead path (`POST /api/v1/leads/`) which is deliberately unbuilt in this milestone. Firing network calls to an unrouted backend URL results in HTTP `404 Not Found` or network connection failures. In browser environments, unhandled 404/500 responses log red error events into the browser developer console and trigger synthetic error monitoring alerts. Furthermore, if a user repeatedly clicks the retry action, the client floods the server with orphaned POST requests. The architecture must explicitly define an error handling boundary in `submitInquiry.ts` that catches network rejection gracefully, suppresses unhandled runtime errors, and throttles retry attempts.

### Finding DC-2: Silent Failure Mode for Hash Anchor Routing under Async Hydration
- **Severity**: 🟡 Major
- **Affected Scope**: Section 1 (Summary, line 9), Section 2 (Technical Context, lines 25, 27)
- **Rationale**: React Single-Page Applications do not naturally preserve native browser hash navigation when pages are rendered asynchronously. When a visitor opens `/en/services#cars` directly, the browser attempts to scroll to `#cars` during initial HTML DOM parsing before React renders the `ServicesPage` component tree. If the target heading does not yet exist in the DOM, native scrolling silently aborts, leaving the user stranded at the top of the page. Relying on vague assertions like "after the page is ready" without specifying an explicit layout observer or scroll-restoration hook introduces an unmitigated client failure mode.

### Finding DC-3: Absence of Content Sanitization and Input Length Constraints
- **Severity**: 🟡 Major
- **Affected Scope**: Section 1 (Summary, line 9), Section 3 (Constitution Check, line 42)
- **Rationale**: The summary states the inquiry form collects "institution, role, audience, and intent". While `contracts/partnership-inquiry.json` defines minimal string lengths (`minLength: 1`), neither `plan.md` nor the technical context enforces maximum payload size, string trimming, or character allowlists. Allowing unconstrained free-text fields in a public client form creates potential cross-site scripting (XSS) vectors when reflected in confirmation messages, and risks oversized payloads failing downstream when the lead endpoint is implemented.

---

## 2. Structural & Layout Architect Findings (`egm-structural`)

### Finding ST-1: Missing Mandatory Specification Sections (Feature Spec Standard Violation)
- **Severity**: 🔴 Blocker
- **Affected Scope**: Entire FeatureRange (lines 1..46)
- **Rationale**: Under `resources/document_standards/feature-spec-standard.md`, a feature design document MUST include the following core structural sections:
  1. `## Problem Statement`: Defining the business problem, operational bottleneck, and user need.
  2. `## Goals & Non-Goals`: Clear enumeration of what the design delivers and explicitly excludes.
  3. `## Alternatives Considered`: Mandatory evaluation of rejected architectural options with technical rationale.
  4. `## Risks & Mitigations`: Identified security, operational, and complexity risks.
  Lines 1..46 jump directly from `## Summary` to `## Technical Context` and `## Constitution Check`, entirely omitting Problem Statement, Goals/Non-Goals, Alternatives Considered, and Risks & Mitigations. Although some alternatives appear in `research.md`, `plan.md` must be self-contained or explicitly integrate these standard sections.

### Finding ST-2: Missing Traceability References to Upstream Business Goals and FR Tokens
- **Severity**: 🟡 Major
- **Affected Scope**: Section 1 (Summary, lines 7–10)
- **Rationale**: The feature summary provides a high-level narrative but omits explicit tokenized traceability to the core requirements defined in `spec.md` (e.g., `FR-001` through `FR-011`, `BR-006`, `BR-008`, and `KPI-004`). Without explicit requirement mapping, automated validators and technical reviewers cannot audit whether the scope in `plan.md` comprehensively covers all specified behavior.

### Finding ST-3: Non-Standard Link Formatting in Header
- **Severity**: 🟢 Nit
- **Affected Scope**: Line 3 ("Spec: [spec.md](spec.md)"), Line 5 ("Input: Feature specification from `specs/009-partnerships-corporate/spec.md`")
- **Rationale**: The document uses inconsistent path referencing in the header metadata: line 3 uses a relative Markdown link `[spec.md](spec.md)` while line 5 uses an absolute repository path `specs/009-partnerships-corporate/spec.md`. Per project documentation standards, links should consistently use relative markdown file references or uniform repository-relative paths.

---

## 3. Style & Tone Copy Editor Findings (`egm-style`)

### Finding SY-1: Passive Voice and Indirect Implementation Phrasing
- **Severity**: 🟡 Major
- **Affected Scope**: Line 9 ("Universities is the first audience. Schools is a client-side switch...", "The university view is an eight-step German Faculty blueprint..."), Line 17 ("Inquiry rows are not stored in this feature.")
- **Rationale**: The prose relies heavily on weak passive constructions ("is the first audience", "is an eight-step", "are not stored"). Technical plans must use active, imperative phrasing to establish unambiguous engineering ownership (e.g., "Render Universities as the default audience view", "Implement the Schools toggle as client-side memory state", "Omit database persistence for inquiry submissions").

### Finding SY-2: Unquantified Editorial Terminology
- **Severity**: 🟢 Nit
- **Affected Scope**: Line 9 ("expandable deliverables", "planning window marked as guidance", "secondary corporate sections")
- **Rationale**: Terms like "secondary corporate sections" and "expandable deliverables" describe visual intent without specifying interface mechanisms. Replace descriptive adjectives with concrete UI terms (e.g., "collapsible accordion items", "subordinate navigation links", "non-binding advisory estimates").
