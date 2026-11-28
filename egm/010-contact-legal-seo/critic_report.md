# Critic Review Report

- **Target File**: `specs/010-contact-legal-seo/plan.md`
- **Scope**: Feature Range (Lines 1–106)
- **Reviewers**: `egm-design` (Design Critic), `egm-structural` (Structural Layout Validator), `egm-style` (Technical Copy Editor)
- **Standard**: Feature Specification Standard (`resources/document_standards/feature-spec-standard.md`)
- **Date**: 2026-11-28

---

## Part 1: Design Critic Findings (`egm-design`)

### Finding 1.1: Missing Mandatory Alternatives and Risks & Limits Sections
- **Severity**: 🔴 Blocker
- **Affected Scope**: `plan.md` (lines 1–106) vs. `feature-spec-standard.md` (lines 13–39)
- **Finding & Recommendation**: The Feature Specification Standard explicitly fails any spec or plan that proposes a single path without an evaluation of alternatives (cost, complexity, performance, scalability trade-offs) and explicit risks & mitigations (failure modes, security, scalability limits). `plan.md` contains neither section. `research.md` contains brief one-line rejections for 7 local decisions but omits critical operational/security/scaling risks (proxy IP spoofing, cross-origin CSRF bootstrapping, SMTP quota starvation, Redis cold-start stampede, client-only SEO limits).
- **Recommendation**: Add explicit `Goals & Non-Goals`, `Alternatives Considered` (synthesizing and deepening `research.md`), and `Risks & Mitigations` sections to `plan.md`.

### Finding 1.2: Spec-to-Plan and Internal Self-Contradiction on Category URLs in `sitemap.xml`
- **Severity**: 🔴 Blocker
- **Affected Scope**: `plan.md` (L35, L97) vs. `spec.md` (L19, L63, L68, L98)
- **Finding & Recommendation**: `spec.md` mandates that `sitemap.xml` includes *"every category page the catalog already publishes, in both languages"*. `plan.md` L35 repeats this (*"plus published category URLs"*), yet `plan.md` L97 directly contradicts both `spec.md` and L35: *"Category filters are not separate public pages. The map lists `/en` and `/ar` for the catalog index and does not add `/categories/<slug>`."*
- **Recommendation**: Either amend `spec.md` and `plan.md` L35 to remove category URLs if no standalone/query category URLs exist, or emit the actual published category URLs in `sitemap.xml`.

### Finding 1.3: Broken Anonymous Cross-Origin CSRF Flow
- **Severity**: 🔴 Blocker
- **Affected Scope**: `plan.md` (L11, L27, L44, L45), `contracts/contact-api.json` (L3) vs. `constitution.md` (Principles II & III)
- **Finding & Recommendation**: `plan.md` L11/L45 and `contracts/contact-api.json` specify that `POST /api/v1/contact/` requires no session cookie yet enforces a CSRF token. Under the two-server architecture, the SPA and Django API run on separate servers/origins. An unauthenticated visitor landing directly on `/:lang/contact` has no `csrftoken` cookie, and cross-origin frontend JS cannot read a backend-domain `csrftoken` cookie from `document.cookie`. `plan.md` defines no CSRF bootstrap `GET` endpoint, no `CSRF_TRUSTED_ORIGINS` config, and no client bootstrap flow. Without this, anonymous first-visit submissions will fail with HTTP 403.
- **Recommendation**: Specify how anonymous visitors obtain the CSRF token before submitting (e.g., reuse or add a CSRF bootstrap `GET` endpoint returning `{ csrfToken }` while setting the cookie, plus `credentials: 'include'`, `X-CSRFToken` header, and `CSRF_TRUSTED_ORIGINS`).

### Finding 1.4: Unmitigated IP Rate-Limit Bypass, Proxy IP Collapsing, and CGNAT Collisions
- **Severity**: 🟡 Major
- **Affected Scope**: `plan.md` (L13, L23, L93), `research.md` (L23), `contracts/contact-api.json` (L25–28)
- **Finding & Recommendation**: The 3 requests / 10 minutes / client address limit omits critical mechanics:
  1. *Reverse proxy IP handling*: Reading `REMOTE_ADDR` collapses all traffic onto the Nginx container IP; trusting `X-Forwarded-For` blindly allows spoofing.
  2. *Shared NAT / CGNAT false positives*: Egyptian mobile carriers and campuses share public IPv4s; counting honeypot and 400 validation errors toward 3 requests/10 min risks blocking legitimate users (violating SC-002).
  3. *Atomicity & Redis outage*: No specification of atomic `INCR` + `EXPIRE` (or Lua), missing `Retry-After` header on 429, and unspecified fail-open vs fail-closed behavior on Redis failure.
