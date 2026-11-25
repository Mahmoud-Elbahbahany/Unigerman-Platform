# Business Requirements Document (BRD)
## Project: UniGerman Platform
> Version: 1.0 · Date: 2026-11-23 · Author: AI Senior Business Analyst · Depth: Standard  
> Inputs: `Docs/01-website-overview-and-architecture.md`, `Docs/02-page-breakdown-and-content.md`, `Docs/03-course-and-service-catalog.md`, `Docs/04-technical-and-ux-analysis.md`, `Docs/README.md`

---

## 1. Executive Summary

**UniGerman** (`https://unigerman.education/`) is an educational consultancy, institutional partnership management platform, and e-commerce service portal based in Cairo, Egypt (operating as **UniGerman Egypt** / **يوني جيرمان مصر**). Unlike conventional educational agencies that operate as opaque lead-generation funnels with hidden fees, UniGerman pioneers a transparent **direct e-commerce service model** in Egypt:
- **100 standardized educational, relocation, visa, document, and language products** available for direct online purchase.
- Upfront pricing denominated in Egyptian Pounds (**EGP 450.00** to **EGP 45,500.00**).
- Dynamic client-side shopping cart and streamlined 2-step checkout (`/create-order`).
- Institutional bridge operating as the **official partner of MCI in Egypt**, facilitating an 8-step blueprint to establish German Faculties at Egyptian universities.
- Diversified secondary corporate divisions: vehicle trading & rentals, agricultural land development, and exhibition management.

This document defines the business requirements, stakeholder needs, regulatory boundaries, business rules, and target KPIs required to stabilize, harden, and scale the UniGerman platform.

---

## 2. Project Background & Strategic Context

Egypt represents one of the largest source markets in the MENA region for higher education in Germany, driven by Germany’s tuition-free or low-cost state university system and global reputation in engineering, medicine, and applied sciences. However, Egyptian applicants face formidable barriers:
1. **Linguistic hurdles:** Reaching CEFR B2/C1 levels (TestDaF, Goethe-Zertifikat).
2. **Academic certification:** Navigating the German Academic Evaluation Centre (APS) and UniAssist VPD validations.
3. **Financial & Visa bureaucracy:** Opening German blocked bank accounts (*Sperrkonto* ~€11,900+), securing statutory German health insurance (*Krankenkasse*), and securing elusive visa interview appointments at the German Embassy in Cairo.
4. **Agency exploitation:** Traditional local agencies charge arbitrary, non-transparent fees while pushing students toward low-tier private colleges that pay high recruitment commissions.

UniGerman was created to dismantle these barriers by productizing every step of the migration journey into transparent, self-contained offerings with fixed EGP pricing, while simultaneously establishing institutional double-degree pipelines between Egyptian and German universities.

---

## 3. Business Objectives

The platform aims to achieve the following measurable objectives over the next 12 months:
- **OBJ-001 (Market Leadership):** Establish UniGerman as Egypt's top recognized e-commerce portal for German educational migration services, serving over 1,500 students annually.
- **OBJ-002 (E-Commerce Conversion):** Increase online checkout completion rates by 35% through seamless local payment integration and cart UX optimization.
- **OBJ-003 (Institutional Growth):** Facilitate at least 5 bilateral university MoUs and 10 school pathway agreements utilizing the 8-step German Faculty blueprint.
- **OBJ-004 (Platform Reliability & SEO):** Eliminate hydration failures on direct URLs, achieve a sub-1.2-second page load speed, and achieve full search engine indexing across all 100 service landing pages.
- **OBJ-005 (Regulatory Compliance):** Ensure 100% adherence to Egyptian Consumer Protection Law No. 181 of 2018 and secure student PII data transmission standards.

---

## 4. Scope

