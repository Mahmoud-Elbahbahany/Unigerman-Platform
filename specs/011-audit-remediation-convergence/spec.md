# Feature Specification: Platform Audit Remediation & Convergence

**Feature Branch**: `011-audit-remediation-convergence`

**Created**: 2026-12-01

**Status**: Draft

**Input**: User description: "audit_report_remediation_converge.md"

## Clarifications

### Session 2026-12-01

- Q: How should guest checkout be reconciled against Constitution Principle III (which currently requires sign-in for orders and payments)? (FR-016) → A: Retain guest checkout and formally amend Constitution Principle III so an order and payment may proceed without an account; keep the guest order token only for the browser tab (surviving payment redirect), accept it only via request headers (never query strings), and return the same not-found response whether the order is missing or not owned.
- Q: Should institutional partnership inquiries use a dedicated leads model and endpoint, or merge into the existing general contact inquiry flow? (FR-023) → A: Implement a dedicated institutional partnership leads model and endpoint matching the partnership form fields (`institution`, `role`, `audience`, `intent`, `locale`).
- Q: How should the order lifecycle handle a successful payment webhook arriving for an order previously marked FAILED? (FR-013) → A: Keep `FAILED` strictly terminal in the order state machine; payment retries must create a new pending attempt/order or transition explicitly via `PENDING` before `PAID`.
- Q: How should rate limiters behave if the shared cache store is temporarily unreachable? (FR-005) → A: Fail closed (503 Service Unavailable) on security-critical authentication and staff two-factor endpoints, while falling back to bounded in-memory throttling on public inquiry and checkout endpoints.
- Q: What production two-server domain topology should session cookies and CSRF handling target? (FR-030) → A: Support both shared-parent-domain and separate-domain deployments via environment configuration, with an API-fetched CSRF token fallback so cross-domain deployments work seamlessly without relying solely on client-readable cookies.
- Q: What encryption and off-volume sync mechanism should the disaster-recovery backup scripts use? (FR-020) → A: Encrypt backups with public-key encryption (`age`) and synchronize off-volume to a configurable remote SSH/rsync destination, failing loudly if unconfigured in production.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Emergency Security & Runtime Blocker Closure (Priority: P1)

As a platform security owner and operations lead, I need all critical authentication bypasses, privilege escalations, broken payment callbacks, asynchronous notification failures, database pooling crashes, and non-functional disaster recovery routines closed before any staging or production deployment.

**Why this priority**: These defects allow unauthorized administrative access, account privilege escalation, lost paid orders, silent authentication email failures, service stalls under concurrent checkouts, and false confidence in database backups.

**Independent Test**: Can be fully verified by attempting unauthenticated/unconfirmed administrative access, verifying non-superadmin role boundaries, executing end-to-end authentication email delivery and payment confirmation/reconciliation, running concurrent checkouts, and executing an encrypted backup-and-restore verification drill.

**Acceptance Scenarios**:

1. **Given** a staff user who has not yet confirmed a two-factor authenticator, **When** they attempt to access any administrative page other than two-factor setup or logout, **Then** access is denied and they are redirected to complete two-factor setup; additionally, staff accounts are rejected if they attempt to sign in through the public student login.
2. **Given** a non-superadmin staff advisor viewing user records in the administrative portal, **When** they edit a user account (including their own), **Then** privilege and role-elevation fields are read-only and superadmin records cannot be modified or deleted by non-superadmins.
3. **Given** a student triggering account verification, password reset, or email-change confirmation, **When** the request is accepted, **Then** the transactional email is reliably queued and dispatched by the background worker, and expired sessions are cleaned up on a daily schedule.
4. **Given** a student completing an online payment in either English or Arabic, **When** the payment provider sends a confirmation callback or when a dropped callback is reconciled, **Then** the callback reaches the configured production endpoint, returns the student to their chosen language, verifies currency and amount, and reconciles pending orders without stalling concurrent checkouts.
5. **Given** a user following a login link containing an external redirect target or sending spoofed forwarding headers, **When** the platform processes the request, **Then** external redirects are rejected and rate-limiting / IP-allowlisting policies evaluate the verified client address.
6. **Given** an operator running scheduled database backup or disaster recovery restore procedures, **When** a backup or restore step fails or produces an empty result, **Then** the procedure exits with a failure status rather than succeeding with placeholder output, and successful backups are encrypted with restricted permissions and stored off-volume.

