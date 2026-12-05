# Stage 6: Comprehension Test Report

**Target**: `specs/013-guest-boundary-role-dashboards/plan.md` (Lines 1–115)  
**Reviewer**: `egm-comprehension` (document read in isolation, without GoldfishContext)

---

## What this proposes

This plan proposes enforcing a strict "Guest Browse-Only" boundary across both the React SPA and Django REST Framework backend, restricting unauthenticated guests to catalog browsing, public legal pages, and authentication screens while removing guest checkout and guest order tokens (and preserving cart contents across login). It also proposes delivering three role-based dashboards: a bilingual (EN/AR, LTR/RTL) Student Tracking Dashboard (`/:lang/dashboard`) in the React SPA backed by `GET /api/v1/student/dashboard/`; a Staff Advisor Operations & University CRM Dashboard inside the TOTP-protected `StaffOTPAdminSite` with a `PartnershipLead` pipeline and immutable `AuditLogEntry` logging; and a Superuser Governance & System Health Dashboard (also in `StaffOTPAdminSite`, hidden from non-superusers) displaying staff TOTP/lockout status, recent audit events, and fault-tolerant Postgres/Redis/Celery/reconciliation health probes. Because removing guest checkout contradicts the project's current Constitution (v2.2.0), the plan schedules a formal Constitution amendment (v2.2.0 → v2.3.0) as the first task prior to code changes.

## How the existing system works, per this document

The existing system is a two-server web application comprising a standalone React/TypeScript SPA frontend (served via Nginx) and a Django/DRF modular monolith backend (running in a 7-service Docker Compose stack with PostgreSQL 16+ via PgBouncer, Redis, and Celery). The backend is organized into Clean Architecture modules—including `authentication`, `orders`, and `inquiries`—that prohibit cross-module ORM imports and persist data through Django ORM. Currently, the system supports guest checkout via 24-hour tab-scoped guest order tokens (`orders/infrastructure/tokens.py`), uses an abstracted `PaymentGateway` for handling `Pending_Payment` orders, and isolates staff administration inside a TOTP-protected `StaffOTPAdminSite` alongside existing `PartnershipLead` and `AuditLogEntry` models.

---

## Comprehension Findings

### 1. [Blocker] Core Functional Components Omitted or Unexplained
- **Affected Scope**: Summary (Line 9), Source Code tree (`StudentDashboardPage.tsx`, Line 99; `authentication/application/`, Line 71; `health.py`, Line 74), Summary (Line 12)
- **Discrepancy Description & Rationale**: Several core functional components are either named without any explanation or omitted from the architectural plan entirely:
  - **Cart preservation across login (Line 9)**: Stated as a primary goal in the Summary ("preserving cart contents across login"), yet never mentioned again in the Technical Context, Constitution Check, or Source Code file tree. A fresh reader cannot tell how the cart is stored or what changes are needed to preserve it.
  - **Document Vault checklist & Admissions Milestones (Lines 71, 99)**: Mentioned only as terse comments in the file tree (`milestone derivation`, `Orders, Document Vault checklist, Admissions Milestones`). Neither concept is introduced or defined anywhere in the Summary or body.
  - **Reconciliation health probes (Lines 12, 74)**: Listed alongside Postgres, Redis, and Celery probes, but "reconciliation" is never defined. It is unclear what is being reconciled (e.g., payment gateway state vs. local orders) or what constitutes a healthy vs. unhealthy probe result.

### 2. [Major] Undefined Project-Specific Components and Domain Models
- **Affected Scope**: `StaffOTPAdminSite` (Lines 11, 12, 42, 60, 73, 109), `PartnershipLead` (Lines 11, 40, 85–88), `AuditLogEntry` (Lines 11, 44, 86), `PaymentGateway` / `Pending_Payment` (Line 43), `returnTo` (Lines 30, 103)
- **Discrepancy Description & Rationale**: These project-specific classes, models, and parameters are referenced as assumed institutional knowledge without inline definitions or links to existing docs/code:
  - `StaffOTPAdminSite` is central to two of the three dashboards, yet its mount path, isolation mechanism, and existing implementation are never explained.
  - `PartnershipLead` is described as gaining `status` and `advisor_notes` for a "flexible `PartnershipLead` pipeline" (Line 11), without defining what a `PartnershipLead` represents in the business domain or what "flexible" means (fixed enum vs. configurable stages).
  - `AuditLogEntry` is described as "automatic immutable" logging, without explaining where the model lives or how immutability is enforced.
  - `returnTo` (Line 30) is referenced in Constraints without explaining its role in the guest-to-login redirect flow.

### 3. [Major] Unlinked Constitution & Requirement IDs
- **Affected Scope**: Constitution Check (Lines 34–46) and Complexity Tracking (Lines 111–115)
- **Discrepancy Description & Rationale**: The plan references "Constitution v2.2.0 → v2.3.0", "Constitution Principle III", and requirement IDs `FR-004, FR-005, and SC-001` without linking to the Constitution file, explaining the amendment process, or summarizing what `FR-004`, `FR-005`, and `SC-001` require. A naive reader cannot evaluate the Complexity Tracking rationale without leaving `plan.md` to hunt down external documents.

### 4. [Major] Plain-Text Sibling Artifact Index Without Key Decisions
- **Affected Scope**: Documentation tree (Lines 50–64)
- **Discrepancy Description & Rationale**: Sibling design artifacts (`research.md`, `data-model.md`, `quickstart.md`, `contracts/student-dashboard.openapi.yaml`, `contracts/admin-dashboards.md`) are listed only as plain text in a code block rather than clickable links, and `plan.md` does not summarize their key decisions. As a result, `plan.md` reads more like a directory index than a self-contained implementation plan.

### 5. [Nit] Minor Unexpanded Shorthand & Assumed Context
- **Affected Scope**: Technical Context (Line 24), Constitution Check (Line 40), Source Code tree (Line 101)
- **Discrepancy Description & Rationale**:
  - `total_egp` (Line 40) uses the `egp` currency acronym without expanding it (e.g., Egyptian Pounds).
  - "Backend 7-service Docker Compose stack" (Line 24) assumes the reader knows what the 7 services are.
  - `GuestBoundaryGuard` (Line 101) is introduced in a file-tree comment without briefly stating its redirect/401 behavior.