### 4.1 In Scope
- Full bilingual (English / Arabic RTL) responsive e-commerce experience powered by UnoCSS and the Cairo typeface.
- Service catalog featuring 100 products categorized into 11 distinct operational sectors with client-side category filtering.
- Dynamic product detail pages (`/products/<slug>`) with high-resolution PocketBase media, detailed scope descriptions, and interactive quantity steppers.
- Shopping cart state management: isolated fresh sessions, dynamic quantity adjustments, and item removal controls.
- Two-step checkout funnel (`/create-order`) collecting student credentials and billing details with affirmative legal consent.
- Integration of Egyptian digital payment gateways (Paymob, Visa/Mastercard, Fawry, and Mobile Wallets/InstaPay).
- Student authentication (`/login`, `/register`, `/profile`) with secure token storage and password recovery (`/forgot-password`).
- Institutional Partnerships portal (`/partnerships`) with interactive tabbed navigation (Schools vs. Universities) detailing the 8-step German Faculty roadmap.
- Multi-branch contact and inquiry handling for New Cairo and Maadi physical branches.
- Technical remediation: SSR hydration race condition resolution, automated sitemap generation, and SEO robots configuration.

### 4.2 Out of Scope
- Direct sovereign issuance of German visas or passports (exclusive jurisdiction of the German Embassy and Federal Foreign Office).
- Guarantees of 100% visa issuance or university admission (expressly disclaimed under Egyptian law).
- Direct real-time airline flight booking and ticketing engines.
- Autonomous real-time banking operations for *Sperrkonto* accounts (UniGerman provides advisory and liaison setup with certified providers like Expatrio/Fintiba, not direct custody of funds).

---

## 5. Stakeholder Analysis

### 5.1 Stakeholder Register

| ID | Stakeholder | Role | Power | Interest | Key Concerns | Engagement Strategy |
| :---: | :--- | :--- | :---: | :---: | :--- | :--- |
| **STK-01** | Executive Leadership (Hussein Haggag) | Platform Owner / CEO | **High** | **High** | Brand credibility, revenue growth, institutional partnership delivery, operational efficiency. | Weekly executive reporting; direct milestone sign-offs. |
| **STK-02** | Prospective Students (Karim) | Primary End-User | **Low** | **High** | Clear requirements, transparent pricing, ease of booking, visa and admission certainty. | Intuitive UX, transparent catalog, instant cart feedback, self-service profile. |
| **STK-03** | Parents & Financial Sponsors | Decision Influencer / Payer | **Medium** | **High** | Total cost predictability, child safety, legal compliance, physical office accessibility. | Dedicated parent consultations, transparent EGP pricing, branch consultation access. |
| **STK-04** | Egyptian Partner Universities | Institutional Client | **High** | **High** | Accreditation rigor, dual-degree curriculum viability, legal MoU frameworks. | Structured 8-step roadmap, dedicated institutional liaison. |
| **STK-05** | MCI & German University Partners | Strategic Academic Partner | **High** | **High** | Academic standards, student quality, bilateral compliance with German higher education law. | Dedicated partnership management, strict admission criteria. |
| **STK-06** | German Embassy Cairo & APS | External Regulatory Body | **High** | **Low** | Authenticity of student documents, adherence to visa and Sperrkonto protocols. | Strict document verification, anti-fraud compliance, standard checklists. |
| **STK-07** | Egyptian Regulatory Authorities | Legal & Consumer Regulator | **High** | **Low** | Compliance with Consumer Law 181/2018, e-commerce tax, and data protection. | Explicit 14-day refund policy, clear terms and conditions, opt-in consent. |
| **STK-08** | Payment Gateway Providers (Paymob) | Financial Vendor | **Medium** | **Medium** | Transaction volume, PCI-DSS compliance, dispute/chargeback rates. | Reliable API webhooks, secure checkout implementation. |

### 5.2 Power / Interest Grid

```mermaid
quadrantChart
    title Stakeholder Power / Interest Grid
    x-axis Low Interest --> High Interest
    y-axis Low Power --> High Power
    quadrant-1 Manage Closely
    quadrant-2 Keep Satisfied
    quadrant-3 Monitor
    quadrant-4 Keep Informed
    "Executive Leadership": [0.95, 0.95]
    "MCI & German Partners": [0.88, 0.85]
    "Egyptian Partner Universities": [0.82, 0.80]
    "German Embassy & APS": [0.25, 0.90]
    "Egyptian Regulatory Authorities": [0.30, 0.85]
    "Students (Karim)": [0.90, 0.35]
    "Parents & Sponsors": [0.85, 0.45]
    "Payment Gateway (Paymob)": [0.55, 0.50]
```