---

### User Story 2 - End-to-End Customer, Document & Admin Journey Restoration (Priority: P2)

As a prospective partner, student, or staff advisor, I need every primary user journey—institutional partnership inquiries, post-payment order status tracking, email-change confirmation, 5 MB document uploads and safe in-app previews, localized payment receipts, and fully styled administrative workflows—to work end-to-end behind the production edge gateway.

**Why this priority**: Currently, partnership submissions return not-found errors, students returning from payment or email-change links land on error pages, valid 5 MB document uploads are rejected at the edge, document previews fail or pose content-injection risks, English checkout receipts default to Arabic, and the administrative portal loses its styling and route reachability in production.

**Independent Test**: Can be fully verified by completing each journey through the production edge gateway: submitting a partnership inquiry, completing checkout in English and landing on the order status screen, confirming an email change from the verification link, uploading and previewing a 5 MB JPEG/PNG/PDF document, and managing records in the styled administrative portal.

**Acceptance Scenarios**:

1. **Given** an institutional representative completing the partnership inquiry form, **When** they submit valid details, **Then** the inquiry is persisted, staff notifications are queued, and the user sees a confirmation state (while rate limiting prevents abuse).
2. **Given** a student redirected back from the external payment provider or clicking an email-change confirmation link, **When** the browser loads the destination route, **Then** the order status page displays live payment status (preserving order access across redirects) and the email-change confirmation page completes verification without hitting a not-found screen.
3. **Given** any visitor accessing the platform over unencrypted HTTP or loading any page or product image over HTTPS, **When** the edge gateway responds, **Then** unencrypted requests receive a permanent redirect to HTTPS, and every HTTPS response consistently includes transport security, content security, and framing protections.
4. **Given** a student uploading a valid JPEG, PNG, or PDF document up to 5 MB (including files containing standard metadata headers) and previewing it in their document vault, **When** the file is uploaded and viewed, **Then** the edge gateway accepts the multipart payload, file-type validation accurately accepts valid files while rejecting executables and scripts, filenames are sanitized, and the preview renders safely inside a sandboxed frame without exhausting server memory.
5. **Given** a student completing checkout in English, **When** the order is created and paid, **Then** the checkout flow displays a single active submission control and the receipt email is delivered in English.
6. **Given** a staff advisor using the administrative portal in production, **When** they navigate to the configured administrative path and inspect document, product, or order lists, **Then** the path resolves properly, all administrative styling assets load, list views do not load full binary file payloads into memory, and invalid order-status transitions surface validation errors rather than server errors.

---

### User Story 3 - Bilingual UX Correctness, Accessibility & Quality Gates (Priority: P3)

As a bilingual student (English or Arabic RTL, on mobile or desktop, using keyboard or assistive technology) and as a maintainer running automated checks, I need every page, form, modal, and navigation control to render localized text without crashes, display all validation and error states clearly, meet keyboard and touch-target accessibility standards, and pass all automated lint, build, and test gates.

**Why this priority**: Unresolved UI hook crashes, 29 untranslated interface keys, hidden form errors, broken session-reload navigation, double-submitted verification tokens, invalid styling classes, broken modal/drawer focus management, and failing automated lint/test gates degrade user trust and block reliable releases.

**Independent Test**: Can be fully verified by navigating all public, authentication, catalog, cart, checkout, profile, and contact flows in both English and Arabic at 375 px and 1280 px viewports with keyboard-only controls, and running the full automated lint, typecheck, build, and test suite.

**Acceptance Scenarios**:

1. **Given** a user navigating between invalid and valid locale paths or switching languages, **When** the route renders, **Then** the interface transitions without runtime errors and every visible label, button, error message, and status banner renders translated text in both English and Arabic with zero raw translation keys.
2. **Given** a logged-in student reloading their profile page, a new student registering with a phone number, or a user verifying their email address, **When** each action runs, **Then** the profile page displays a loading indicator instead of redirecting to login, the optional phone number is persisted on registration, and single-use email verification links are submitted exactly once.
3. **Given** a visitor submitting the contact form with invalid inputs, **When** validation fails, **Then** clear, accessible error messages are announced for every invalid field, and category loading/error states are explicitly handled.
4. **Given** a keyboard or screen-reader user interacting with modals, the shopping cart drawer, the document vault upload area, checkout steps, or navigation links, **When** they open dialogs, update cart quantities, or submit forms, **Then** focus is trapped inside modals and restored on close, cart updates do not steal focus, the document upload area is keyboard-operable with clear error states, checkout steps support standard form submission with localized validation messages, and no nested main landmarks exist.
5. **Given** a user viewing the site across mobile and desktop screens, **When** they inspect product cards, forms, banners, and catalog filters, **Then** all visual styles render using supported design-system utilities, the verification banner is never obscured by the fixed header, catalog navigation and empty-state resets clear active search filters, and all automated lint, build, and backend/frontend test suites pass cleanly.

