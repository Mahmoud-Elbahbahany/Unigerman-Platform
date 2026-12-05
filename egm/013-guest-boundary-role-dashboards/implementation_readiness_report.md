# Stage 9: Implementation Readiness Report

**Target**: `specs/013-guest-boundary-role-dashboards/plan.md` (Lines 1–115)  
**Reviewers**: `egm-implementation-readiness`, `egm-codebase-details`, `egm-style`

---

## Part 1: Implementation Readiness (`egm-implementation-readiness`)

**Verdict**: **NOT READY FOR IMPLEMENTATION** — 3 Blockers, 5 Majors, 1 Nit.

1. **[Blocker] Missing `Dossier Review Mark` Model, Migration, Staff Action & Audit Log**
   - **Affected Scope**: `plan.md` (lines 69–91), `research.md` (line 24), `data-model.md` (lines 6–20, 37–42), `tasks.md` (T013, T021–T024) vs. `spec.md` (FR-007, FR-010, Key Entities)
   - **Finding & Guidance**: `spec.md` requires a **Dossier Review Mark** — a staff-set, audit-logged flag on a student that completes the `Advisor Review` milestone independently of vault completeness. However, `research.md` (line 24) still derives `advisor_review` automatically from `paid_order && vault_complete` with "zero manual staff overhead", and `data-model.md`, `plan.md`, and `tasks.md` define no persistent field/model, Django migration, staff admin action, or `AuditLogEntry` action name for marking a student's dossier reviewed. Specify the exact model/field (e.g., `dossier_reviewed_at` / `dossier_reviewed_by`), migration, `StaffOTPAdminSite` action, and audit log action before implementation.

2. **[Blocker] Inline Editing of Partnership Stage & Advisor Notes on Staff Dashboard Unspecified**
   - **Affected Scope**: `plan.md` (lines 73, 86, 90), `contracts/admin-dashboards.md` (line 23), `tasks.md` (T021–T023) vs. `spec.md` (US3, FR-009)
   - **Finding & Guidance**: `spec.md` explicitly requires that **partnership stage and advisor notes are editable directly on the Staff Operations & University CRM dashboard** (while dossiers, orders/refunds, and inquiries are read-only summaries with links). `contracts/admin-dashboards.md` (line 23) only specifies counts + a quick link to the filtered changelist, and `tasks.md` only hooks `PartnershipLeadAdmin.save_model()`. Specify the exact POST endpoint/view handler, form fields, CSRF/permission checks, and `AuditLogEntry` emission for inline editing on `StaffOTPAdminSite.index()`.

3. **[Blocker] Guest Cart → Account Cart Merge Contract & Quantity Cap Source Unspecified**
   - **Affected Scope**: `plan.md` (lines 9, 93–107), `research.md` (Section 1–2), `data-model.md`, `tasks.md` (T009) vs. `spec.md` (US1, FR-002, SC-007)
   - **Finding & Guidance**: `spec.md` mandates merging a Guest cart with an existing account cart at sign-in (`max(guest_qty, account_qty)` per shared course, subject to existing per-course quantity caps). `plan.md` and `tasks.md` (T009) only state "preserve guest cart items across sign-in in `LoginPage.tsx`" without specifying where the account cart is stored (backend API vs. client store), the merge API/store contract, or the exact quantity cap constant/source.

4. **[Major] Post-Login Role-Based Default Redirect vs. Unlinked Staff Admin Path**
   - **Affected Scope**: `plan.md` (line 103), `research.md` (line 14), `tasks.md` (T002, T009) vs. `spec.md` (FR-003, SC-002)
   - **Finding & Guidance**: `spec.md` requires that when `returnTo` is missing or unsafe, Students land on `/:lang/dashboard` while Staff Advisors and Superusers land on the staff portal home. `research.md` (line 14) defines `sanitizeReturnTo` as unconditionally falling back to `/${lang}/dashboard`. Because Principle III requires the staff admin path to be an unlinked, non-default path on the backend server, the plan must specify how `LoginPage.tsx` identifies staff/superuser roles and obtains the staff portal URL (without hardcoding or exposing an unlinked admin path in the public SPA bundle).

5. **[Major] Partial-Failure Response Shape Missing from OpenAPI Contract**
   - **Affected Scope**: `contracts/student-dashboard.openapi.yaml` (lines 70–72), `plan.md` (line 45) vs. `spec.md` (FR-008, Edge Cases)
   - **Finding & Guidance**: `spec.md` requires partial-failure resilience on the Student Dashboard, but `contracts/student-dashboard.openapi.yaml` defines `orders`, `document_vault`, and `milestones` as `required` non-nullable objects with no per-section error/status fields. Define a partial-failure response shape so backend and frontend implementers share an unambiguous contract.

6. **[Major] `document_vault` Schema Mismatch (`label_key` & `document_type` Enum)**
   - **Affected Scope**: `data-model.md` (lines 32–36) vs. `contracts/student-dashboard.openapi.yaml` (lines 97–124) vs. `spec.md` (FR-007)
   - **Finding & Guidance**: `data-model.md` (line 36) includes `label_key` in `document_vault.items`, but `student-dashboard.openapi.yaml` (lines 112–124) omits `label_key`; `document_type` is an unconstrained `string` without specifying the 4 required categories vs. optional `other`.

