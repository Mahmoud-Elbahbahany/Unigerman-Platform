# Feature Specification: Contact, Legal Compliance, and Search Discovery

**Feature Branch**: `010-contact-legal-seo`

**Created**: 2026-11-28

**Status**: Draft

**Input**: User description: "Specify-10-contact-inquiries-legal-and-seo.md"

## Clarifications

### Session 2026-11-28

- Q: What public addresses do the refund policy, privacy policy, and terms use? → A: `/en/refund-policy`, `/en/privacy-policy`, and `/en/terms`, with the same slugs under `/ar/`.
- Q: How does a visitor open a branch map? → A: A labeled control opens the published location in the visitor’s map application. The contact page does not embed a third-party map.
- Q: Which inquiry statuses can staff set? → A: New leads start as new. Staff may move new to contacted, and contacted to closed. Closed stays closed.
- Q: What must a message and an Egyptian mobile number contain? → A: The message is 20 to 2000 characters. The phone is an Egyptian mobile number: 11 digits starting with 01, or the same number written with a +20 prefix.
- Q: How long is an inquiry kept, and which category pages belong in the site map? → A: Inquiries are kept for the life of the platform in this version; visitors cannot delete them. The site map includes every category page the catalog already publishes, in both languages.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Parent requests a Maadi consultation (Priority: P1)

A parent or sponsor in Cairo opens the contact page, sees the New Cairo headquarters and the Maadi branch with address, hours, phone, and a control that opens the branch location in their map application, and sends a consultation request to the Maadi branch so an advisor can call to book an in-person meeting.

**Why this priority**: In-person advisory is how UniGerman proves credibility to parents and sponsors. Without a trustworthy branch page and a routed inquiry, staff cannot follow up.

**Independent Test**: Open the Arabic contact page, choose Maadi, enter valid contact details, and submit. The visitor sees a success message in Arabic. The inquiry is saved for staff with status new and is directed to the Maadi intake team. Repeat the same path in English for New Cairo.

**Acceptance Scenarios**:

1. **Given** valid name, email, Egyptian mobile number, Maadi as the branch, a service interest, and a message, **When** the visitor sends the inquiry, **Then** the inquiry is saved, the visitor sees a clear success message in the active language, and staff are notified without the visitor waiting for the email to finish.
2. **Given** an automated sender that fills the field reserved for bots, **When** the form is submitted, **Then** nothing is saved and no staff member is notified. The public page does not reveal that the submission was discarded as spam.
3. **Given** an inquiry for Maadi, **When** it is saved, **Then** the Maadi intake team receives the visitor’s contact details. An inquiry for New Cairo reaches the New Cairo intake team.
4. **Given** the same network location has already sent three inquiries in the last ten minutes, **When** a fourth is sent, **Then** it is refused and the visitor is told to wait. The extra inquiry is not saved.

---

### User Story 2 - Applicant reads consumer protections before booking (Priority: P1)

A prospective applicant reads the refund policy, privacy policy, and terms in English or Arabic before paying, so they know the 14-day cancellation right under Egyptian Consumer Protection Law No. 181 of 2018, when fees become non-refundable, how student information may be shared, and that disputes sit under Egyptian law.

**Why this priority**: Publishing these terms is a legal duty. Sponsors and document reviewers rely on explicit authenticity and consumer-protection wording.

**Independent Test**: Open the refund, privacy, and terms pages in English and Arabic. Confirm the 14-day window, the non-refundable milestones, the cross-border sharing statement, Egyptian law and Cairo courts, and the visa-timing disclaimer are present and readable in both languages.

**Acceptance Scenarios**:

1. **Given** the refund policy, **When** the visitor reads it, **Then** it states the 14-day cancellation window under Law 181 of 2018 and lists services that become non-refundable once operational work has started: academic assessment completed, UniAssist application submitted, German embassy appointment locked, or certified translations initiated.
2. **Given** Arabic is active, **When** the visitor opens the refund, privacy, or terms page, **Then** the text is complete, authoritative Arabic with correct legal terms, in a right-to-left layout.
3. **Given** the terms, **When** the visitor reads dispute and visa sections, **Then** disputes are stated to fall under Egyptian law and Cairo courts, and the text states that UniGerman does not promise a German Embassy Cairo visa interview date.
4. **Given** the privacy policy, **When** the visitor reads data sharing, **Then** it states when student personal information may be shared with German universities, UniAssist, blocked-account banks (*Sperrkonto*), and the German Embassy, and the limits of that sharing.

---

### User Story 3 - Search engines discover the full public catalog (Priority: P2)