---

### User Story 4 - Concurrency Safety, Rate Limiting & Operational Hardening (Priority: P4)

As a security engineer and platform operator, I need sensitive endpoints protected by comprehensive rate limiting, secrets and data stores hardened against misconfiguration and unauthenticated access, concurrent order/account mutations protected against race conditions, webhook processing hardened against malformed or pending events, and cross-origin session/CSRF behavior configured cleanly for two-server deployment.

**Why this priority**: Even after critical blockers and broken flows are fixed, unthrottled endpoints, weak secret/cache hardening, race conditions on refunds and quotas, and edge-case webhook bugs create operational and security risk under real production load.

**Independent Test**: Can be fully verified through automated concurrency tests (simultaneous checkouts, cancellations, refunds, and quota uploads), rate-limit threshold tests, malformed/pending/stale webhook payload tests, password-policy checks, and production configuration validation checks.

**Acceptance Scenarios**:

1. **Given** repeated rapid requests to registration, password recovery, email verification, password change, account deletion, staff two-factor setup, checkout, or payment retry endpoints, **When** thresholds are exceeded, **Then** the platform throttles excess requests using verified client identity; during a shared cache outage, security-critical authentication and staff two-factor endpoints fail closed (503 Service Unavailable) while public inquiry and checkout endpoints fall back to bounded in-memory throttling.
2. **Given** a non-development deployment started without required secrets or with weak default credentials, **When** the platform initializes, **Then** startup fails immediately with a configuration error; additionally, internal cache services require authentication and memory limits, and sensitive temporary tokens are never persisted in plaintext in background queues.
3. **Given** concurrent requests to cancel or refund the same order, submit duplicate product items in one checkout, or upload documents near the student quota limit, **When** requests execute simultaneously, **Then** state transitions are serialized atomically, duplicate checkout items are aggregated and enforced against the per-item maximum (10) and list limit (20), and quota violations return clear, accurate error messages.
4. **Given** an incoming payment webhook with a missing or ambiguous timestamp, a pending payment indicator (such as cash-reference/wallet flows), a mismatched integration identifier, or malformed fields, **When** the webhook is processed, **Then** stale or unparseable timestamps are rejected, pending payments do not prematurely fail orders, mismatched integrations are rejected, and malformed payloads return client errors rather than server crashes.
5. **Given** a student setting or changing a password, partially updating their profile, or submitting a contact form with unexpected data types, **When** the request is processed, **Then** configured password-length and security validators are enforced across all password flows, omitted profile fields are preserved rather than wiped, and malformed inquiry payloads return structured validation errors without leaking internal exception details.
6. **Given** the platform deployed across separate frontend and backend servers behind a TLS-terminating proxy, **When** authenticated state-changing requests are sent, **Then** proxy HTTPS headers, cross-origin session cookies, CSRF protection, and default API access restrictions operate seamlessly, catalog cache invalidation avoids blocking cache scans and executes only after database commits, and database schema migrations have zero unmigrated drift.

---

### User Story 5 - Architectural Convergence, Performance & Platform Hygiene (Priority: P5)

As a lead architect and engineering team, I need clean module boundaries enforced across business domains, unified structured logging with request correlation, separated scheduled-task execution, faster initial frontend load times with graceful crash recovery, synchronized API/environment/governance documentation, and removal of dead or duplicate code.

**Why this priority**: Eliminating architectural coupling, observability blind spots, oversized initial page loads, documentation drift, and dead artifacts lowers long-term maintenance cost and prevents regressions in future releases.

**Independent Test**: Can be fully verified by inspecting module dependency boundaries, verifying correlated structured logs and persistent error records on failures, measuring initial frontend bundle size and error-boundary recovery, verifying sitemap completeness, and confirming all dead files and documentation discrepancies are resolved.