7. **[Major] Undefined "Unanswered" Filter & 20-Item Cap for Contact Inquiries**
   - **Affected Scope**: `data-model.md` (line 47), `tasks.md` (T022) vs. `spec.md` (FR-009)
   - **Finding & Guidance**: `spec.md` specifies "unanswered contact inquiries (newest 20)". `data-model.md` (line 47) only lists `contact_inquiries: { new_count, recent_inquiries }` without defining which model field determines "unanswered" or the 20-item cap.

8. **[Major] Stale Constitution Amendment Status**
   - **Affected Scope**: `plan.md` (lines 42, 115) vs. `.specify/memory/constitution.md` (line 77) and `tasks.md` (T001)
   - **Finding & Guidance**: `plan.md` still marks Principle III as `AMENDMENT REQUIRED (Planned)` (v2.2.0 → v2.3.0), whereas `.specify/memory/constitution.md` is already amended to v2.3.0 and `T001` is marked `[x]`.

9. **[Nit] `MoU Signed` vs. `MoU_Signed` Naming Consistency**
   - **Affected Scope**: `spec.md` (lines 76, 120) vs. `data-model.md` (line 12) and `contracts/admin-dashboards.md` (line 23)
   - **Finding & Guidance**: Explicitly document `MoU_Signed` as the DB value and `"MoU Signed"` as the display label.

---

## Part 2: Codebase Details Audit (`egm-codebase-details`)

1. **[Blocker] Non-Existent Reference (`PartnershipLead` vs. `InstitutionalLead`)**
   - **Affected Scope**: `plan.md` lines 11, 40, 85, 86, 88; `backend/inquiries/infrastructure/models.py` lines 44–69
   - **Discrepancy Description & Rationale**: `plan.md` repeatedly references `PartnershipLead` as the existing model in `backend/inquiries/infrastructure/models.py` and cites `PartnershipLeadAdmin`. In the actual codebase, no `PartnershipLead` model exists; the model is named **`InstitutionalLead`** (`db_table = "institutional_leads"`, `backend/inquiries/infrastructure/models.py:44`).

2. **[Blocker] Non-Existent File (`backend/inquiries/infrastructure/views.py` vs. `api.py`)**
   - **Affected Scope**: `plan.md` line 87; `backend/inquiries/urls.py` line 3; `backend/inquiries/infrastructure/api.py` lines 17–82
   - **Discrepancy Description & Rationale**: `plan.md` line 87 instructs modifying `backend/inquiries/infrastructure/views.py` to enforce `IsAuthenticated` on `/contact` and `/leads`. That file does not exist. `ContactView` and `LeadsView` live in **`backend/inquiries/infrastructure/api.py`**.

3. **[Blocker] Wrong File for `StaffOTPAdminSite` (`admin.py` vs. `admin_site.py`)**
   - **Affected Scope**: `plan.md` lines 73, 109; `backend/authentication/infrastructure/admin_site.py` line 32; `backend/authentication/infrastructure/admin.py` line 14
   - **Discrepancy Description & Rationale**: `plan.md` lines 73 and 109 state that `StaffOTPAdminSite` index lives in `backend/authentication/infrastructure/admin.py`. In the actual codebase, `StaffOTPAdminSite` is defined in **`backend/authentication/infrastructure/admin_site.py:32`**. `admin.py` only holds `ModelAdmin` registrations.

4. **[Major] Missing `Create` / `Modify` / `Delete` Markers in Source Tree**
   - **Affected Scope**: `plan.md` lines 68–107
   - **Discrepancy Description & Rationale**: The `Project Structure` source tree mixes existing files to modify, new files to create, and files to delete (`tokens.py`) without marking each path as `Create`, `Modify`, or `Delete`.

5. **[Major] Shim Files Cited Instead of Implementation Files (`tasks.py`, `urls.py`)**
   - **Affected Scope**: `plan.md` lines 76–77; `backend/authentication/tasks.py`; `backend/authentication/infrastructure/tasks.py`; `backend/authentication/urls.py`; `backend/authentication/infrastructure/urls.py`
   - **Discrepancy Description & Rationale**: Both `backend/authentication/tasks.py` and `backend/authentication/urls.py` are thin shims. Celery tasks are implemented in **`backend/authentication/infrastructure/tasks.py`**, and URL patterns are defined in **`backend/authentication/infrastructure/urls.py`**.

6. **[Nit] Webhook Exemption Not Explicitly Noted**
   - **Affected Scope**: `plan.md` line 81; `backend/orders/infrastructure/urls.py` lines 18–23
   - **Discrepancy Description & Rationale**: `orders/infrastructure/views.py` also defines `PaymobWebhookView` (`/api/v1/webhooks/paymob/`), which must remain unauthenticated (HMAC-verified). Explicitly noting this prevents accidental regressions.

---

## Part 3: Style Review (`egm-style`)

See `critic_report.md` Part 3 (5 Nits: vague qualifier "flexible" on line 11; "cleanly" and "under normal load" on line 28; "intentionally" on line 42; "strictly inside" / "cleanly separated" on line 109; "explicitly mandates" / "directly violate" on line 115).
