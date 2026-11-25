# Feature Specification Prompt: Multi-Branch Contact Routing, Consumer Legal Compliance & Automated SEO

> **Prompt File:** `Docs/Specify-prompts/Specify-10-contact-inquiries-legal-and-seo.md`  
> **Execution Order:** Step 10 of 10  
> **Suggested Branch Name:** `010-contact-legal-seo`  
> **Target Feature Directory:** `specs/010-contact-legal-seo`  
> **Prerequisites:** Step 01 (`specs/001-core-infrastructure`), Step 03 (`specs/003-spa-foundation-i18n`), and Step 08 (`specs/008-paymob-celery-worker`)  
> **Primary Components:** `CMP-001` (React SPA), `CMP-006` (Lead & Inquiry Engine), `CMP-007` (Celery Worker), `CMP-008` (Nginx & SEO Runtime)  
> **Primary Requirements & References:** `BR-007`, `BR-009`, `BR-010`, `FR-018`, `BRL-001`, `BRL-004`, `KPI-003`, `KPI-005`, `openapi.yaml` (`/contact/`), Constitution Principles I, II, III, V, VI, VII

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
UniGerman’s physical presence in Cairo (New Cairo Headquarters and Maadi branch) provides vital credibility to parents and sponsors who require in-person advisory sessions. The platform must clearly present branch locations, working hours, phone numbers, and maps, while offering a spam-protected, validated contact capture form routed asynchronously to staff via Celery. Furthermore, full legal compliance with **Egyptian Consumer Protection Law No. 181 of 2018** requires explicit, published terms detailing the 14-day cancellation policy, service exclusions, and student cross-border data transfer disclosures. Finally, to maximize search engine discoverability across Google, automated XML sitemaps indexing all 100 products and standardized `robots.txt` must be served.

### 2. Detailed Scope
- **In Scope:**
  - Multi-Branch Office Displays (`/contact`):
    - Physical Branch Profiles:
      - **New Cairo Headquarters:** Address, working hours (Sat–Thu: 10:00 AM – 7:00 PM), direct phone numbers, and interactive Google Maps reference.
      - **Maadi Branch:** Address, consultation hours, phone numbers, and location map.
    - Branch-Specific Inquiry Routing Form:
      - Fields: Full Name, Email, Egyptian Mobile Phone, Target Branch selection (`new-cairo` or `maadi`), Service Interest dropdown, Message text.
      - Client-side validation with React Hook Form + Zod.
      - Anti-spam safeguards: Hidden honeypot field and IP rate limiting (max 3 submissions / 10 minutes per IP).
  - Django Lead & Inquiry Subsystem (`CMP-006`):
    - PostgreSQL Model: `Inquiry`
      - `id` (UUID), `branch_id` (`new-cairo` / `maadi`), `name`, `email`, `phone`, `message`, `status` (choices: `new`, `contacted`, `closed`), `created_at`.
    - Endpoint `POST /api/v1/contact/`:
      - Validates payload, stores `Inquiry` in PostgreSQL.
      - Enqueues Celery task `dispatch_inquiry_notification` to notify branch advisors via transactional SMTP over TLS.
      - Returns immediate HTTP 201 Created with informative feedback.
  - Consumer Protection & Legal Pages (`BR-007`, `BRL-001`, `BRL-004`):
    - `/refund-policy`: Explicitly states the 14-day cancellation window under Law 181/2018; clearly enumerates non-refundable service exclusions once operational work has commenced (academic assessment completed, UniAssist application submitted, German embassy appointment locked, or certified translations initiated).
    - `/privacy-policy`: Discloses student PII processing rules and authenticated data sharing boundaries with German universities, UniAssist, blocked account banks (*Sperrkonto*), and the German Embassy.
    - `/terms`: Comprehensive general terms of service in both English and Arabic.
  - Automated Search Engine Optimization (SEO) Runtime (`BR-009`, `CMP-008`):
    - `/sitemap.xml`: Dynamically generated or automated static XML sitemap indexing 100% of the 100 service catalog pages (`/products/<slug>`), category landing views, institutional partnerships, and contact pages across both `/en/` and `/ar/` language prefixes.
    - `/robots.txt`: Standard crawl directives allowing indexing of public catalog routes while strictly disallowing `/api/`, `/staff-admin/`, and student `/profile` routes.
- **Analysis binding (must survive into spec.md):**
  - Sources: `BRD.md` `BR-007`, `BR-010`, `CON-001`, `CON-002`, `RSK-001`, stakeholders `STK-03`, `STK-06`, `STK-07`, branches in §8.3.
  - Publish New Cairo (Capital Mall) and Maadi (El Laselky) address, hours, phone, and map for Dr. Mona and other sponsors (`STK-03`).
  - `CON-001`: terms state that disputes are under Egyptian law and Cairo courts. `CON-002` and `RSK-001`: terms disclaim German Embassy Cairo visa-slot timing; the platform does not promise an interview date. `STK-06` and `STK-07` are why document authenticity and Law 181/2018 text must be explicit.
  - Privacy policy states when student data is shared with German banks or the embassy (`BRL-004`).
- **Out of Scope:**
  - Paid advertising tracking pixels (marketing team scripts injected via tag manager if desired).
  - Chatbot widget (inquiries handled via validated asynchronous form).

---

## User Scenarios & Acceptance Criteria