**Acceptance Scenarios**:

1. **Given** any business module interacting with another module's data or a payment provider, **When** the interaction occurs, **Then** it flows through defined domain interfaces and gateway factories rather than direct cross-module persistence access.
2. **Given** an unhandled error occurring during an HTTP request or background task, **When** the failure is logged, **Then** every log entry carries a request correlation identifier, persistent application error logs commit independently of rolled-back business transactions without failing on non-serializable fields, and scheduled background jobs run in an isolated scheduler process with enforced task time limits.
3. **Given** a visitor loading the web application for the first time or encountering an unexpected client rendering error, **When** the application loads or faults, **Then** routes are loaded on demand to keep initial payload size lean, an application-level error boundary displays a localized recovery screen instead of a blank page, and client error handling surfaces structured field-level API errors cleanly.
4. **Given** a user browsing the site in Arabic or English, inspecting product details, navigating tabs, or crawling the public sitemap, **When** they interact with the interface, **Then** touch targets meet minimum accessibility sizing, RTL directional icons mirror without layout conflict, product detail views display localized category names and refresh state on navigation, tabs implement accessible tab semantics, and the sitemap includes all public localized pages.
5. **Given** a developer onboarding or integrating against the platform, **When** they consult the API specification, environment template, system design documentation, and codebase, **Then** all documented contracts and environment variables match actual runtime behavior, dead/duplicate files and redundant database indexes are removed, and audit logs record each administrative action once without thread-leakage risks.

---

### Edge Cases

- What happens when a staff user's two-factor device is reset by an operator? The staff user MUST immediately lose access to all administrative views except two-factor setup and logout until a new device is confirmed.
- What happens when the external payment gateway is slow or times out during checkout? Order creation MUST have already committed outside the external network call so database connections are not held open, and the student receives a clear, retryable error state without duplicate orders.
- What happens when a user uploads a 5.0 MB file via a browser form whose multipart wrapper slightly exceeds 5.0 MB? The edge gateway MUST allow the multipart framing overhead (e.g., up to 6 MB) while the application strictly rejects any file payload exceeding 5 MB.
- What happens when a valid JPEG or PDF contains embedded metadata sequences resembling XML or script markers? File validation MUST verify the file's leading magic signature accurately so legitimate images and PDFs are not falsely rejected, while still blocking SVG, HTML, and executable files.
- What happens when a single-use email verification link is opened in a development or double-render environment? The client MUST submit the verification token at most once so the user does not see a false error after successful verification.
- What happens when the shared cache/rate-limit backend is temporarily unavailable? Security-critical authentication and staff two-factor endpoints MUST fail closed with a temporary-unavailable response (503) without processing the attempt, while public inquiry and checkout endpoints MUST fall back to bounded in-memory throttling.
- What happens when a student submits a partial profile update with an empty payload? Unspecified fields (such as phone number) MUST remain unchanged rather than being cleared.
- What happens when an authenticated student or anonymous caller requests an order number they do not own? The response MUST NOT reveal whether the order number exists to unauthorized callers and MUST never accept sensitive guest tokens in URL query strings.
- What happens when a database backup fails due to connectivity, disk space, or permissions? Existing retained backups MUST NOT be pruned and the backup script MUST exit non-zero.

## Requirements *(mandatory)*

### Functional Requirements

