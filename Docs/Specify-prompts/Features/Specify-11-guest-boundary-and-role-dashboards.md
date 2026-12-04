# Specify-11: Strict Guest Browse-Only Boundary & Role-Based Dashboards

> **Type**: New Feature Specification Prompt (for `/speckit-specify`)  
> **Depends On**: `audit_report_remediation_converge_1.md` (run remediation first so auth forms, routing, and accessibility are clean before building dashboards)  
> **Perspectives**: `FE` · `BE` · `FS` · `ARCH` · `SEC`

---

## Problem Statement
Currently, unauthenticated Guests can submit contact inquiries, place guest orders, and track orders via 24-hour signed tokens, and none of the authenticated user roles (Student, Staff Advisor, Superuser) have a dedicated operational dashboard.

This feature enforces a strict **Guest Browse-Only** boundary and delivers tailored, role-based dashboards for all three authenticated roles (**Student**, **Staff Advisor**, and **Superuser**) while preserving the strict security boundary that keeps staff/superuser administration off the public SPA.

---

## User Stories

### US-11.1 — Strict Guest Browse-Only Boundary
As the platform, I must restrict **Guest (unauthenticated)** users exclusively to browsing courses/catalog (`/:lang/courses`, `/:lang/products/:slug`, `/:lang/catalog` → `/:lang/courses`) and accessing authentication screens (`/:lang/login`, `/:lang/register`, `/:lang/forgot-password`, `/:lang/reset-password`). Any attempt by an unauthenticated user to visit checkout, orders, profile, dashboard, contact, partnerships, or any other protected route MUST immediately redirect to `/:lang/login?returnTo=<encoded_path>`, and all non-catalog/non-auth backend endpoints MUST return `401 Unauthorized` (removing guest checkout and 24-hour guest order tokens).

### US-11.2 — Interactive Student Tracking Dashboard (`/:lang/dashboard`)
As a signed-in **Student**, I want an interactive **Student Tracking Dashboard** (linked in the authenticated header in both EN and AR) displaying:
- Active and past orders with real-time payment status, invoice links, and one-click payment retry for unpaid orders.
- Document Vault checklist and completeness progress bar with quick upload/preview links.
- Admissions milestones and next-step advisories.

### US-11.3 — Staff Advisor Operations & University CRM Dashboard (in `StaffOTPAdminSite`)
As a **Staff Advisor** (`is_staff=True`, TOTP-verified), I want a **Staff Operations & CRM Dashboard** inside the hardened Django Admin panel summarizing:
- Pending student admissions dossiers (new sign-ups, recently uploaded documents).
- Order & refund queue (`Pending_Payment`, `Paid`, `Refunded` counts and recent orders).
- New contact inquiries awaiting follow-up.
- **Institutional University CRM Pipeline** for `PartnershipLead` records (`New → Contacted → Feasibility → MoU Signed → Closed`) with advisor notes and automatic `AuditLogEntry` recording.

### US-11.4 — Superuser Governance & System Health Dashboard (in `StaffOTPAdminSite`)
As a **Superuser** (`is_superuser=True`, TOTP-verified), I want a **Superuser Governance & System Health Dashboard** inside the hardened Django Admin panel showing:
- Staff roster with TOTP 2FA enrollment status and active Redis lockout status.
- Recent immutable `AuditLogEntry` security events.
- Operational health indicators (Celery worker heartbeat, pending order reconciliation status, Redis/Postgres connectivity).
- Quick links to privilege management (`UserDossierAdmin`).

---

## Functional Requirements
- **FR-11-01**: Frontend route guard MUST allow unauthenticated access ONLY to course browsing (`/:lang/courses`, `/:lang/products/:slug`, `/:lang/catalog`) and auth pages (`/:lang/login`, `/:lang/register`, `/:lang/forgot-password`, `/:lang/reset-password`); all other routes MUST redirect to `/:lang/login?returnTo=<encoded_path>` without flashing protected UI.
- **FR-11-02**: Backend endpoints `/api/v1/checkout`, `/api/v1/orders/*`, `/api/v1/contact`, and `/api/v1/leads` MUST enforce `IsAuthenticated` (`401 Unauthorized` for guests) and remove 24-hour guest token bypasses (`backend/orders/infrastructure/tokens.py`).
- **FR-11-03**: Implement `/:lang/dashboard` (Student Tracking Dashboard) backed by a dedicated summary endpoint (`GET /api/v1/student/dashboard/`) returning orders, vault completeness, and milestones scoped strictly to `request.user`.
- **FR-11-04**: Add `status` pipeline (`New`, `Contacted`, `Feasibility`, `MoU_Signed`, `Closed`) and `advisor_notes` to `PartnershipLead` with full `AuditLogEntry` logging and a Staff Operations summary panel on `StaffOTPAdminSite` index.
- **FR-11-05**: Add a Superuser-only Governance & System Health section on `StaffOTPAdminSite` index (hidden from non-superusers) displaying staff TOTP/lockout status, recent `AuditLogEntry` rows, and Celery/Redis/Postgres health checks.

## Non-Functional Requirements
- **NFR-11-01 (Security)**: Zero staff/superuser UI or endpoints exposed on the public React SPA; `returnTo` redirect MUST validate same-origin relative paths only (preventing open redirects).
- **NFR-11-02 (Responsive & RTL)**: Student Dashboard MUST render cleanly at `375x812` and `1280x800` in both `en` (LTR) and `ar` (RTL) with WCAG 2.1 AA compliance.