---

## 6. Target Audience, Personas & User Journeys

### 6.1 Audience Breakdown
- **Primary:** Egyptian secondary school graduates (Thanaweya Amma, IGCSE, American Diploma, STEM, Abitur) and university graduates seeking study programs in Germany.
- **Secondary:** Parents and financial sponsors in Egypt; Egyptian higher education institutions seeking German dual-degree faculties.
- **Tertiary:** German academic partners seeking qualified MENA student pipelines.

### 6.2 Key Personas

| Attribute | Persona 1: Karim (The Aspiring Student) | Persona 2: Dr. Mona (The Protective Parent) | Persona 3: Prof. Tarek (The University Dean) |
| :--- | :--- | :--- | :--- |
| **Demographics** | 18 years old, Cairo, Thanaweya Amma graduate (Math division). | 48 years old, Consultant Physician, Maadi, Cairo. | 56 years old, Dean of Engineering, Private University in New Cairo. |
| **Goals** | Secure Studienkolleg T-Kurs admission; learn German to B2; obtain student visa. | Ensure daughter's safety in Munich; guarantee legitimate housing and blocked account setup. | Establish an internationally accredited German Engineering division with dual degrees. |
| **Frustrations** | Opaque agency pricing; embassy waitlist anxiety; fear of rejection. | Unclear total costs; hidden agency commissions; fear of foreign housing scams. | Complex international legal frameworks; sluggish bilateral university negotiations. |
| **Tech Level** | High (Mobile-first, Instagram, WhatsApp, web-savvy). | Moderate (Laptop, mobile browser, WhatsApp, online banking). | Moderate (Desktop, email, formal PDF documentation). |
| **Key Offering** | *Complete Germany Study Plan*, *Goethe Exam Prep*, *Visa Solution*. | *Accommodation Guarantee Package*, *Blocked Account Setup*, *Parent Consultation*. | *University Partnership 8-Step Cooperation Blueprint*. |

### 6.3 Student User Journey & Friction Points

```mermaid
journey
    title Student End-to-End Migration Journey
    section Discovery
      Visit Landing Page: 5: Karim
      Switch to Arabic RTL: 5: Karim
      Browse 100-Product Catalog: 4: Karim
    section Evaluation
      Open Product Page: 3: Karim
      Review Transparent EGP Price: 5: Karim
      Click "Enroll Now": 4: Karim
    section Checkout
      Navigate to /create-order: 2: Karim
      Fill Student & Billing Info: 4: Karim
      Execute Payment: 2: Karim
    section Fulfillment
      Account Onboarding: 4: Karim
      Advisory Session at Branch / Zoom: 5: Karim
      Embassy & University Submission: 5: Karim
```

> **Identified Friction Points:**
> 1. *Direct Product URLs:* Visiting `/products/<slug>` directly from a link sometimes triggered false 404 "Product Not Found" before SvelteKit client-side store hydrated.
> 2. *Checkout Cart Control:* Users could not remove accidental items or alter quantities once on `/create-order`.
> 3. *Payment Execution:* Static checkout button lacked live local payment processing (Paymob/Fawry).

---

## 7. Business Requirements

### 7.1 Business Requirements Register