#### Security, Authentication & Access Control
- **FR-001**: The administrative portal MUST block any staff user without a confirmed two-factor authenticator from accessing all administrative views except two-factor setup and logout, and the public student login MUST reject staff and superadmin accounts.
- **FR-002**: The administrative portal MUST prevent non-superadmin staff users from modifying privilege-escalation fields (staff status, superadmin status, two-factor enabled flag, groups, and permissions) and from editing or deleting superadmin accounts.
- **FR-003**: Both administrative login and student authentication pages MUST validate post-login redirect destinations against allowed same-origin relative paths and reject external or protocol-relative redirect URLs.
- **FR-004**: Client IP determination for rate limiting, IP allowlisting, and inquiry throttling MUST extract the client address through a single centralized mechanism that trusts forwarding headers only when the immediate peer is a configured trusted proxy.
- **FR-005**: The platform MUST enforce rate limiting across all sensitive authentication, account-management, staff two-factor setup, checkout, payment-retry, and public inquiry endpoints, as well as edge-level request/connection rate limits. When the shared cache store is unavailable, security-critical authentication and staff two-factor endpoints MUST fail closed (503 Service Unavailable) without processing the attempt, while public inquiry and checkout endpoints MUST fall back to bounded in-memory throttling.
- **FR-006**: All password creation, reset, and change flows MUST enforce the platform's configured password validators (including minimum 12-character length without arbitrary composition rules that reject passphrases), and staff two-factor verification failures MUST NOT re-execute expensive password hashing.
- **FR-007**: Non-development environments MUST fail fast at startup if required application secrets or database credentials are missing; database proxy credentials MUST NOT be committed to source control, MUST use modern password authentication, and MUST follow least-privilege database/admin scoping.
- **FR-008**: Internal cache and message-broker services MUST require authentication and enforce memory caps, reuse pooled connections with bounded timeouts, and NEVER persist plaintext password-reset, email-verification, or email-change tokens in background job payloads.
- **FR-009**: Staff administrative session idle timeouts MUST apply across all authenticated paths for staff accounts, and environment-specific test bypass branches MUST be removed from administrative order logic.

#### Payments, Orders & Async Processing
- **FR-010**: All asynchronous authentication notification jobs (email verification, password reset, email-change confirmation) MUST be reliably discovered and executed by background workers, and expired-session cleanup MUST run on a daily schedule.
- **FR-011**: Payment checkout MUST configure the production callback URL from explicit environment configuration (failing fast in non-development environments if missing or non-HTTPS), direct post-payment browser redirects to the student's chosen locale, and execute external payment-gateway calls outside active database transactions with bounded timeouts.
- **FR-012**: Pending-order reconciliation MUST query the payment gateway using the correct intention/order reference and authentication mechanism, verify currency (EGP) and exact amount before confirming payment, and handle dropped callbacks so paid orders are not erroneously expired.
- **FR-013**: Payment webhook processing MUST reject missing, unparseable, or >24-hour-old timestamps, handle pending payment notifications (e.g., cash-reference/wallet flows) without marking orders failed, validate the configured payment integration identifier, guard against malformed payloads, and enforce the order state machine with `FAILED` kept strictly terminal (payment retries MUST create a new pending attempt/order or transition explicitly via `PENDING` before `PAID`).
- **FR-014**: Checkout MUST cap the maximum items per request (20), aggregate duplicate product entries and enforce the per-product maximum quantity (10) after aggregation, pass the student's active locale so receipts match their chosen language, and assign order numbers through the unified generator.
- **FR-015**: Concurrent order cancellations, staff refunds, account mutations, and document uploads near quota limits MUST execute atomically with row-level locking, dispatch background jobs only after database commit, and return accurate error payloads on quota or integrity conflicts.
- **FR-016**: Guest checkout MUST be retained. Constitution Principle III MUST be amended so an order and a payment MAY proceed without a student account; an account, an uploaded document, and any later account action still require sign-in. The guest order token MUST persist only for the browser tab (so it survives the payment-provider redirect and is discarded when the tab closes), MUST be sent only in a request header (never in a URL query string), and order-status responses MUST be the same not-found result whether the order number is missing or not owned by the caller.

#### Edge Security, Storage & Disaster Recovery
- **FR-017**: The edge web gateway MUST permanently redirect (HTTP 301) all non-health/non-certificate HTTP traffic to HTTPS, suppress server version disclosure, and include a shared security-header policy (HSTS, hardened CSP without unsafe inline scripts, content-type sniffing protection, framing protection, referrer policy, and permissions policy) on every HTTPS route including static and media locations.
- **FR-018**: The configured non-default administrative URL path MUST be synchronized dynamically between environment configuration and the edge gateway, and administrative static assets MUST be collected and served reliably in production.
- **FR-019**: Database connection pooling MUST be configured compatibly with transaction-level pooling (disabling server-side cursors and incompatible prepared statements) so concurrent queries never fail with cursor or prepared-statement errors.
- **FR-020**: Database backup and restore procedures MUST fail loudly on any error, never write placeholder/mock dumps, avoid pruning existing backups when a new backup fails, encrypt backups using public-key encryption (`age`) with restricted file permissions, synchronize backups off-volume to a configurable remote SSH/rsync destination (failing loudly if unconfigured in production), and verify non-empty restored schemas.
- **FR-021**: Document upload handling MUST allow multipart framing overhead up to 6 MB at the edge while enforcing a strict 5 MB file limit in the application before reading into memory, accurately validate JPEG/PNG/PDF magic bytes without falsely rejecting valid metadata-bearing files, sanitize download/preview filenames, and serve inline document previews with sandboxed content-security and same-origin framing headers.
- **FR-022**: Administrative list views for documents and products MUST defer binary file columns and optimize related queries to prevent memory exhaustion, and administrative order edits MUST validate status transitions in form validation rather than raising unhandled errors during save.