- **Recommendation**: Mandate trusted proxy IP extraction at backend Nginx (`X-Real-IP` / `set_real_ip_from`), atomic Redis counter + TTL, `Retry-After` header on 429, and fail-open behavior (with error logging) if Redis fails.

### Finding 1.5: Constitution Friction, Sitemap Cache Lifecycle, and Cross-Server `lastmod`
- **Severity**: 🟡 Major
- **Affected Scope**: `plan.md` (L15, L23, L27, L31, L43, L44, L97), `data-model.md` (L53–63), `research.md` (L5–13)
- **Finding & Recommendation**:
  - *Constitution I tension*: `constitution.md` L17 restricts Redis to cache-aside for catalog JSON and Celery broker; `plan.md` stores rendered XML and rate counters.
  - *Constitution II / Routing gap*: Proxies `/sitemap.xml` (XML) to an unspecified backend route without documented URL or Nginx rules.
  - *Cache lifecycle & stampede*: No build/invalidation trigger defined when catalog changes, and no singleflight locking to prevent DB scan stampedes on cold cache.
  - *Impossible cross-server `lastmod`*: `research.md` derives static `lastmod` from *"the frontend release date supplied when the prepared copy is built"*, but frontend and backend deploy independently with no transmission mechanism.
- **Recommendation**: Clarify Redis ephemeral storage scope, define explicit cache warming and catalog-event invalidation, document exact backend route and proxy headers, and decouple static `lastmod` from frontend build metadata.

### Finding 1.6: Security Risk — `robots.txt` Exposes Secret Non-Default Staff Admin Path
- **Severity**: 🟡 Major
- **Affected Scope**: `contracts/public-routes.md` (L12), `plan.md` (L15, L45, L85), `spec.md` (FR-011, L99)
- **Finding & Recommendation**: `contracts/public-routes.md` states that public `/robots.txt` disallows *"the existing non-default staff administration prefix."* `constitution.md` Principle III requires the admin path to be an unlinked, non-default path reachable only from allowlisted staff egress. Publishing the hidden admin path in public `robots.txt` leaks it to all reconnaissance bots.
- **Recommendation**: Remove the secret non-default admin prefix from public `robots.txt`. Rely on backend Nginx IP-allowlist enforcement, exclusion from `sitemap.xml`, and `X-Robots-Tag: noindex, nofollow` on admin responses.

### Finding 1.7: Free-Tier SMTP Quota Starvation Risk for Auth & Payment Mail
- **Severity**: 🟡 Major
- **Affected Scope**: `plan.md` (L13, L46, L98) vs. `constitution.md` (Principle IV)
- **Finding & Recommendation**: Routing unauthenticated inquiry notifications through the same free-tier transactional SMTP provider used by payment receipts and password resets introduces quota starvation risk. Distributed inquiry submissions can exhaust the shared daily free-tier quota, blocking revenue-critical receipts and password resets.
- **Recommendation**: Isolate Celery queues (`auth_payments` high priority vs `inquiries` low priority), enforce a daily/hourly budget or circuit breaker for inquiry mail, and expose an unnotified/delivery-failed indicator in Django Admin.

### Finding 1.8: Client-Rendered SEO Metadata Assumption & Incomplete Playwright Release Gate
- **Severity**: 🟡 Major
- **Affected Scope**: `plan.md` (L25, L99), `research.md` (L39–43) vs. `spec.md` (L69, L101, L118)
- **Finding & Recommendation**: Keeping product `<title>` and `<meta name="description">` strictly client-rendered from catalog API fields means non-JS crawlers and social link-preview scrapers only see the static Vite `index.html` shell. Additionally, `plan.md` L25 omits product detail metadata check, 375px RTL layout, and spam/rate-limit verification from Playwright release checks.
- **Recommendation**: Document non-JS crawler limitation explicitly in Risks & Mitigations, verify baseline metadata in `index.html`, and expand Playwright checks to include product rendered metadata, 375px RTL layout, honeypot, and 429 behavior.