### User Story 1 — Prospective Parent Submits Inquiry to Maadi Branch (Priority: P1)
As a parent living in Maadi, I want to view the local office address and submit a consultation request so that an advisor can call me to book an in-person meeting.

**Independent Test:**
Navigate to `/ar/contact`. Select "Maadi Branch" in the dropdown, enter contact info, and submit the inquiry form. Verify the submission persists to PostgreSQL `inquiries`, returns a localized success banner, and Celery dispatches a notification email to the Maadi advisor.

**Acceptance Scenarios:**
1. **Given** valid inquiry details, **When** the user clicks "Send Inquiry", **Then** `POST /api/v1/contact/` is executed with CSRF header, returning HTTP 201 in < 40ms.
2. **Given** a bot filling out the hidden honeypot field, **When** submitted, **Then** the API silently rejects the lead without persisting to the database or alerting staff.
3. **Given** an inquiry targeting the Maadi branch, **When** persisted, **Then** Celery delivers an email alert to the Maadi intake team with customer contact details.

---

### User Story 2 — Student Reviews 14-Day Refund Policy & Exclusions (Priority: P1)
As a prospective applicant reviewing consumer protections, I want to read the refund policy before booking so that I know my rights under Egyptian law and understand when fees become non-refundable.

**Independent Test:**
Navigate to `/en/refund-policy` and `/ar/refund-policy`. Verify that both languages clearly outline the 14-day statutory cancellation right under Law 181/2018 alongside specific non-refundable service milestones.

**Acceptance Scenarios:**
1. **Given** a user viewing `/refund-policy`, **When** reading the terms, **Then** the text explicitly outlines the 14-day window and enumerates exclusions (UniAssist fees, translations, confirmed embassy slots).
2. **Given** Arabic mode, **When** navigated to `/ar/refund-policy`, **Then** the legal text is rendered in fluent, authoritative Arabic with proper legal terminology.

---

### User Story 3 — Search Engine Crawlers Index All 100 Products (Priority: P2)
As a search engine crawler (Googlebot), I want to retrieve `/sitemap.xml` and `/robots.txt` so that all 100 educational service landing pages are indexed for search results.

**Independent Test:**
Request `GET /sitemap.xml` and `GET /robots.txt`. Verify HTTP 200 responses. Parse `sitemap.xml` and verify it contains links for all 100 product slugs with `lastmod` timestamps in both `/en/` and `/ar/`.

**Acceptance Scenarios:**
1. **Given** an HTTP request for `/robots.txt`, **When** evaluated, **Then** it returns HTTP 200, allowing public routes and explicitly disallowing `/api/` and the allowlisted admin path.
2. **Given** an HTTP request for `/sitemap.xml`, **When** evaluated, **Then** it returns valid XML listing all 100 product URLs for both `/en/products/<slug>` and `/ar/products/<slug>`.
3. **Given** search engines querying product URLs from the sitemap, **When** crawled, **Then** each URL returns HTTP 200 with complete product meta tags.

---

## Requirements & Business Rules

### Functional & Technical Requirements
- **FR-018:** Inquiries submitted via `/contact` validated by Zod and DRF, stored in PostgreSQL, and queued for administrative notification via Celery.
- **BR-007:** Consumer Protection & Legal Compliance under Egyptian Law 181/2018.
- **BR-009:** SEO stability, `/robots.txt`, and `/sitemap.xml` returning valid 200 responses.
- **BR-010:** Multi-Branch Contact & Inquiry Routing for New Cairo and Maadi.
- **BRL-001:** 14-day refund window with operational work commencement exclusions.
- **BRL-004:** Authorized cross-border data transfer disclosures.
- **KPI-003:** 0.00% false 404/not found errors on public routes.
- **KPI-005:** 100% of the 100 service catalog pages indexed on Google.
- **NFR-005:** pytest covers inquiry validation and Celery enqueue. Playwright covers `/contact`, the three legal routes, and a 200 response for `/sitemap.xml` and `/robots.txt`. Both run in the Specify-01 CI gate.

### Constitutional Constraints (Constitution v1.6.0)
- **Principle I:** Storing error logs in PostgreSQL. Celery workers for email dispatch.
- **Principle II:** Same-site Nginx routing. Language prefix `/en/` and `/ar/`.
- **Principle III:** Staff administration isolated to Django Admin; inquiry status review in admin.
- **Principle VI:** Bilingual English and Arabic RTL design. Touch targets >= 44 CSS pixels.

---

## Edge Cases & Error Handling
1. **Inquiry Flood / Spam Attack:** If an IP attempts more than 3 inquiry submissions within 10 minutes, the endpoint returns HTTP 429 Too Many Requests, blocking further spam.
2. **SMTP Outage During Inquiry Notification:** If Celery fails to send the staff email alert, the inquiry remains safely stored in PostgreSQL with status `new`, allowing staff to view it directly in Django Admin.
3. **Sitemap Generation Performance:** The sitemap endpoint is cached in Redis or generated statically during the build to prevent expensive database queries during heavy crawler traffic.

---

## Success Criteria & Measurable Outcomes
- **SC-001:** 100% of catalog products (all 100 items) are represented in `/sitemap.xml` in both English and Arabic.
- **SC-002:** Contact form submissions return HTTP 201 in < 50ms, successfully triggering background Celery email alerts.
- **SC-003:** Legal policy pages pass Egyptian Law 181/2018 compliance audit.
- **SC-004:** Googlebot / Lighthouse SEO audit scores 100/100 on public catalog and landing pages.