#### End-to-End Journeys, Bilingual UX & Accessibility
- **FR-023**: Institutional partnership inquiries MUST submit to a dedicated, rate-limited institutional leads endpoint backed by a dedicated leads record storing `institution`, `role`, `audience`, `intent`, and `locale`, queuing staff notification and returning field-level validation feedback on error.
- **FR-024**: The web application MUST provide working localized routes for post-payment order status return and email-change confirmation so neither flow lands on a not-found page, and MUST NOT navigate the browser directly to payment retry submission endpoints.
- **FR-025**: Locale routing and language switching MUST follow valid component lifecycle rules (no conditional hook calls and no render-phase language mutations), and all 29+ missing translation keys MUST be present in both English and Arabic with automated verification preventing future missing keys.
- **FR-026**: Authentication and profile flows MUST wait for session hydration before redirecting on profile reload, persist the optional phone number during registration, preserve omitted fields during partial profile updates, and ensure single-use email verification links are submitted at most once.
- **FR-027**: Public contact and partnership forms MUST display accessible error alerts for every invalid field, handle non-string or malformed API inputs gracefully with structured field errors, handle category loading/error states, and reset properly upon submission.
- **FR-028**: All visual components MUST use valid styling utilities supported by the active design system, keep the email verification banner visible beneath the fixed header with error feedback on resend failure, point all catalog links to valid localized catalog routes, clear active search filters on empty-state reset, and remove stale/duplicate checkout submission controls.
- **FR-029**: Interactive components MUST meet accessibility standards: modals MUST trap focus, close on Escape, and restore focus; cart drawer updates MUST NOT steal focus; nested main landmarks MUST be eliminated; the document vault dropzone MUST be keyboard-operable with error states and unique labels; checkout steps MUST use standard form submission with localized errors; tabs MUST expose accessible tab semantics; touch targets MUST meet minimum sizing; and RTL directional icons MUST mirror cleanly.

#### Architecture, Observability, Performance & Hygiene
- **FR-030**: Cross-server deployment MUST support proxy HTTPS detection, environment-configurable session cookie policies for both shared-parent-domain and separate-domain deployments, an API-fetched CSRF token fallback for cross-domain clients, and authenticated-by-default access permissions for non-public endpoints.
- **FR-031**: Catalog caching MUST use non-blocking cache invalidation triggered only after data changes are permanently saved, and database schemas MUST have zero unmigrated drift.
- **FR-032**: Business modules MUST communicate across bounded contexts via defined application interfaces and gateway factories rather than accessing another module's internal persistence structures directly.
- **FR-033**: Structured machine-readable logging MUST be active across all application components with per-request correlation identifiers, persistent application error logs MUST record independently of rolled-back business operations with safe data serialization and truncated external error bodies, and scheduled background jobs MUST run in a dedicated scheduler process with enforced task time limits and explicit retry backoff.
- **FR-034**: The web application MUST wrap its root experience in a localized crash-recovery error boundary, load secondary screens on demand to keep initial download size lean, remove unconditional third-party crash-tracking bloat, and present structured field-level API errors consistently.
- **FR-035**: Automated quality gates MUST execute linting, strict type verification, production builds, and all backend and frontend test suites (including inquiry tests); runtime deployment definitions MUST enforce least-privilege non-root execution, pinned base images, resource limits, and build ignore rules.
- **FR-036**: API contracts, environment templates, system design documentation, and public localized sitemaps MUST be synchronized with actual behavior, and all dead/duplicate files, redundant database indexes, thread-local audit leaks, and minor UI polish issues (explicit transitions, design tokens, image dimensions, cache-busting, and out-of-range pagination handling) MUST be cleaned up.