### Finding 1.9: Contract & Validation Mismatches (Category Source, Phone Format, Payload Casing)
- **Severity**: 🟡 Major
- **Affected Scope**: `plan.md` (L11, L23, L33, L49, L94), `contracts/contact-api.json` (L6–14, L21–24), `data-model.md` (L7–15)
- **Finding & Recommendation**:
  - `contracts/contact-api.json` regex allows only `01XXXXXXXXX` or `+2001XXXXXXXXX`, which rejects standard E.164 Egyptian numbers (`+2010XXXXXXXX`, without extra `0`), while `plan.md` L94 assumes any `+20` normalizes cleanly.
  - Category dropdown source is unspecified (fetched from catalog API vs duplicated in locale JSON).
  - CamelCase payload vs DRF conventions, and lack of whitespace trimming on `message`.
- **Recommendation**: Update phone regex to support standard E.164 (`+201XXXXXXXXX` and `+2001XXXXXXXXX`), specify catalog category endpoint and loading states, trim `message` before validation, and document DRF camelCase serializer and custom error envelope.

### Finding 1.10: Missing Table Indexes & Unbounded Retention
- **Severity**: 🟢 Nit
- **Affected Scope**: `plan.md` (L33, L96), `data-model.md` (L7–22)
- **Finding & Recommendation**: No database indexes defined for Django Admin filtering (`status`, `branch_id`, `created_at`), and permanent deletion ban leaves no cleanup path for spam/test rows.

---

## Part 2: Structural Goldfish Findings (`egm-structural`)

### Finding 2.1: Missing Mandatory Alternatives Considered Section
- **Severity**: 🔴 Blocker
- **Affected Scope**: Document-wide (lines 1–106)
- **Discrepancy Description & Rationale**: The Feature Specification Standard ("The Alternatives Rule") states that a specification fails if it proposes a single path without documenting considered alternatives and concrete rejection rationales. `plan.md` contains no `## Alternatives Considered` section.

### Finding 2.2: Missing Required Risks & Mitigations Section
- **Severity**: 🔴 Blocker
- **Affected Scope**: Document-wide (lines 1–106)
- **Discrepancy Description & Rationale**: The Feature Specification Standard ("Risks & Limits") requires explicitly identifying constraints, potential failure modes, security implications, scalability limits, and mitigations in a dedicated section.

### Finding 2.3: Missing Required Problem Statement Section
- **Severity**: 🔴 Blocker
- **Affected Scope**: `## Summary` (L7–15) / Document-wide
- **Discrepancy Description & Rationale**: Per the standard, an unfamiliar reader must understand the business or user problem and motivation directly from the document. `## Summary` describes only the proposed solution without stating the business/user problem being solved.

### Finding 2.4: Missing Unified Goals & Non-Goals Section
- **Severity**: 🟡 Major
- **Affected Scope**: `## Summary` (L15), `## Technical Context` (L31, L33), `## Design notes` (L100)
- **Discrepancy Description & Rationale**: Performance goals, constraints, and out-of-scope items are scattered across three unrelated sections instead of being unified in a dedicated `## Goals & Non-Goals` section.

### Finding 2.5: Missing Unified Proposed Architecture Section
- **Severity**: 🟡 Major
- **Affected Scope**: `Summary` (L7–15), `Technical Context` (L17–35), `Project Structure` (L53–88), `Design notes` (L90–100)
- **Discrepancy Description & Rationale**: Architectural concerns (component layout, data flows, ecosystem integration) are fragmented across multiple sections without a consolidated architecture overview or end-to-end data-flow specification.

### Finding 2.6: Non-File Directory Link and Omitted Contract Reference
- **Severity**: 🟡 Major
- **Affected Scope**: `## Phase status` (L105)
- **Discrepancy Description & Rationale**: Line 105 links `[contracts/](contracts/)` to a directory rather than concrete contract files, and `contracts/public-routes.md` is never linked anywhere in `plan.md`.

### Finding 2.7: Inconsistent Heading Capitalization
- **Severity**: 🟢 Nit
- **Affected Scope**: `## Design notes` (L90), `## Phase status` (L102)
- **Discrepancy Description & Rationale**: H2 headings use Title Case on lines 7, 17, 37, 53, but drop to Sentence case on lines 90 and 102.

### Finding 2.8: Redundant Link and Unlinked Cross-Reference
- **Severity**: 🟢 Nit
- **Affected Scope**: Metadata header (L3–5), `## Technical Context` (L31)
- **Discrepancy Description & Rationale**: Lines 3 and 5 duplicate `[spec.md](spec.md)`. Line 31 references `(spec SC-002)` without linking to `spec.md`.