A search engine retrieves the site map and crawl rules so every public educational service page, in English and Arabic, can be indexed, while private and administrative areas stay out of the index.

**Why this priority**: Discoverability of the full service catalog depends on a complete site map and clear crawl rules. It follows the contact and legal pages because those pages must exist to be listed.

**Independent Test**: Request the site map and the crawl rules. Both succeed. The site map lists all 100 service pages in English and Arabic, plus category, partnership, and contact addresses, each with a last-modified date. The crawl rules allow public catalog pages and refuse the application interface, staff administration, and student profile.

**Acceptance Scenarios**:

1. **Given** a request for the crawl rules, **When** they are read, **Then** public catalog routes may be indexed and the application interface, staff administration, and student profile routes may not.
2. **Given** a request for the site map, **When** it is read, **Then** it lists every one of the 100 service pages under both the English and Arabic product addresses, with a last-modified date, plus category landing pages, institutional partnerships, and the contact page in both languages.
3. **Given** a product address taken from the site map, **When** a crawler opens it, **Then** the page is found and presents a complete public title and description suitable for search results.

---

### Edge Cases

- If staff notification cannot be delivered, the inquiry stays saved with status new so staff can still read it in staff administration. The visitor has already been told the inquiry was received.
- A visitor who leaves a required field empty, enters a malformed email, enters a message outside 20 to 2000 characters, or enters a phone number that is not an Egyptian mobile number (11 digits starting with 01, optionally prefixed with +20) sees field-level guidance and can correct the form. Nothing is saved until the inquiry is valid.
- A very long message wraps, and the full text remains available to the visitor and to staff.
- The contact form shows loading while the request runs, then success or a plain error with a way to try again. Failure of one inquiry does not hide branch details already on the page.
- Legal and contact pages at a 375 pixel width do not scroll sideways. Primary controls are at least 44 pixels on the shortest side, have visible labels, and work with a keyboard and a screen reader.
- When the visitor prefers reduced motion, maps and page changes do not rely on animation.
- The site map stays fast under heavy crawler traffic. It is served from a prepared copy so generating it does not slow public pages.
- A public address that this feature publishes (contact, refund, privacy, terms, and each catalog page in the site map) is found. It does not return a not-found page.
- Paid advertising pixels and a chat widget are out of scope. Inquiries arrive only through the contact form.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The platform MUST publish a contact experience in English (`/en/contact`) and Arabic (`/ar/contact`) showing two branches: New Cairo Headquarters (Capital Mall) and Maadi (El Laselky). Each branch MUST show address, working hours, phone numbers, and a labeled control that opens that branch’s published location in the visitor’s map application. The contact page MUST NOT embed a third-party map. New Cairo headquarters hours MUST be Saturday through Thursday, 10:00 AM to 7:00 PM. Maadi MUST show its published consultation hours.
- **FR-002**: A visitor MUST be able to submit an inquiry with full name, email, Egyptian mobile phone, target branch (`new-cairo` or `maadi`), service interest, and message. The message MUST be 20 to 2000 characters. The phone MUST be an Egyptian mobile number of 11 digits starting with 01, or the same number with a +20 prefix. The form MUST check these fields before sending, and the platform MUST check them again before saving. Invalid inquiries are not saved.
- **FR-003**: A valid inquiry MUST be stored with a unique identifier, branch, name, email, phone, service interest, message, status, and time received. Status MUST be one of new, contacted, or closed, and MUST start as new. Staff MUST review and update status only in staff administration, which is not part of the public site. Staff MAY move new to contacted, and contacted to closed. Closed MUST stay closed. Inquiries MUST be kept for the life of this version of the platform. Visitors MUST NOT be able to delete an inquiry.
- **FR-004**: After a valid inquiry is stored, the visitor MUST receive confirmation immediately. Notification to the matching branch’s advisors MUST happen afterward and MUST NOT block that confirmation. Notification uses the platform’s existing transactional mail path.
- **FR-005**: The contact form MUST ignore submissions that complete a hidden field intended only for automated senders, without storing them or notifying staff.
- **FR-006**: The platform MUST refuse more than three inquiry submissions from the same network location within ten minutes and MUST tell the visitor to wait.
- **FR-007**: The platform MUST publish a refund policy at `/en/refund-policy` and `/ar/refund-policy` that states the 14-day cancellation right under Egyptian Consumer Protection Law No. 181 of 2018 and the non-refundable exclusions once operational work has commenced (academic assessment completed, UniAssist application submitted, German embassy appointment locked, or certified translations initiated).
- **FR-008**: The platform MUST publish a privacy policy at `/en/privacy-policy` and `/ar/privacy-policy` that explains how student personal information is processed and when it may be shared with German universities, UniAssist, blocked-account banks (*Sperrkonto*), and the German Embassy.
- **FR-009**: The platform MUST publish general terms at `/en/terms` and `/ar/terms`. The terms MUST place disputes under Egyptian law and Cairo courts, and MUST state that the platform does not promise a German Embassy Cairo visa interview date.
- **FR-010**: The platform MUST serve a site map that includes every one of the 100 public service pages in both English and Arabic, with a last-modified date, plus every category page the catalog already publishes in both languages, institutional partnerships, and the contact page in both languages. The refund, privacy, and terms pages MUST be included in both languages.
- **FR-011**: The platform MUST serve crawl rules that allow indexing of public catalog routes and disallow the application interface, staff administration, and student profile routes.
- **FR-012**: English and Arabic MUST both be available for contact and the three legal pages. Arabic MUST use right-to-left layout. The active language MUST appear in the address. Contact and legal screens MUST show loading, empty, error, and success states where data or a form is involved.
- **FR-013**: Automated checks in the project quality gate MUST cover inquiry validation and the handoff to staff notification. A browser pass before release MUST cover the contact page, the three legal pages, and successful retrieval of the site map and crawl rules.
- **FR-014**: Traceability only. This feature records business outcomes BR-007, BR-009, and BR-010; published requirement FR-018; legal rules BRL-001 and BRL-004; constraints CON-001, CON-002, and RSK-001; stakeholders STK-03, STK-06, and STK-07; and targets KPI-003 (no false not-found results on public routes) and KPI-005 (all 100 service pages eligible for indexing). It adds no behavior beyond FR-001 through FR-013.