### Key Entities

- **Staff Account & Two-Factor Device**: Administrative user identity with privilege flags (staff status, superadmin status), two-factor confirmation state, and 60-minute idle session lifecycle.
- **Student Account & Session**: Customer identity with email verification status, optional phone number, 14-day server-backed session, and single-use verification/reset/email-change tokens.
- **Order & Payment Transaction**: Customer purchase record, including a guest checkout that does not require an account, with localized receipt preference, line items (capped at 10 per product, 20 items per order), payment intention reference, a tab-scoped guest order token transported only in a header, order lifecycle state, and idempotent payment webhook/reconciliation records.
- **Document Vault Record**: Student-uploaded binary file (JPEG, PNG, or PDF up to 5 MB) with sanitized filename metadata, per-student quota enforcement, and sandboxed preview access.
- **Inquiry / Institutional Lead**: Public contact or corporate partnership submission with structured validation, rate-limit tracking, and asynchronous staff notification.
- **Application Error & Audit Log**: Persistent database diagnostic and administrative audit records carrying request correlation identifiers without exposing secrets or binary document contents.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of the 16 Critical (P0) and 18 High (P1) audit findings are verified closed with automated regression checks or reproducible verification drills before staging/production launch.
- **SC-002**: 0 unauthorized administrative accesses or privilege escalations succeed across security verification checks covering unconfirmed two-factor staff accounts, non-superadmin role edits, open redirects, and spoofed forwarding headers.
- **SC-003**: 100% of core end-to-end user journeys—student registration & email verification, email change confirmation, partnership inquiry submission, localized English/Arabic checkout through payment confirmation/reconciliation to order status, 5 MB document upload & preview, and styled staff administration—complete successfully behind the production edge gateway with zero not-found, payload-rejected, or server errors.
- **SC-004**: 0 untranslated interface keys appear anywhere in English or Arabic views, and 0 critical keyboard-navigation, focus-management, or mobile-layout (375 px horizontal overflow) accessibility violations remain across primary screens.
- **SC-005**: Automated quality gates (backend linting, backend full test suite including inquiries, schema drift check, frontend linting, strict type verification, production build, and frontend unit tests) achieve a 100% pass rate on every change.
- **SC-006**: Encrypted database backup and restore drills complete with zero errors and verified non-empty table counts, while intentionally induced backup/restore failures exit with a non-zero status 100% of the time.
- **SC-007**: Initial client application payload delivered on first page load is reduced to under 300 kB (down from 797 kB), and 100% of HTTPS responses from the edge gateway carry the required security headers.
- **SC-008**: 100% of Medium (P2) and Low (P3) convergence items—including clean module boundaries, correlated logging, documentation/contract parity, and dead-code removal—are resolved by completion of Phase 4.

## Assumptions

- **Source of Truth**: All 56 deduplicated findings, severity tiers (16 Critical, 18 High, 14 Medium, 8 Low), and the 5-phase remediation sequence (Phases 0–4) are anchored in `Docs/Specify-prompts/Audit/audit_report_remediation_converge.md`.
- **Preserved Positive Controls**: Existing strong controls verified in the audit MUST NOT be weakened during remediation: strong password hashing with server-backed secure sessions (no authentication tokens in browser storage), safe parameterized data access and content rendering, exact decimal monetary arithmetic with server-side price recalculation, constant-time cryptographic payment webhook verification, and isolated internal database/cache network ports.
- **Phased Delivery**: The 5 user stories map directly to Phases 0–4 of the converged remediation roadmap so each phase can be implemented, tested, and verified independently before advancing to the next.
- **Backup Encryption & Retention**: Encrypted daily database backups retained for 30 days with `Africa/Cairo` timestamps and monthly restore verification satisfy Constitution Principle I without introducing paid third-party services.
- **Free-Tier Operational Constraint**: Remediation of transactional emails, uptime/error monitoring, and automated check execution MUST remain compatible with free-tier operational limits per Constitution Principles IV and V.
- **Guest Checkout Governance**: Retaining guest checkout is governed by Constitution Principle III (`v2.2.0`). Uploaded documents and account actions remain sign-in only. A shared rate-limit store outage fails closed (`503 Service Unavailable`) on security-critical authentication and staff two-factor endpoints, while falling back to bounded in-memory throttling on public inquiry and checkout endpoints.
