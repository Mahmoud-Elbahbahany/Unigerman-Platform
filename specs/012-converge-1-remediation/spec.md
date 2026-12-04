# Feature Specification: Converge 1 Stability, Security & UX Remediation

**Feature Branch**: `012-converge-1-remediation`

**Created**: 2026-12-04

**Status**: Draft

**Input**: User description: "audit_report_remediation_converge_1.md — Converge 1 Remediation-Only Audit covering 14 verified defects (R1-01 through R1-14) across Document Vault security, localized form validation, auth form UX, WCAG 2.1 AA accessibility, routing, visual/RTL polish, error/empty states, mobile navigation, and API/config/codebase hygiene."

## Clarifications

### Session 2026-12-04

- Q: How should duplicate account-management alias routes (FR-012) be unified with `openapi.yaml`? → A: Remove duplicate alias routes and keep only the canonical routes from `openapi.yaml` (updating any frontend callers if needed).
- Q: Which default administrative portal path (FR-013) should be standardized across settings, `.env.example`, Nginx, and launch docs? → A: Standardize on `secure-admin-portal/` across all configuration, proxy, and documentation files.
- Q: How should the two dead/unrouted backend modules (FR-014) be resolved? → A: Delete both unused modules (catalog pagination and duplicate inquiries sitemap).
- Q: When service categories fail to load on the Contact page (FR-004), how should the fallback selection be submitted? → A: Submit a dedicated "General Inquiry" / empty-category value accepted by the Contact API without requiring a catalog category ID.
- Q: Should the new Full Name field on the Register form (FR-005) be required and persisted to the student account? → A: Required on registration and persisted to the student account record.
- Q: Where should non-education sector CTAs on the Services page (FR-011) navigate? → A: Navigate non-education sector CTAs to the Contact page (`/:lang/contact`) with sector context, keeping "Explore Courses" only for education sectors.
- Q: When someone opens `/:lang/catalog` with a trailing slash or extra query parameters, where should they land? → A: Redirect to `/:lang/courses` and drop the query string.
- Q: How should a non-education Services call-to-action carry the sector onto the Contact page? → A: Link to `/:lang/contact?sector=<slug>` for display only; the inquiry API stays unchanged.
- Q: If two uploads from the same verified student overlap, may the vault ever store more than 20 files or 50 MB? → A: No. Count and bytes must stay within the caps even when uploads overlap.
- Q: What shape and length should the required Register full name have? → A: One field, 2 to 150 characters, saved on the student account.
- Q: What response should an over-quota or oversized document upload return? → A: 400 with a clear validation error. Unverified uploads stay forbidden (403).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Verified Document Vault Access & Storage Quotas (Priority: P1)

As a platform security stakeholder, I need document uploads to be restricted to students with verified email addresses and bounded by per-student file and storage quotas so that unverified accounts cannot abuse storage capacity or upload unverified files.

**Why this priority**: Unverified binary uploads with no quota cap represent a critical (P0) security and storage-exhaustion risk that must be closed before any new dashboard or payment features are introduced.

**Independent Test**: Attempt to upload a document as an unverified student (must be rejected as forbidden), then verify the student's email and upload valid documents up to the per-file, file-count, and total-storage limits (uploads within limits succeed; exceeding any limit is rejected with a clear validation error).

**Acceptance Scenarios**:

1. **Given** a signed-in student whose email address is not yet verified, **When** they attempt to upload a document to the Document Vault, **Then** the system rejects the upload with a forbidden error and stores no file.
2. **Given** a signed-in student with a verified email address, **When** they attempt to upload a single file larger than 5 MB, **Then** the system rejects the upload with HTTP 400 and a clear validation error.
3. **Given** a verified student who already has 20 stored documents, **When** they attempt to upload a 21st document, **Then** the system rejects the upload with HTTP 400 and a quota-exceeded validation error.
4. **Given** a verified student whose stored documents total 48 MB, **When** they attempt to upload a 3 MB document (exceeding the 50 MB total quota), **Then** the system rejects the upload with HTTP 400 and a quota-exceeded validation error.

---

### User Story 2 - Localized, Accessible Forms & Authentication UX (Priority: P1)

As a prospective or returning student in English or Arabic, I need all public and authentication forms (Contact, Login, Register, and Partnerships) to display clear localized field-level validation, include required registration fields and password guidance, remain submittable even when service categories are temporarily unavailable, and work seamlessly with keyboards and screen readers.