### Finding 2.9: Mixed Prose in Source-Tree Code Block
- **Severity**: 🟢 Nit
- **Affected Scope**: `### Source Code (repository root)` (L85)
- **Discrepancy Description & Rationale**: Line 85 uses an abstract prose label (`frontend nginx config # ...`) inside a concrete directory tree.

---

## Part 3: Technical Copy Editor Findings (`egm-style`)

### Finding 3.1: Uncalibrated Claim on Published Category URLs (`CALIBRATE`)
- **Severity**: 🟡 Major
- **Affected Scope**: `Technical Context` — Scale/Scope (L35) vs. `Design notes` (L97)
- **Style Rationale**: Line 35 claims the site map includes "published category URLs," whereas line 97 states category filters are not separate public pages and the map does not add `/categories/<slug>`. Remove "published category URLs" from line 35.

### Finding 3.2: Ambiguous and Contradictory Security Claim (`CALIBRATE`)
- **Severity**: 🟡 Major
- **Affected Scope**: `Constitution Check` — Principle V (L47) vs. `Design notes` (L98)
- **Style Rationale**: Line 47 implies partial logging of the message body is permitted ("beyond what staff already see in Admin"), whereas line 98 explicitly states the log records inquiry id and branch only. Rewrite line 47 to state unequivocally that logs exclude message bodies and secrets.

### Finding 3.3: Uncalibrated Constitution Principle I Compliance Claim (`CALIBRATE`)
- **Severity**: 🟡 Major
- **Affected Scope**: `Constitution Check` — Principle I (L43, L51)
- **Style Rationale**: Line 43 asserts "Pass" while Constitution Principle I restricts Redis to cache-aside store for catalog JSON and Celery message broker. `plan.md` uses Redis for a prepared sitemap XML document and rate-limit counters. Document why these ephemeral keys comply or record the deviation.

### Finding 3.4: Imprecise Terminology and Informal Phrasing
- **Severity**: 🟡 Major
- **Affected Scope**: `Summary` (L13), `Design notes` (L93)
- **Style Rationale**: "posts" is ambiguous with content posts; "one address" can be confused with email address. Use "`POST` requests per client IP address". Replace "A honeypot success is fake" with the exact HTTP 201 behavior. Replace "sends one mail" with "sends one notification email."

### Finding 3.5: Colloquialisms and Broken Parallel Syntax
- **Severity**: 🟢 Nit
- **Affected Scope**: `Summary` (L11)
- **Style Rationale**: "Branch facts and legal text live in the existing dictionaries" -> "Branch details and legal copy are stored in the frontend locale JSON files."

### Finding 3.6: Imprecise Cardinality in Storage Description
- **Severity**: 🟢 Nit
- **Affected Scope**: `Technical Context` — Storage (L23)
- **Style Rationale**: "Redis key for the rate-limit counter" implies a single global key. Use "Redis keys for per-client rate-limit counters."

### Finding 3.7: Inconsistent Deletion Shorthand
- **Severity**: 🟢 Nit
- **Affected Scope**: `Technical Context` — Constraints (L33), `Design notes` (L96, L100)
- **Style Rationale**: Standardize on explicit phrasing: "Inquiries cannot be deleted by visitors or in Django Admin."

### Finding 3.8: Telegraphic Fragments in Constitution Checks
- **Severity**: 🟢 Nit
- **Affected Scope**: `Constitution Check` — Principles II, IV, VI (L44, L46, L48)
- **Style Rationale**: Replace fragments ("Arabic mirrors", "The site-map proxy is HTTP") with complete, precise sentences, and include `empty` and `pending` in the form states list.

### Finding 3.9: Redundant Status Transition Rules and Links
- **Severity**: 🟢 Nit
- **Affected Scope**: `Design notes` (L95, L98), Header (L3, L5)
- **Style Rationale**: Eliminate repeated statement that failure leaves `status=new`, and remove duplicate link to `spec.md`.

### Finding 3.10: Generator Workflow Noise Leakage (`DROP`)
- **Severity**: 🟢 Nit
- **Affected Scope**: `Project Structure` (L67), `Phase status` (L102–106)
- **Style Rationale**: Drop meta-command comments (`# /speckit-tasks, not this command`, `Phase 2 tasks are not part of this command`) from the engineering design document.
