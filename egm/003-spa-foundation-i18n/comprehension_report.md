# Goldfish Review Report: Comprehension Test (Stage 6)

**Target Document**: `specs/003-spa-foundation-i18n/plan.md` (Full Document: Lines 1–224)  
**Evaluation Lens**: `egm-comprehension` (Naive Reader Persona — Zero Institutional Knowledge)  
**Evaluation Mode**: REVIEW (Self-containment, clarity, unstated prerequisites, unlinked acronyms)

---

## Paraphrase

### What this proposes
This plan proposes building a client-side Single-Page Application (SPA) using React 19.3.1, Vite, and TypeScript within `frontend/`, hosted as static files behind an Nginx web server. The frontend handles bilingual routing (`/en/` and `/ar/`) using React Router and `react-i18next`, with dynamic RTL layout flipping and Cairo/Almarai Arabic typography. It interfaces over HTTPS with a Django REST Framework backend to fetch catalog categories and products, managing client-side data fetching and screen states (*loading*, *empty*, *error*, *success*) via TanStack Query v5. Additionally, it implements instant in-memory category filtering across 11 category pills and exact string-based EGP price formatting without floating-point math, backed by Vitest unit tests and Playwright pre-release gates.

### How the existing system works, per this document
According to this document, the legacy platform relied on a SvelteKit Server-Side Rendering (SSR) architecture that suffered from hydration timing race conditions, intermittently producing false 404 "Product Not Found" blinks when users directly accessed deep links like `/products/<slug>`. The previous implementation also exhibited translation leakage where English UI chrome appeared in Arabic views, along with physical directional margins that broke right-to-left layout symmetry for Egyptian users. The backend currently exposes Django REST Framework REST JSON endpoints for categories and products, while SSR is explicitly deprecated and excluded from the new frontend.

---

## Prioritized Findings (Blockers -> Major -> Nits)

### 🔴 Blockers
*None detected during comprehension audit.*

---

### 🟡 Major Findings

#### 1. COMP-01: Unlinked and Undefined Project Requirement & Traceability Codes
* **Severity**: Major
* **Affected Scope**: [plan.md#L11](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/003-spa-foundation-i18n/plan.md#L11), [plan.md#L18-L19](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/003-spa-foundation-i18n/plan.md#L18-L19), [plan.md#L46](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/003-spa-foundation-i18n/plan.md#L46), [plan.md#L67](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/003-spa-foundation-i18n/plan.md#L67), [plan.md#L71](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/003-spa-foundation-i18n/plan.md#L71), [plan.md#L90-L94](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/003-spa-foundation-i18n/plan.md#L90-L94), [plan.md#L98](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/003-spa-foundation-i18n/plan.md#L98), [plan.md#L151](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/003-spa-foundation-i18n/plan.md#L151), [plan.md#L203](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/003-spa-foundation-i18n/plan.md#L203) (`CMP-001`, `CMP-008`, `CMP-002`, `BR-009`, `RSK-003`, `RSK-005`, `KPI-003`, `KPI-005`, `NFR-001`, `NFR-002`, `SC-001`–`SC-007`, `ADR-002`)
* **Discrepancy Description & Rationale**: The document frequently cites project-specific tracking IDs (e.g., `CMP-001`, `BR-009`, `RSK-003`, `NFR-001`, `ADR-002`) as authoritative constraints and rationales without defining what these codes represent, linking to a requirements traceability matrix, or referencing the source ADRs/specifications. To a fresh reader without historical context, these tags are opaque identifiers that cannot be validated or cross-referenced.

#### 2. COMP-02: Ambiguity in Domain / Origin Topology for Credentials & SameSite Cookies
* **Severity**: Major
* **Affected Scope**: [plan.md#L67-L77](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/003-spa-foundation-i18n/plan.md#L67-L77) (Proposed Architecture) & [plan.md#L112-L115](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/003-spa-foundation-i18n/plan.md#L112-L115) (Constitution Check: Principles II, III, V)
* **Discrepancy Description & Rationale**: The architecture diagram depicts `Browser` talking to `Frontend Host (CMP-008)` for static assets and directly to `Backend Host (CMP-002)` for REST JSON calls over HTTPS with credentials. However, the document does not clarify the production origin/domain strategy. Because Principle III mandates `SameSite` cookies and `credentials: 'include'`, a naive reader cannot determine whether Nginx in production reverse-proxies `/api/v1/` to the backend (single-origin) or if cross-origin requests with custom cookie domains are used. This leaves the interaction between Vite's dev proxy (line 148) and production Nginx configuration (`nginx.conf`, line 152) ambiguous.

#### 3. COMP-03: SEO / Search Indexing Contradiction on Pure Client-Only SPA
* **Severity**: Major
* **Affected Scope**: [plan.md#L18-L22](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/003-spa-foundation-i18n/plan.md#L18-L22) (Problem Statement)
* **Discrepancy Description & Rationale**: The problem statement notes that the legacy SvelteKit hydration issue was "poisoning search engine indexing" on direct product links, yet proposes replacing SSR entirely with a client-only static SPA (`try_files $uri $uri/ /index.html`). For a fresh engineer, a client-only SPA with no pre-rendering or SSR presents known indexing challenges for web crawlers. The plan does not explain how moving to a purely client-rendered SPA addresses the stated search engine indexing problem, or whether public search indexing for direct product links is out of scope / handled through alternative mechanisms.

---

### 🟢 Minor / Nit Findings

#### 4. COMP-04: Undefined DRF Acronym on First Appearance
* **Severity**: Nit
* **Affected Scope**: [plan.md#L38](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/003-spa-foundation-i18n/plan.md#L38)
* **Discrepancy Description & Rationale**: The acronym "DRF" is introduced on line 38 ("decimal price strings from DRF") without prior definition. It is only expanded later on line 72 as "Django REST Framework API". It should be expanded upon first use.

#### 5. COMP-05: Missing Cross-Reference / Enumeration for 11 Categories and 100 Services
* **Severity**: Nit
* **Affected Scope**: [plan.md#L11](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/003-spa-foundation-i18n/plan.md#L11), [plan.md#L37](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/003-spa-foundation-i18n/plan.md#L37), [plan.md#L58](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/003-spa-foundation-i18n/plan.md#L58), [plan.md#L102](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/003-spa-foundation-i18n/plan.md#L102), [plan.md#L222](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/003-spa-foundation-i18n/plan.md#L222)
* **Discrepancy Description & Rationale**: The plan specifies hard numbers for domain entities ("11 category pills", "100 standardized educational services") across multiple sections, but does not enumerate the 11 categories or link to the data model/contracts where these categories and catalog items are formally defined.