| ID | Requirement Statement | Priority | MoSCoW | Acceptance Criteria | Traces To |
| :---: | :--- | :---: | :---: | :--- | :---: |
| **BR-001** | **Bilingual E-Commerce Catalog:** The platform shall present 100 standardized educational and migration service products across 11 category filters in both English and Arabic. | Critical | Must | All 100 products load with valid titles, localized descriptions, categories, and verified EGP pricing; category filter pills isolate products instantly client-side. | Catalog Module |
| **BR-002** | **Dynamic Shopping Cart Management:** The system shall maintain an accurate, session-isolated cart that defaults to empty for new visitors, and allows dynamic quantity adjustments and item removals. | Critical | Must | Fresh sessions begin with 0 items; clicking "Enroll Now" reveals `- 1 +` stepper; header badge updates dynamically; items can be removed on checkout. | Cart Store |
| **BR-003** | **Streamlined 2-Step Checkout:** The platform shall provide a secure checkout flow collecting student identification and billing address, displaying line-item summaries and total EGP amounts. | High | Must | Form validates email and Egyptian phone numbers; terms agreement checkbox requires active user selection; order summary calculates correctly. | Checkout Module |
| **BR-004** | **Egyptian Payment Gateway Integration:** The system shall integrate localized Egyptian payment rails to execute transactions securely. | Critical | Must | Checkout supports Credit/Debit cards (Visa/Mastercard/Meeza), Mobile Wallets (Vodafone Cash, etc.), and Fawry pay codes via a certified PSP (Paymob). | Payment Gateway |
| **BR-005** | **Student Authentication & Portal:** The platform shall provide student account creation, secure login, protected profile viewing, and self-service password recovery. | High | Must | Users register with email/password; unauthenticated access to `/profile` redirects to login; `/forgot-password` route sends password reset tokens. | Auth Subsystem |
| **BR-006** | **Institutional Partnerships Portal:** The system shall provide an interactive presentation of partnership programs for Egyptian schools and universities, detailing the 8-step German Faculty blueprint. | High | Must | Tabbed interface toggles between Schools and Universities; 8-step roadmap renders all phases clearly in both languages. | Partnerships Page |
| **BR-007** | **Consumer Protection & Legal Compliance:** The platform shall enforce consumer rights under Egyptian Law 181/2018 and clearly disclose data sharing boundaries. | High | Must | `/refund-policy` explicitly outlines the 14-day window and non-refundable service exclusions; `/privacy-policy` outlines German bank/embassy sharing. | Legal Module |
| **BR-008** | **Secondary Corporate Sector Promotion:** The platform shall showcase UniGerman’s diversified commercial sectors (Cars, Agriculture, Events). | Medium | Should | `/services` renders dedicated sections for `#cars`, `#agriculture`, and `#events` with appropriate descriptions and inquiry CTAs. | Services Page |
| **BR-009** | **SEO & SSR Hydration Stability:** The platform shall guarantee robust server-side rendering for direct product URLs and provide standard search engine crawl files. | Critical | Must | Direct navigation to `/products/<slug>` renders HTTP 200 with complete product data in SSR markup; `/robots.txt` and `/sitemap.xml` return valid 200 responses. | Core Infrastructure |
| **BR-010** | **Multi-Branch Contact & Inquiry Routing:** The system shall display physical branch information and capture customer inquiries through a validated contact form. | Medium | Should | Displays New Cairo and Maadi office details, Google Maps references, direct phone, and sends validated inquiry form submissions to staff inboxes. | Contact Module |

### 7.2 Non-Functional Expectations

| ID | Expectation | Category | Target Metric |
| :---: | :--- | :--- | :--- |
| **NFE-001** | First Contentful Paint (FCP) | Performance | < 1.2 seconds on standard 4G mobile connections. |
| **NFE-002** | Cumulative Layout Shift (CLS) | Usability | CLS < 0.05, specifically eliminating layout jumps during `.reveal` scroll animations. |
| **NFE-003** | Directional Mirroring (i18n) | Accessibility | Zero horizontal scrollbars or clipped text when toggling between LTR and Arabic RTL. |
| **NFE-004** | Data Transmission Security | Security | 100% of traffic encrypted over HTTPS/TLS 1.3; sensitive student credentials encrypted at rest. |
| **NFE-005** | High Availability | Reliability | 99.9% uptime for catalog, checkout, and API endpoints. |

### 7.3 Business Rules (BRL)