**Why this priority**: Broken validation messages (exposing raw technical patterns), unsubmittable contact forms during catalog outages, misleading login errors on empty submissions, and missing accessibility associations directly block user conversion and violate WCAG 2.1 AA compliance.

**Independent Test**: Visit Contact, Login, Register, and Partnerships in both English and Arabic; submit empty and invalid inputs; simulate an unavailable categories list on Contact; verify all messages are localized, field-level, and announced to assistive technology.

**Acceptance Scenarios**:

1. **Given** a visitor on the Contact, Login, Register, or Partnerships page in English or Arabic, **When** they enter invalid data (such as an invalid phone number or email), **Then** the form displays a clear, localized validation message with zero raw technical error strings or pattern syntax.
2. **Given** a visitor on the Contact page when the service categories list fails to load, **When** they open the Service Interest selector, **Then** a localized "General Inquiry" fallback option is available so they can still submit their inquiry.
3. **Given** a visitor on the Login or Register page, **When** they submit the form with empty fields, **Then** the form displays localized field-level validation errors rather than a generic invalid-credentials message.
4. **Given** a new student on the Register page, **When** they view the form, **Then** they see one full name field (required, 2 to 150 characters), email, password, and confirm password along with visible password requirement guidance (minimum 12 characters).
5. **Given** a keyboard or screen-reader user navigating Contact, Login, Register, Partnerships, or any loading screen, **When** they tab through controls, trigger validation errors, or encounter a loading indicator, **Then** every control has a programmatically associated visible label, error messages are linked to their invalid inputs, loading states are announced, and every page (including an empty checkout page) has a primary heading.

---

### User Story 3 - Reliable Routing, Resilient Error States & Bilingual Visual Polish (Priority: P2)

As a visitor browsing the platform on desktop (`1280×800`) or mobile (`375×812`) in English (LTR) or Arabic (RTL), I need catalog links and redirects to land on the right page, error states to show helpful localized copy, Arabic pages to have zero English leakage or directional glitches, and layouts to be free of visual overlap or horizontal scrolling.

**Why this priority**: Broken routes (`/catalog` returning 404), overlapping hero elements, English text leaking into Arabic pages, and raw server error strings erode user trust and degrade bilingual usability.

**Independent Test**: Navigate to `/en/catalog`, `/ar/catalog`, and a non-existent route; inspect desktop (`1280×800`) and mobile (`375×812`) views in English and Arabic across Home, Courses (including offline state), Services, Partnerships, and Checkout; verify zero overlap, zero horizontal scroll, and complete localization.

**Acceptance Scenarios**:

1. **Given** a visitor navigating to `/en/catalog`, `/ar/catalog/`, or `/en/catalog?ref=home`, **When** the page loads, **Then** they are redirected to `/en/courses` or `/ar/courses` respectively, with no query string.
2. **Given** a visitor on the Not Found page, **When** they select "Back to Services Catalog", **Then** they are navigated to the language-appropriate `/courses` page rather than the home page.
3. **Given** a visitor viewing the Home page on desktop (`1280×800`) or in Arabic on mobile (`375×812`), **When** the hero section renders, **Then** no subtitle text is clipped behind badges and no floating vocabulary card overlaps the hero photo badge, with zero horizontal overflow.
4. **Given** a visitor browsing in Arabic (`/ar`), **When** they inspect the browser tab title, capacity badges ("Max 10"), footer street addresses, and accessible navigation/language labels, **Then** all text is localized in Arabic and embedded German or phonetic (IPA) text is isolated in left-to-right reading order.
5. **Given** a visitor on the Courses page when the catalog service is unavailable, **When** the error state renders, **Then** the page displays a user-friendly localized error message with a retry action and does not display raw HTTP status text or contradictory package counts.

---

### User Story 4 - Content Polish, Mobile Drawer UX & Operational Hygiene (Priority: P3)

As a visitor and platform maintainer, I need accurate step numbering, sector-appropriate service cards, a clean mobile navigation drawer, and consistent API/configuration/module hygiene so the platform is polished for users and maintainable before upcoming feature releases.

**Why this priority**: These P2/P3 polish and hygiene fixes eliminate visual rough edges and remove configuration/documentation drift and dead modules before `Specify-11` and `Specify-12` are built on top of the codebase.

