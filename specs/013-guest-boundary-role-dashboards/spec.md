# Feature Specification: Strict Guest Browse-Only Boundary & Role-Based Dashboards

**Feature Branch**: `013-guest-boundary-role-dashboards`

**Created**: 2026-12-05

**Status**: Implemented

**Input**: User description: "Specify-11-guest-boundary-and-role-dashboards.md"

## Clarifications

### Session 2026-12-05

- Q: How should the root landing page and legal pages (Privacy Policy, Terms of Service) behave for unauthenticated Guests? → A: Redirect root/landing to courses; keep legal pages (Privacy, Terms) public for Guests.
- Q: Should unauthenticated Guests be able to add courses to their cart while browsing the catalog? → A: Allow Guests to add items to cart while browsing, then redirect to sign-in at checkout (preserving cart).
- Q: How should Admissions Milestones on the Student Tracking Dashboard be determined? → A: Automatically derived from existing state (Account Verified → Paid Order → Vault Complete → Advisor Review).
- Q: Should Institutional Partnership Lead pipeline stages enforce strict forward-only transitions or allow flexible stage changes? → A: Flexible transitions: Staff Advisors can move leads to any stage (including reopening Closed leads), with every change audit-logged.
- Q: What thresholds should trigger a degraded/warning status on the Superuser System Health Dashboard? → A: Worker heartbeat stale > 5 min; unreconciled pending orders > 24 hours; live ping for data/cache stores.
- Q: When is the Document Vault milestone treated as complete on the Student Tracking Dashboard? → A: Complete when at least one file exists in each of passport, high school transcript, language certificate, and university admission (`other` optional).
- Q: What makes the Advisor Review milestone complete? → A: Complete only after a Staff Advisor explicitly marks that student's dossier reviewed (new staff action, audit-logged).
- Q: If a Guest cart and an existing account cart both exist at sign-in, what happens? → A: Merge both carts; the same course keeps the higher quantity, still subject to existing quantity caps.
- Q: How interactive should the Staff Operations and University CRM dashboard be? → A: Read-only summaries and links for dossiers, orders/refunds, and inquiries; partnership stage and notes are editable on this dashboard.
- Q: After sign-in, where should someone land when the return path is missing or unsafe? → A: Students go to the Student Tracking Dashboard; Staff Advisors and Superusers go to the staff portal home.
- Q: Which records count as pending or new on the staff operations summaries? → A: New sign-ups and document uploads from the last 7 days; contact inquiries that are still unanswered, newest 20.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Strict Guest Browse-Only Boundary (Priority: P1)

Unauthenticated visitors (Guests) can browse the public course and product catalog, view public legal pages (Privacy Policy, Terms of Service), add courses to their cart while browsing, and access account sign-in, registration, and password recovery screens, but cannot access any protected screens or submit inquiries, partnership leads, or orders without signing in. Visiting the root/landing page redirects Guests directly to the course catalog. Any attempt by a Guest to visit a protected page (including proceeding to checkout) immediately redirects them to the sign-in screen while preserving their intended destination (and cart items) so they can resume after signing in. If the account already has a cart, sign-in merges it with the guest cart: the same course keeps the higher quantity, still subject to existing quantity caps.

**Why this priority**: Enforcing the strict guest boundary is a foundational security and access-control requirement that eliminates anonymous checkout, anonymous order tracking tokens, and unauthenticated form submissions before role-specific dashboards are introduced.

**Independent Test**: Can be fully tested by visiting the root page, catalog pages, legal pages, authentication pages, and every protected page (checkout, orders, profile, dashboard, contact, partnerships) while signed out, verifying that root redirects to courses, only catalog, legal, and authentication pages load, cart items persist across sign-in, and all other routes and protected actions redirect to sign-in or reject unauthenticated requests.

**Acceptance Scenarios**:

1. **Given** an unauthenticated visitor, **When** they navigate to the course catalog, a product detail page, a public legal page (Privacy Policy, Terms of Service), or any authentication screen (sign in, register, forgot password, reset password), **Then** the requested page loads normally in their active language without requiring sign-in.
2. **Given** an unauthenticated visitor, **When** they navigate to the root/landing page, **Then** they are redirected to the course catalog in their active language.
3. **Given** an unauthenticated visitor browsing the catalog, **When** they add courses to their cart and click to proceed to checkout, **Then** they are redirected to the sign-in screen with checkout preserved as the return destination, and their cart items remain intact after signing in. If that account already has a cart, the two carts are merged and the same course keeps the higher quantity within existing quantity caps.
4. **Given** an unauthenticated visitor, **When** they navigate to any protected screen (such as checkout, orders, profile, student dashboard, contact, or partnerships), **Then** they are immediately redirected to the sign-in screen with their original destination preserved, and no protected content flashes on screen before the redirect.
5. **Given** an unauthenticated visitor redirected to sign-in from a protected page, **When** they sign in successfully, **Then** they are returned to the originally requested protected destination (provided it is a valid internal path). If the return path is missing or unsafe, a Student lands on the Student Tracking Dashboard and a Staff Advisor or Superuser lands on the staff portal home.
6. **Given** an unauthenticated visitor attempting to submit a checkout, view or track an order, submit a contact inquiry, or submit a partnership inquiry directly, **Then** the platform rejects the request as unauthenticated, and previously supported guest checkout or temporary guest order tracking tokens are no longer accepted.

---

### User Story 2 - Interactive Student Tracking Dashboard (Priority: P2)

A signed-in Student can open a dedicated Student Tracking Dashboard from the authenticated navigation header (in both English and Arabic) to see a consolidated view of their active and past orders, document vault completeness, and admissions milestones in one place. The first three milestones follow account, payment, and vault state; Advisor Review completes only after a Staff Advisor marks the dossier reviewed.

**Why this priority**: Students currently lack a central operational overview of their enrollment journey, forcing them to navigate across multiple separate screens to check payment status, missing documents, and next steps.

**Independent Test**: Can be fully tested by signing in as a Student with existing orders and uploaded documents (and also as a new Student with no orders or documents), opening the dashboard in English and Arabic at mobile and desktop viewports, and verifying accurate scoped data, invoice links, payment retry for unpaid orders, document upload/preview shortcuts, and milestone advisories.

**Acceptance Scenarios**:

1. **Given** a signed-in Student, **When** they open the Student Tracking Dashboard from the navigation header, **Then** they see only their own active and past orders with current payment status, invoice links for paid orders, and a one-click payment retry action for unpaid orders.
2. **Given** a signed-in Student viewing the dashboard, **When** they inspect the Document Vault section, **Then** they see a checklist of required categories (`passport`, `high_school_transcript`, `language_certificate`, `university_admission`; `other` is optional), an overall completeness progress indicator that reaches complete only when each required category has at least one file, and quick links to upload missing documents or preview uploaded ones.
3. **Given** a signed-in Student viewing the dashboard, **When** they inspect the Admissions Milestones section, **Then** they see progress derived as `Account Verified` (email verified) → `Paid Order` (at least one paid order) → `Vault Complete` (one file in each required category) → `Advisor Review` (complete only after a Staff Advisor explicitly marks that dossier reviewed) along with actionable next-step advisories.
4. **Given** a signed-in Student with no orders and no uploaded documents, **When** they open the dashboard, **Then** each section displays a clear, helpful empty state guiding them to browse courses or upload their first document.

---

### User Story 3 - Staff Advisor Operations & University CRM Dashboard (Priority: P3)

A signed-in, two-factor-verified Staff Advisor can view an Operations & University CRM Dashboard inside the isolated staff administration portal to monitor pending student admissions dossiers, the order and refund queue, unanswered contact inquiries, and an institutional university partnership pipeline. Dossier, order/refund, and inquiry panels are read-only summaries with links into existing admin tools. Partnership stage changes and advisor notes are editable on this dashboard, with flexible stage transitions and automatic audit logging. Marking a student dossier reviewed is a separate audit-logged staff action that completes that student's Advisor Review milestone.