- **BRL-001 (Refund Eligibility):** In accordance with Egyptian Consumer Protection Law No. 181 of 2018, clients may cancel a service order within 14 days of purchase. However, once preliminary operational work has been initiated (e.g., initial academic profiling completed, university application submitted to UniAssist, embassy appointment slot confirmed, or certified German translations commenced), the corresponding service fee is strictly non-refundable.
- **BRL-002 (Cart State Integrity):** Fresh browser sessions must initialize with a completely empty cart (`items = []`). Pre-populating default products without user interaction is strictly prohibited. Furthermore, checkout terms consent checkboxes must be unchecked by default, ensuring explicit affirmative consent.
- **BRL-003 (Currency & Pricing Standard):** All service catalog items must be quoted and billed in Egyptian Pounds (EGP). Any currency conversion for foreign payments must be calculated dynamically using official Central Bank of Egypt exchange rates.
- **BRL-004 (Data Sharing Authorization):** Student personal identifiable information (PII), academic transcripts, and financial records may only be transmitted to German educational institutions, UniAssist, authorized German blocked account providers, and the German Embassy after receiving authenticated digital consent from the student or legal guardian.

---

## 8. Business Model & Financials

### 8.1 Revenue Model
UniGerman operates a hybrid revenue model combining direct transactional e-commerce with high-value institutional consulting:
1. **Direct-to-Consumer (B2C) E-Commerce:** Fixed-fee standardized service purchases across 100 discrete offerings (EGP 450.00 – EGP 45,500.00).
2. **Institutional Retainers (B2B):** Consulting fees paid by Egyptian private universities for managing the 8-step roadmap to establish German Faculties.
3. **Corporate Sector Transactions:** Commissions and service fees from vehicle rental/trading, agricultural land development, and educational exhibition management.

### 8.2 Service Price Spectrum Summary

| Tier | Category / Package Type | Price Range (EGP) | Target Customer |
| :--- | :--- | :---: | :--- |
| **Tier 1: Entry Consultations** | Quick online sessions, CV review, diagnostic assessment | EGP 450 – EGP 1,900 | High school students exploring options. |
| **Tier 2: Single Service Execution** | APS prep, lease review, embassy interview coaching | EGP 2,350 – EGP 9,100 | Students managing parts of their own application. |
| **Tier 3: Comprehensive Packages** | Bachelor packages, Complete Visa solution, Blocked account setup | EGP 10,000 – EGP 21,000 | Core applicants wanting guaranteed execution. |
| **Tier 4: Turnkey VIP Concierge** | VIP Family relocation, Turnkey arrival, 1-Year Mentoring | EGP 32,000 – EGP 45,500 | High-net-worth families seeking full white-glove relocation. |

### 8.3 Cost Structure
- **Cloud & Digital Infrastructure:** SvelteKit hosting, PocketBase database, CDN bandwidth, domain registrations (~EGP 15,000 / month).
- **Payment Processing Fees:** PSP transaction fees (typically 2.75% + EGP 3.00 per transaction via Paymob).
- **Human Capital & Advisory:** German language instructors, certified academic counselors, and legal translation staff.
- **Physical Branch Facilities:** Lease and operational costs for New Cairo (Capital Mall) and Maadi (El Laselky) branches.

---

## 9. Constraints & Assumptions

### 9.1 Constraints
- **CON-001 (Regulatory Jurisdiction):** Must strictly adhere to Arab Republic of Egypt consumer laws and data regulations, with all contractual disputes adjudicated in Cairo courts.
- **CON-002 (Third-Party Visa Dependencies):** Platform operations cannot control the waitlist timeline or visa interview slot release schedules of the German Embassy in Cairo.
- **CON-003 (Tech Stack Specification):** Architecture is decoupled into a React 19.3 + Vite SPA frontend (Tailwind CSS, TanStack Query, react-i18next) and a separate Python 3.15.2 / Django 6.1.3 REST Framework backend with PostgreSQL 16+ (via PgBouncer), Celery background workers, and Redis caching. SvelteKit, PocketBase, and external S3 object stores are explicitly out of scope.