### Key Entities

- **Branch**: New Cairo Headquarters (Capital Mall) or Maadi (El Laselky). Holds address, hours, phone numbers, and a location the visitor opens in their own map application. An inquiry names exactly one branch.
- **Inquiry**: A visitor’s consultation request. Holds identifier, branch, name, email, Egyptian mobile phone, service interest, message (20 to 2000 characters), status, and time received. Status moves only from new to contacted, then from contacted to closed. Staff notification is derived from the branch. The record is kept for the life of this version.
- **Legal document**: One of refund policy, privacy policy, or terms. Holds authoritative English and Arabic text covering the consumer, privacy, and dispute statements in FR-007 through FR-009.
- **Search listing**: One public address included in the site map, with language and last-modified date. Covers service pages, category pages, partnerships, and contact.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: All 100 catalog services appear in the site map in both English and Arabic, and a check of those addresses finds each page.
- **SC-002**: A visitor with a valid inquiry sees confirmation within one second of sending it. Branch advisors are notified of that inquiry without the visitor waiting on the notification. At least 95% of valid first-time submissions succeed without the visitor contacting support.
- **SC-003**: A compliance reading of the refund, privacy, and terms pages, in English and Arabic, confirms the 14-day Law 181 of 2018 window, the four non-refundable milestones, the cross-border sharing statement, Egyptian law and Cairo courts, and the visa-date disclaimer.
- **SC-004**: A search-quality review of public catalog and landing pages scores 100 out of 100, and public routes in this feature produce no false not-found results.
- **SC-005**: A parent can find Maadi or New Cairo details and submit a branch-specific inquiry in one sitting, in either language, on a 375 pixel-wide screen.

## Assumptions

- The public site shell, language-prefixed addresses, and English/Arabic switching already exist. Payment notification mail already exists and is reused for inquiry alerts. This feature does not add a second mail provider.
- Branch street addresses, phone numbers, Maadi consultation hours, and map locations are supplied as approved editorial content for Capital Mall (New Cairo) and El Laselky (Maadi). This specification does not invent unpublished phone numbers.
- The service-interest list matches the public advisory services already in the catalog. It is the same set in English and Arabic.
- Staff read and update inquiry status only in staff administration. The public site does not show a staff inbox.
- If advisor notification fails, the stored inquiry with status new is the recovery path. The visitor is not asked to submit again solely because mail failed.
- Site-map freshness uses a prepared copy so crawler traffic does not query the catalog on every request. The copy still lists the current 100 services.
- Advertising pixels and a chat widget are out of scope. Inquiries are asynchronous form submissions only.
- Constitution constraints that bind this feature: persistent records stay in the platform database, including stored application errors; staff notification runs as background work; contact and legal pages use language-prefixed public addresses; staff administration stays off the public site; English and Arabic ship together with Arabic mirroring, 44-pixel touch targets, keyboard access, and reduced-motion support.