**Why this priority**: Staff Advisors need a single operational view to triage incoming student dossiers, orders, inquiries, and university partnership leads without leaving the hardened staff administration portal.

**Independent Test**: Can be fully tested by signing in to the staff administration portal as a two-factor-verified Staff Advisor, viewing the operations summary panels, moving a partnership lead across pipeline stages (including reopening a closed lead) with advisor notes, and verifying that every change is recorded in the audit log.

**Acceptance Scenarios**:

1. **Given** a two-factor-verified Staff Advisor on the staff portal home screen, **When** the dashboard loads, **Then** they see read-only summaries with links for pending student admissions dossiers (sign-ups and document uploads from the last 7 days), the order and refund queue (counts by payment status and recent orders), and unanswered contact inquiries (newest 20). Refund approval and inquiry replies stay in existing admin tools.
2. **Given** a Staff Advisor managing institutional university partnerships, **When** they view or update a partnership lead on this dashboard, **Then** they can move it freely between any of the pipeline stages (`New`, `Contacted`, `Feasibility`, `MoU Signed`, `Closed`), including reopening a `Closed` lead, and record advisor notes.
3. **Given** a Staff Advisor updating a partnership lead's stage or advisor notes, **When** the change is saved, **Then** an immutable audit log entry is automatically recorded capturing who made the change, what changed, and when.

---

### User Story 4 - Superuser Governance & System Health Dashboard (Priority: P4)

A signed-in, two-factor-verified Superuser can view a Governance & System Health section on the staff administration portal home screen (hidden from non-superuser staff) showing staff roster security status, recent security audit events, operational health indicators with defined warning thresholds, and quick links to privilege management.

**Why this priority**: Superusers require visibility into staff two-factor enrollment, active account lockouts, immutable security audit trails, and platform health to maintain governance and detect operational issues early.

**Independent Test**: Can be fully tested by signing in as a Superuser to verify all governance and health panels render accurately (including degraded/warning states when thresholds are breached), and signing in as a standard Staff Advisor to verify that the Superuser Governance & System Health section is completely hidden and inaccessible.

**Acceptance Scenarios**:

1. **Given** a two-factor-verified Superuser on the staff portal home screen, **When** the dashboard loads, **Then** they see the staff roster with each staff member's two-factor authentication enrollment status and active lockout status, recent immutable security audit events, operational health indicators (background worker heartbeat flagging stale if > 5 minutes, pending order reconciliation flagging unreconciled orders older than 24 hours, and live connectivity checks for core data and cache stores), and quick links to user privilege management.
2. **Given** a standard Staff Advisor (non-superuser) on the staff portal home screen, **When** the dashboard loads, **Then** the Superuser Governance & System Health section is not rendered and its underlying data is not exposed.

---

### Edge Cases