### 9.2 Assumptions Register

| ID | Assumption | Source | Risk If Wrong |
| :---: | :--- | :---: | :--- |
| **ASM-001** | UniGerman is a proprietary, revenue-generating commercial platform registered in Egypt. | Inferred from `Docs/` | Low. Stated across company charter and policies. |
| **ASM-002** | Local Egyptian payment gateway integration (Paymob) is intended to replace the static checkout button. | Inferred from `Docs/04` | Medium. Direct checkout fulfillment requires active payment processing. |
| **ASM-003** | PocketBase serves as the operational CMS and document store for catalog items. | Verified in `Docs/03` | Low. 100 items verified via live traversal. |
| **ASM-004** | Core business operations prioritize study-in-Germany services and MCI university partnerships over secondary divisions. | Verified in `Docs/01` | Low. Primary navigation and marketing center on education. |

---

## 10. Competitive Analysis

| Dimension | Traditional Egyptian Agencies | Independent Self-Apply (DAAD/Web) | **UniGerman Platform** |
| :--- | :--- | :--- | :--- |
| **Pricing Transparency** | Opaque; arbitrary quotes; hidden kickbacks. | Zero agency cost; high risk of costly errors. | **100% upfront EGP pricing on 100 standardized products.** |
| **Booking & Checkout** | In-person paper contracts; cash/cheque. | Manual portal-by-portal submissions. | **Full digital e-commerce cart and checkout.** |
| **Institutional Credibility** | Independent broker; no official German university ties. | Direct university access. | **Official partner of MCI in Egypt; 8-step German Faculty blueprint.** |
| **Service Scope** | Ad-hoc study counseling only. | Fragmented across dozens of German portals. | **Turnkey migration pipeline (A1 language to German housing & registration).** |
| **Local Physical Presence** | Single office or virtual brokers. | None. | **Two prime Cairo offices (New Cairo & Maadi).** |

---

## 11. SWOT Analysis

```mermaid
quadrantChart
    title UniGerman Strategic SWOT Analysis
    x-axis Low Relevance --> High Strategic Relevance
    y-axis Negative Factor --> Positive Factor
    quadrant-1 Strengths
    quadrant-2 Opportunities
    quadrant-3 Threats
    quadrant-4 Weaknesses
    "Strengths: 100 Transparent E-Commerce Products": [0.90, 0.88]
    "Strengths: Official MCI Egypt Partnership": [0.85, 0.82]
    "Strengths: Dual Cairo Branches (New Cairo & Maadi)": [0.75, 0.70]
    "Weaknesses: Direct URL SSR Hydration Bug": [0.88, 0.35]
    "Weaknesses: Missing Live Payment Gateway": [0.92, 0.25]
    "Weaknesses: Translation Leakage in Arabic Mode": [0.70, 0.40]
    "Opportunities: Dual-Degree German Faculties at Universities": [0.85, 0.75]
    "Opportunities: Secondary Corporate Sector Monetization": [0.60, 0.65]
    "Threats: German Embassy Cairo Visa Slot Scarcity": [0.95, 0.20]
    "Threats: EGP / Euro Currency Volatility": [0.75, 0.30]
```

---

## 12. Risk Assessment