**Independent Test**: Inspect Partnerships step numbers, Services cards/CTAs, and the mobile drawer at `375×812`; verify API documentation matches live account routes 1:1, administrative portal path defaults match across all configuration and documentation files, and no unrouted/unused modules remain.

**Acceptance Scenarios**:

1. **Given** a visitor on the Partnerships page, **When** they view the partnership process steps, **Then** each step displays a single clean step number (`1.` through `8.`) without duplication.
2. **Given** a visitor on the Services page, **When** they view non-education service sectors and follow a sector call to action, **Then** each sector displays relevant imagery and they land on `/:lang/contact?sector=<slug>` instead of "Explore Courses".
3. **Given** a mobile visitor at `375×812`, **When** they open the navigation drawer, **Then** the menu button switches to a close icon and the language toggle appears only once (no duplicate toggle).
4. **Given** a maintainer auditing the platform's API specification, configuration defaults, and backend modules, **When** they compare published API routes against live account routes, check the default administrative portal path across settings/templates/proxy/docs, and scan for unused modules, **Then** routes match 1:1 with no duplicate drifting aliases, administrative path defaults are unified, and zero dead/unrouted modules remain.

---

### Edge Cases

- What happens when a verified student deletes an existing document after hitting the 20-file or 50 MB quota? Their available quota must immediately reflect the freed count and bytes so subsequent valid uploads succeed.
- What happens when a verified student uploads a file whose size is exactly 5 MB and brings their total to exactly 50 MB (or 20th file)? Uploads at the exact boundary must be accepted; exceeding by even 1 byte or 1 file must be rejected.
- What happens when the Contact form's service categories fail to load on initial render, and the user submits using "General Inquiry"? The inquiry must be accepted without requiring a catalog category ID.
- What happens when a user submits the Register form with a password shorter than 12 characters or a mismatched confirmation password? Field-level localized errors must appear on the respective fields without clearing valid inputs.
- What happens when a visitor navigates to `/en/catalog/` (trailing slash) or `/en/catalog?foo=1`? They are redirected to `/en/courses` with the query string dropped. The language comes only from the path prefix.
- What happens when two uploads from the same verified student overlap near the 20-file or 50 MB cap? The vault must never persist more than 20 files or 50 MB for that student. The upload that would cross either cap is rejected with HTTP 400.
- What happens when a visitor follows a non-education sector call to action? The Contact page opens at `/:lang/contact?sector=<slug>` so the sector can be shown. Submitting the inquiry does not send or store that query value.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001 (Document Vault Verification Gate)**: The system MUST reject document upload requests from signed-in students whose email address is not verified, returning a forbidden error without storing the file.
- **FR-002 (Document Vault Per-Student Quotas)**: The system MUST enforce per-student Document Vault upload limits of at most 20 files per student, at most 50 MB total storage per student, and at most 5 MB per individual file. Any upload that would exceed a limit, including one that overlaps another in-flight upload from the same student, MUST be rejected with HTTP 400 and a clear validation error, and MUST NOT be stored. The persisted count and total bytes MUST never exceed those caps.
- **FR-003 (Localized Form Validation)**: The system MUST display localized English and Arabic validation messages on the Contact, Login, Register, and Partnerships forms and MUST NOT expose raw technical validation strings or regular expression patterns to users.
- **FR-004 (Contact Form Resilience)**: When service categories cannot be loaded on the Contact page, the system MUST provide a localized "General Inquiry" fallback option in the Service Interest selector and accept a dedicated "General Inquiry" / empty-category submission without requiring a catalog category ID.
- **FR-005 (Authentication Form UX)**: Submitting empty fields on Login or Register MUST display localized field-level validation errors rather than a generic invalid-credentials error. The Register form MUST include one required full name field of 2 to 150 characters (persisted to the student account record), email, password, and confirm-password fields plus visible password requirement guidance (minimum 12 characters).
- **FR-006 (WCAG 2.1 AA Form & Page Accessibility)**: Every form control on Contact, Login, Register, and Partnerships MUST have an explicitly associated visible label, a field name, invalid-state indication, and programmatically linked error descriptions. Loading spinners MUST have accessible labels, and every page (including the empty Checkout state) MUST have a primary `<h1>` heading.
- **FR-007 (Catalog Routing & Not-Found Navigation)**: Navigating to `/:lang/catalog`, including a trailing slash or a query string, MUST redirect to `/:lang/courses` for that language and MUST drop the query string. The Not Found page's "Back to Services Catalog" link MUST navigate to `/:lang/courses` for the active language.
- **FR-008 (Responsive Visual Layout)**: The Home hero section MUST render without subtitle clipping on desktop (`1280×800`) and without the floating Vocabulary card overlapping the hero photo badge on mobile Arabic (`375×812`), maintaining zero horizontal overflow at both viewports in LTR and RTL.
- **FR-009 (Arabic Localization & Directional Isolation)**: Arabic (`/ar`) pages MUST localize the document title, capacity badge ("Max 10"), footer street addresses, and accessible labels for navigation and language controls. German text and phonetic (IPA) transcriptions embedded in Arabic content MUST be isolated in left-to-right reading direction.
- **FR-010 (Courses Offline Error State)**: When the catalog service fails on the Courses page, the system MUST display a user-friendly localized error message with a retry action and MUST NOT display raw HTTP status errors or contradictory package counts.
- **FR-011 (Content & Mobile Drawer Polish)**: The Partnerships page MUST render single, non-duplicated step numbers (`1.`–`8.`). The Services page MUST display sector-appropriate imagery and route non-education sector calls to action to `/:lang/contact?sector=<slug>` for display only, without adding or requiring a sector field on the inquiry API, reserving "Explore Courses" for education sectors. The mobile navigation drawer (`375×812`) MUST toggle the menu button icon to a close icon when open and MUST NOT duplicate the language toggle.
- **FR-012 (API & Documentation Parity)**: Duplicate account-management alias routes MUST be removed so that only the canonical routes defined in the published API specification remain (with any frontend callers updated accordingly), achieving 1:1 parity.
- **FR-013 (Administrative Path Configuration Parity)**: The default administrative portal path MUST be standardized to `secure-admin-portal/` across application settings, environment example templates, reverse-proxy configuration, and launch documentation.
- **FR-014 (Dead Code Removal)**: Both unused/unrouted backend modules (the unused catalog pagination module and the duplicate unrouted inquiries sitemap module) MUST be deleted so zero dead modules remain.