- **Open-redirect attempt on return destination**: If a Guest is sent to the sign-in screen with an external URL, protocol-relative URL (e.g., `//evil.example`), or malformed return destination, the platform MUST ignore the unsafe destination. After sign-in, a Student goes to the Student Tracking Dashboard and a Staff Advisor or Superuser goes to the staff portal home.
- **Guest cart merged with an existing account cart**: On sign-in, guest lines and account lines are combined. When both carts contain the same course, the kept quantity is the higher of the two and MUST NOT exceed the existing per-course quantity cap.
- **Advisor Review without a staff mark**: Vault Complete does not complete Advisor Review. The milestone stays incomplete until a Staff Advisor explicitly marks that student's dossier reviewed.
- **Unauthenticated deep link with language prefix**: If a Guest visits a protected route in Arabic or English, the redirect to the sign-in screen MUST preserve the active language.
- **Expired session while viewing Student Dashboard**: If a Student's session expires while on the dashboard, subsequent data refreshes MUST redirect them to sign-in with the dashboard preserved as the return destination without exposing stale or error-leaking internals.
- **Partial data failure on Student Dashboard**: If one dashboard widget (e.g., milestones or document checklist) fails to load, the remaining sections MUST still render with a clear retry action for the affected section.
- **Health check degradation on Superuser Dashboard**: If a background worker, cache, or database health probe is unreachable or times out, the Superuser dashboard MUST still load and display a clear degraded/offline status for the affected subsystem rather than failing the entire page.
- **Unauthorized access to Staff or Superuser views**: If a Student or Guest attempts to access any staff or superuser administration view or data, access MUST be denied and no staff or superuser UI controls may appear in the public student application.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The public web application MUST permit unauthenticated Guest access exclusively to course/product catalog browsing, public legal pages (Privacy Policy, Terms of Service), and authentication screens (sign in, registration, forgot password, and reset password). Navigating to the root/landing page as a Guest MUST redirect to the course catalog in the active language.
- **FR-002**: Unauthenticated Guests MUST be able to add courses to their cart while browsing the catalog; attempting to proceed to checkout or access any route outside the allowed catalog, legal, and authentication screens MUST immediately redirect to the sign-in screen in the active language, preserving the requested path as a return destination and retaining cart items across sign-in without rendering protected content beforehand. If the signed-in account already has a cart, the platform MUST merge both carts, keeping the higher quantity for a shared course and enforcing existing quantity caps.
- **FR-003**: Post-login redirection MUST validate that the return destination is a same-origin relative internal path. If the value is missing, external, or malformed, a Student MUST land on the Student Tracking Dashboard and a Staff Advisor or Superuser MUST land on the staff portal home.
- **FR-004**: All non-catalog, non-authentication platform actions—including checkout, order viewing and management, contact inquiry submission, and partnership lead submission—MUST require an authenticated session and reject unauthenticated requests.
- **FR-005**: The platform MUST discontinue guest checkout and temporary guest order tracking tokens so that orders can only be created and viewed by authenticated account holders (or staff via the staff administration portal).
- **FR-006**: The public web application MUST provide a Student Tracking Dashboard accessible from the authenticated navigation header in both English and Arabic, displaying data scoped strictly to the currently signed-in Student.
- **FR-007**: The Student Tracking Dashboard MUST display: (a) active and past orders with current payment status, invoice links for paid orders, and a one-click payment retry action for unpaid orders; (b) a Document Vault checklist for `passport`, `high_school_transcript`, `language_certificate`, and `university_admission` (`other` optional), with completeness complete only when each required category has at least one file, plus quick upload/preview links; and (c) admissions milestones (`Account Verified` when email is verified → `Paid Order` when the student has at least one paid order → `Vault Complete` per the checklist rule → `Advisor Review` only after an explicit staff dossier-reviewed mark) with next-step advisories.
- **FR-008**: The Student Tracking Dashboard MUST support loading, empty, error (with retry), and partial-failure states, and MUST render cleanly in both English (LTR) and Arabic (RTL) at mobile (375×812) and desktop (1280×800) viewports while meeting WCAG 2.1 AA accessibility standards.
- **FR-009**: The isolated staff administration portal MUST provide a Staff Operations & University CRM Dashboard for two-factor-verified Staff Advisors. Dossier, order/refund, and inquiry panels are read-only summaries with links into existing admin tools: sign-ups and document uploads from the last 7 days, order and refund status counts with recent orders, and unanswered contact inquiries (newest 20). Refund approval and inquiry replies are out of scope on this dashboard. Partnership stage and advisor notes are editable here.
- **FR-010**: Institutional partnership leads MUST support a defined pipeline status lifecycle (`New`, `Contacted`, `Feasibility`, `MoU Signed`, `Closed`) with flexible stage transitions (allowing Staff Advisors to move leads to any stage, including reopening `Closed` leads) and advisor notes, with every status or note change automatically recorded in the immutable audit log. A Staff Advisor MUST be able to mark a student's dossier reviewed; that action completes the student's Advisor Review milestone and MUST be recorded in the immutable audit log.
- **FR-011**: The isolated staff administration portal MUST provide a Superuser-only Governance & System Health section (completely hidden from non-superusers) displaying: (a) the staff roster with two-factor authentication enrollment status and active lockout status; (b) recent immutable security audit events; (c) operational health indicators flagging degraded/warning status when background worker heartbeat is stale (> 5 minutes), pending orders remain unreconciled (> 24 hours), or live connectivity checks to core data/cache stores fail; and (d) quick links to user privilege management.
- **FR-012**: No staff or superuser dashboard interfaces or administrative actions may be exposed in the public student web application.