| ID | Risk Event | Category | Likelihood (1–5) | Impact (1–5) | Score (L×I) | Mitigation Strategy | Owner |
| :---: | :--- | :---: | :---: | :---: | :---: | :--- | :--- |
| **RSK-001** | **German Embassy Visa Bottlenecks:** Student visa appointment waitlists extend beyond intake deadlines, causing student cancellations. | External / Operational | 4 | 5 | **20** | Early-warning booking advisory; explicit disclaimer of embassy delays in terms; APS prep fast-tracking. | Operations Lead |
| **RSK-002** | **Checkout Abandonment via Missing Payment Rails:** Students reach `/create-order` but drop off because local credit cards, mobile wallets, or Fawry are not supported. | Technical / Revenue | 4 | 4 | **16** | Integrate Paymob gateway immediately with automated SMS/email payment links as fallback. | Lead Developer |
| **RSK-003** | **Organic Traffic & Conversion Loss via SSR Hydration Bug:** Direct links to products show false "Product Not Found" errors to visitors from Google/social ads. | Technical / Marketing | 4 | 4 | **16** | Refactor SvelteKit `load()` functions to query PocketBase server-side in `+page.server.ts`. | Frontend Lead |
| **RSK-004** | **Currency Devaluation Impact:** EGP depreciation increases costs of Euro-denominated German partner services. | Financial | 3 | 4 | **12** | Review and adjust EGP catalog pricing on a quarterly schedule indexed to exchange rates. | Finance Lead |
| **RSK-005** | **Arabic Translation Leakage Damaging Brand:** Key UI elements displaying in English or literal translation (e.g. `إنشاء النظام`) erode user trust. | UX / Brand | 3 | 3 | **9** | Conduct complete i18n dictionary audit and enforce automated translation validation. | Localization Lead |

---

## 13. Feasibility Analysis (TEOS)

- **Technical (T): High Feasibility.** The platform already runs on modern SvelteKit and PocketBase. The required enhancements (SSR bug fix, cart store refinement, Paymob API integration, password reset) follow standard web development patterns.
- **Economic (E): High Feasibility.** The platform already has 100 packaged products with high profit margins (Tier 3 and 4 services). Modest development investment in checkout and SSR fixes directly drives revenue capture.
- **Operational (O): High Feasibility.** UniGerman already possesses physical branch offices (New Cairo & Maadi), administrative counseling staff, and active partnerships with MCI.
- **Schedule (S): High Feasibility.** Critical stabilization and payment integration can be executed within a 4-to-6-week sprint cycle.

---

## 14. Success Criteria & KPIs

| ID | Metric | Baseline | Target (6 Months) | Measurement Method | Traces To |
| :---: | :--- | :---: | :---: | :--- | :---: |
| **KPI-001** | Monthly Completed Online Orders | Current baseline | **+35% increase** | PocketBase order collection analytics | `BR-003`, `BR-004` |
| **KPI-002** | Checkout Cart Abandonment Rate | Estimated ~50% | **< 20%** | Web analytics checkout funnel tracking | `BR-002`, `BR-004` |
| **KPI-003** | Direct Product URL SSR Error Rate | Observed on direct nav | **0.00%** | SvelteKit server error logs | `BR-009` |
| **KPI-004** | Institutional Partnership Inquiries | Ad-hoc | **≥ 5 qualified MoUs/quarter** | CRM / Partnership inquiry inbox | `BR-006` |
| **KPI-005** | Catalog Page Performance Score | ~65 Mobile | **≥ 90 Google Lighthouse** | Core Web Vitals automated monitoring | `BR-001`, `BR-009` |

---

## 15. Implementation Milestones

```mermaid
gantt
    title UniGerman Platform Evolution Roadmap
    dateFormat YYYY-MM-DD
    section Phase 1: Stabilization & Bug Fixes
    SSR Hydration Fix in SvelteKit :p1_1, 2026-12-01, 14d
    Cart Store Isolation & Empty State :p1_2, 2026-12-05, 10d
    Arabic i18n Dictionary Audit :p1_3, 2026-12-10, 10d
    section Phase 2: Checkout & Payment Integration
    Paymob API & Webhook Integration :p2_1, 2026-12-20, 20d
    Checkout Line-Item Removal & Controls :p2_2, 2026-12-25, 12d
    Password Recovery Flow (/forgot-password) :p2_3, 2027-01-05, 14d
    section Phase 3: SEO & Institutional Expansion
    Sitemap & Robots Automation :p3_1, 2027-01-15, 10d
    Institutional Application Tracker Portal :p3_2, 2027-01-25, 25d
```

---

## Revision History

| Version | Date | Author | Description of Changes |
| :---: | :---: | :--- | :--- |
| **1.0** | 2026-11-23 | AI Senior Business Analyst | Initial Business Requirements Document generated from live website audit and confirmed discovery inputs. |