### Key Entities *(include if feature involves data)*

- **Student Account**: Represents a registered student with an email verification status (`verified` / `unverified`) and a required full name of 2 to 150 characters.
- **Student Document**: Represents an uploaded file owned by a verified student, tracking file size in bytes and contributing to the student's total file count (max 20) and total storage usage (max 50 MB).
- **Contact Inquiry**: Represents a visitor's inquiry submission, associated with either a catalog service category or the "General Inquiry" fallback when categories are unavailable.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of document upload attempts by unverified students are rejected with HTTP 403 before persistence. 100% of uploads that would exceed the 5 MB per-file, 20-file, or 50 MB total-storage quota, including overlapping uploads, are rejected with HTTP 400 and a clear validation error, and the stored count and bytes never exceed those caps.
- **SC-002**: Zero raw technical validation strings, zero regular expression patterns, and zero raw HTTP 500 error messages appear on any public or authentication page in English or Arabic.
- **SC-003**: Zero WCAG 2.1 AA form-labeling, error-association, loading-indicator, or missing-primary-heading violations exist across Contact, Login, Register, Partnerships, and Checkout in English and Arabic.
- **SC-004**: Zero visual element overlap and zero horizontal overflow occur at both `375×812` and `1280×800` viewports in both English (LTR) and Arabic (RTL).
- **SC-005**: 100% of Arabic (`/ar`) visible text, browser titles, and accessible labels are localized with proper left-to-right isolation for German/IPA terms.
- **SC-006**: Live account-management endpoints match the published API specification 1:1, administrative portal path defaults match across all configuration and documentation files, and zero dead/unrouted backend modules remain.

## Assumptions

- This specification covers strictly the 14 verified remediation defects (`R1-01` through `R1-14`) from `audit_report_remediation_converge_1.md` and is intended to be completed before `Specify-11` (Guest Boundary & Role Dashboards) and `Specify-12` (Paymob Refunds, Notifications & Staff TOTP Recovery).
- Password policy on the Register form follows the existing project constitution (minimum 12 characters, without arbitrary complexity rules that reject long passphrases).
- Existing authentication, session handling, and Document Vault file-type restrictions (JPEG, PNG, PDF) remain unchanged and are reused.
- When unifying duplicate account-management routes (`FR-012`), the canonical route names defined in the published API specification are the source of truth.