### Key Entities *(include if feature involves data)*

- **Student Dashboard Summary**: A read-only, student-scoped aggregation combining the student's orders, document vault completeness (required categories: `passport`, `high_school_transcript`, `language_certificate`, `university_admission`), and admissions milestones (`Account Verified`, `Paid Order`, `Vault Complete`, `Advisor Review`).
- **Dossier Review Mark**: A staff-set, audit-logged flag on a student that completes the Advisor Review milestone. It is independent of vault completeness.
- **Partnership Lead**: An institutional university partnership inquiry record extended with a flexible pipeline status (`New`, `Contacted`, `Feasibility`, `MoU Signed`, `Closed`) and free-text advisor notes.
- **Audit Log Entry**: An immutable record of administrative and security-relevant actions (including partnership lead updates and staff/user governance changes), capturing actor, action, target, and timestamp.
- **Staff Security Status**: A governance view of each staff account's two-factor authentication enrollment state and active login lockout state.
- **System Health Snapshot**: A point-in-time operational status summary covering background worker heartbeat (warning if > 5 minutes stale), pending order reconciliation state (warning if unreconciled > 24 hours), and live connectivity checks for core data/cache stores.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of unauthenticated attempts to access protected routes or submit protected actions (checkout, orders, contact, partnerships, profile, dashboard) are blocked or redirected to sign-in with zero flash of protected UI.
- **SC-002**: 100% of open-redirect test payloads supplied as return destinations are rejected. Students then land on the Student Tracking Dashboard; Staff Advisors and Superusers land on the staff portal home.
- **SC-007**: When a guest cart and an account cart are merged at sign-in, every distinct course from either cart is present and a shared course keeps the higher quantity without exceeding existing quantity caps.
- **SC-003**: Signed-in Students can view their orders, document completeness, and admissions milestones from the Student Tracking Dashboard in under 3 seconds under normal load, in both English (LTR) and Arabic (RTL), with zero horizontal overflow at 375 px mobile width.
- **SC-004**: 100% of partnership lead stage transitions and advisor note edits performed by Staff Advisors produce a corresponding immutable audit log entry.
- **SC-005**: 0% of Superuser Governance & System Health data or UI controls are visible or accessible to standard Staff Advisors, Students, or Guests.
- **SC-006**: 0% of staff or superuser administrative screens are exposed in the public student web application.

## Assumptions

- **Constitution Alignment**: The project constitution (Principle III) has been amended to v2.3.0 (`T001`) to enforce the strict Guest Browse-Only boundary and discontinue guest checkout and temporary guest order tokens.
- **Prerequisite Remediation**: Prior authentication form, routing, and accessibility remediation work (`audit_report_remediation_converge_1`) is completed before this feature is built.
- **Existing Role & Security Model**: The existing three authenticated roles (Student, Staff Advisor with two-factor verification, and Superuser with two-factor verification) and the isolated staff administration portal remain the foundation for access control.
- **Contact & Partnership Forms**: Because Guests are now browse-only, authenticated Students (or signed-in users) can still access and submit contact and partnership forms after signing in.
