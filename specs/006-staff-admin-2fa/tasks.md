# Tasks: Hardened Staff Administration & Security Subsystem with TOTP 2FA

**Input**: Design documents from `specs/006-staff-admin-2fa/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/staff-admin-security.json`, `quickstart.md`)  
**Prerequisites**: `plan.md` (complete), `spec.md` (complete), `research.md` (complete), `data-model.md` (complete), `contracts/` (complete), `quickstart.md` (complete)

## Format: `- [ ] [ID] [P?] [Story?] Description with file path`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Maps task to user story from `spec.md` (`[US1]`, `[US2]`, `[US3]`, `[US4]`, `[US5]`)
- Every task includes an explicit, actionable description, target file path, and exact citations to `data-model.md` where field constraints apply.

---

## Phase 1: Setup (Shared Infrastructure & Governance Gate)

**Purpose**: Governance ratification, project dependencies, runtime configuration, directory scaffolding, and reverse proxy allowlisting.

- [X] T001 [P] Record formal Constitution Amendment (Patch v2.1.0) in `.specify/memory/constitution.md` documenting the 60-minute staff administrative session idle timeout exception to Principle III prior to implementing middleware
- [X] T002 Pin `django-otp>=1.5.0` and `qrcode>=7.4.2` dependencies in `backend/requirements.txt` and `backend/pyproject.toml`
- [X] T003 [P] Configure `django_otp`, `django_otp.plugins.otp_totp`, aligning `ADMIN_URL_PATH` default to `"secure-admin-portal/"` and `STAFF_IP_ALLOWLIST` in `backend/config/settings.py`
- [X] T004 [P] Initialize Clean Architecture directory structure (`domain/`, `application/`, `infrastructure/`, `migrations/`) for the orders module with `backend/orders/apps.py` and `backend/orders/__init__.py`
- [X] T005 [P] Update Nginx reverse proxy configuration aligning admin route (`location /secure-admin-portal/`), CIDR IP allowlisting (`STAFF_IP_ALLOWLIST`), `X-Forwarded-*` header sanitization, and probing traps returning HTTP 404 for `/admin/`, `/administrator/`, `/wp-admin/`, and `/backend-admin/` in `docker/nginx/nginx.conf`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core ORM models, database migrations, rate-limiting services, session idle timeout middleware, and custom admin site mounting.

**⚠️ CRITICAL**: No user story work can begin until this foundational phase is complete.

- [X] T006 [P] Implement `AuditLogEntry` ORM model in `backend/authentication/infrastructure/models.py` citing `data-model.md §2.3` (`AuditLogEntry.id`, `AuditLogEntry.user_id`, `AuditLogEntry.user_email`, `AuditLogEntry.ip_address`, `AuditLogEntry.action_time`, `AuditLogEntry.content_type`, `AuditLogEntry.object_id`, `AuditLogEntry.object_repr`, `AuditLogEntry.action_flag`, `AuditLogEntry.change_message`)
- [X] T007 [P] Implement `Order`, `OrderItem`, and `OrderRefundRecord` ORM models in `backend/orders/infrastructure/models.py` citing `data-model.md §2.4-§2.6` (`Order.id`, `Order.user`, `Order.status`, `Order.total_egp`, `Order.billing_name`, `Order.billing_country`, `Order.terms_agreed`, `Order.created_at`, `Order.paid_at`, `OrderItem.id`, `OrderItem.order`, `OrderItem.product`, `OrderItem.quantity`, `OrderItem.unit_price_egp`, `OrderRefundRecord.id`, `OrderRefundRecord.order`, `OrderRefundRecord.amount_egp`, `OrderRefundRecord.reason`, `OrderRefundRecord.refunded_by`, `OrderRefundRecord.created_at`)
- [X] T008 Generate and apply database migrations for `AuditLogEntry` in `backend/authentication/migrations/0003_audit_log_entry.py` and `Order`, `OrderItem`, `OrderRefundRecord` in `backend/orders/migrations/0001_initial.py`
- [X] T009 [P] Implement Redis-backed dual-counter rate limiter in `backend/authentication/infrastructure/rate_limiters.py` managing independent 15-minute counters for account and client IP (`staff_totp_fail:account:<id>`, `staff_totp_fail:ip:<ip>`) returning remaining cooldown seconds upon 5 failed attempts
- [X] T010 [P] Implement `StaffSessionIdleTimeoutMiddleware` in `backend/authentication/infrastructure/middleware.py` tracking `last_staff_activity` and flushing sessions after 60 minutes of inactivity while preserving 14-day student sessions (ratified by T001)
- [X] T011 Implement custom `StaffOTPAdminSite` subclassing `OTPAdminSite` in `backend/authentication/infrastructure/admin_site.py` and mount at `settings.ADMIN_URL_PATH` in `backend/config/urls.py`

**Checkpoint**: Foundational layer complete — user story implementations can now begin.

---

## Phase 3: User Story 1 - IP-Allowlisted Administrative Route Protection & Boundary Defense (Priority: P1) 🎯 MVP

**Goal**: Isolate the staff administrative portal to allowlisted corporate office and VPN IP addresses at an unlinked URL path with probing path traps and zero leaked admin code in the public React SPA.

**Independent Test**: Request the admin URL from a non-allowlisted IP and verify Nginx returns HTTP 403 Forbidden. Connect from an allowlisted IP and verify the admin login view renders. Request `/admin/` and `/wp-admin/` and verify immediate HTTP 404 Not Found. Inspect the compiled React SPA bundle and verify 0 bytes of staff admin code.

### Tests for User Story 1

- [X] T012 [P] [US1] Create automated integration tests for reverse-proxy IP allowlisting, HTTP 403 rejection, and 404 probing traps in `backend/tests/test_staff_admin_boundary.py`
- [X] T013 [P] [US1] Create static frontend bundle audit test verifying 0 bytes of admin URLs, routes, or components exist in `frontend/tests/unit/admin_isolation.test.ts`

### Implementation for User Story 1

- [X] T014 [US1] Implement IP egress enforcement and proxy header sanitization in `backend/authentication/infrastructure/middleware.py` asserting client IP against `STAFF_IP_ALLOWLIST` as a defense-in-depth check behind Nginx
- [X] T015 [US1] Configure Nginx route rewrites and probing traps for `/admin`, `/administrator`, and `/wp-admin` returning HTTP 404 in `docker/nginx/nginx.conf` and `backend/config/urls.py`

**Checkpoint**: User Story 1 is fully functional and testable independently as the initial security MVP.

---

## Phase 4: User Story 2 - Mandatory TOTP Two-Factor Authentication (2FA) for Staff Accounts (Priority: P1)

**Goal**: Enforce mandatory RFC 6238 TOTP two-factor enrollment and secondary verification for all staff and superuser accounts, with stable unconfirmed secret handling, rate-limited lockout, and emergency CLI recovery.

**Independent Test**: Log in with newly provisioned staff credentials; verify redirection to TOTP setup with QR code; refresh setup and confirm secret is preserved; enter valid 6-digit code and verify `is_totp_enabled=True`; log in with password and TOTP token; test 5 wrong codes trip HTTP 429 lockout; execute `python manage.py reset_totp_device <email>` and verify device reset.

### Tests for User Story 2

- [X] T016 [P] [US2] Create unit and integration tests for TOTP device enrollment, QR code generation, secret stability, 30s drift tolerance (±1 step), account and IP lockout throttling, and CLI reset command in `backend/tests/test_staff_totp_auth.py`

### Implementation for User Story 2

- [X] T017 [P] [US2] Implement TOTP service in `backend/authentication/application/totp_service.py` managing `TOTPDevice` creation, QR code generation (`otpauth://`), 6-digit verification with ±1 step tolerance, and user flag updates citing `data-model.md §2.2` (`TOTPDevice.key`, `TOTPDevice.step`, `TOTPDevice.digits`, `TOTPDevice.tolerance`, `TOTPDevice.confirmed`, `TOTPDevice.last_t`, `User.is_totp_enabled`)
- [X] T018 [US2] Implement TOTP setup and challenge views in `backend/authentication/infrastructure/admin_views.py` intercepting unconfirmed staff upon login and rendering QR codes and manual base32 keys
- [X] T019 [US2] Implement emergency CLI recovery command in `backend/authentication/infrastructure/management/commands/reset_totp_device.py` to delete user TOTP devices and reset `is_totp_enabled=False` citing `contracts/staff-admin-security.json`
- [X] T020 [US2] Integrate dual-counter rate limiting into `StaffOTPAdminSite.login` in `backend/authentication/infrastructure/admin_site.py` returning HTTP 429 with `Retry-After` on 5 failed attempts in 15 minutes, with structured JSON logging omitting secrets and codes

**Checkpoint**: User Stories 1 AND 2 are both fully functional and testable independently.

---

## Phase 5: User Story 3 - Student Application Dossier Inspection & Binary Document Download (Priority: P2)

**Goal**: Enable admissions advisors to inspect student profiles, linked orders, and stream uploaded documents directly from PostgreSQL `bytea` without loading raw binaries into form memory.

**Independent Test**: Log in as a staff advisor; open a student dossier; verify profile details, orders, and documents are visible without creating audit rows; preview document inline (`Content-Disposition: inline`) and test download (`Content-Disposition: attachment; filename="{original_filename}"`), confirming `Cache-Control: private, no-store` and chunked streaming from PostgreSQL `bytea`.

### Tests for User Story 3

- [X] T021 [P] [US3] Create integration tests for student dossier inspection, document streaming headers (`inline` vs `attachment`), and memory-safe chunked bytea delivery in `backend/tests/test_staff_dossier.py`

### Implementation for User Story 3

- [X] T022 [P] [US3] Implement custom student dossier view in `backend/authentication/infrastructure/admin.py` presenting applicant details, verification status, linked `orders.Order` history, and `common.DocumentVaultRecord` list citing `data-model.md §2.1 & §2.4` (`User.email`, `User.phone`, `User.is_email_verified`, `Order.status`, `Order.total_egp`)
- [X] T023 [US3] Implement chunked binary streaming preview and download views in `backend/common/admin.py` streaming PostgreSQL `bytea` via `FileResponse` with `Content-Disposition: inline` for preview and `attachment` for download, and `Cache-Control: private, no-store` citing `data-model.md §1` (`DocumentVaultRecord.file_data`, `DocumentVaultRecord.mime_type`, `DocumentVaultRecord.filename`, `DocumentVaultRecord.file_size_bytes`)

**Checkpoint**: User Stories 1, 2, and 3 are functional and testable independently.

---

## Phase 6: User Story 4 - Administrative Order Lifecycle & Refund Governance (Priority: P2)

**Goal**: Provide staff controls in Django Admin to transition order lifecycle states (`Pending_Payment` → `Cancelled`, `Paid` → `Refunded`) and record full administrative refunds under Egyptian Consumer Protection Law 181/2018 with zero refund controls in the client SPA.

**Independent Test**: As staff, transition a `Pending_Payment` order to `Cancelled`; verify status updates and audit row is recorded; transition a `Paid` order to `Refunded` with refund reason; verify `OrderRefundRecord` is created for full `total_egp`, timestamp in `Africa/Cairo` is recorded, and no Paymob API call is dispatched; verify `Paid` cannot become `Cancelled` and terminal states cannot be changed; verify public React SPA contains zero refund controls.

### Tests for User Story 4

- [X] T024 [P] [US4] Create integration tests for order status transitions, full refund validation, terminal state enforcement, and client SPA refund endpoint exclusion in `backend/tests/test_staff_orders_refund.py`

### Implementation for User Story 4

- [X] T025 [P] [US4] Implement order transition and administrative refund domain service in `backend/orders/application/refund_service.py` validating that refunds equal full `order.total_egp`, creating `OrderRefundRecord`, and setting status to `Refunded` without external Paymob calls citing `data-model.md §2.4 & §2.6` (`Order.status`, `OrderRefundRecord.amount_egp`, `OrderRefundRecord.reason`, `OrderRefundRecord.refunded_by`, `OrderRefundRecord.created_at`)
- [X] T026 [US4] Implement `OrderAdmin` and `OrderRefundRecordAdmin` in `backend/orders/infrastructure/admin.py` registering status change actions (`Pending_Payment` → `Cancelled`, `Paid` → `Refunded`), refund form with mandatory reason, and transition guards blocking invalid state changes citing `contracts/staff-admin-security.json`

**Checkpoint**: User Stories 1 through 4 are fully functional and testable independently.

---

## Phase 7: User Story 5 - Immutable Administrative Audit Logging & SuperAdmin Price Management (Priority: P3)

**Goal**: Maintain an immutable administrative audit log in PostgreSQL capturing create, update, delete, and refund actions, and restrict product EGP price changes to SuperAdmins with automatic Redis catalog cache purging.

**Independent Test**: Have staff update an order or issue a refund; verify an immutable `AuditLogEntry` row is created with staff ID, IP, Cairo timestamp, and field changes; open a student dossier or download a document and verify no audit row is generated; attempt to edit or delete an audit row in Django Admin and verify access is denied; as SuperAdmin, update a product price and verify Redis cache keys (`catalog:products:*`) are purged in < 50 ms; as standard staff, verify price field is read-only.

### Tests for User Story 5

- [X] T027 [P] [US5] Create automated tests for audit log creation on mutations, audit row view exclusion, immutability enforcement, SuperAdmin price edits, and Redis catalog cache purging in `backend/tests/test_staff_audit_pricing.py`

### Implementation for User Story 5

- [X] T028 [P] [US5] Implement administrative audit signal / hook in `backend/authentication/infrastructure/audit.py` intercepting create, update, delete, and refund events across `User`, `Product`, `Order`, and `DocumentVaultRecord` to write `AuditLogEntry` rows citing `data-model.md §2.3` (`AuditLogEntry.user_id`, `AuditLogEntry.user_email`, `AuditLogEntry.ip_address`, `AuditLogEntry.action_time`, `AuditLogEntry.content_type`, `AuditLogEntry.object_id`, `AuditLogEntry.object_repr`, `AuditLogEntry.action_flag`, `AuditLogEntry.change_message`)
- [X] T029 [US5] Register `AuditLogEntryAdmin` in `backend/authentication/infrastructure/admin.py` with `has_add_permission=False`, `has_change_permission=False`, and `has_delete_permission=False` enforcing strict read-only access for all staff and superusers
- [X] T030 [US5] Customize `ProductAdmin` in `backend/catalog/infrastructure/admin.py` restricting `price_egp` editing to `is_superuser=True` and purging Redis catalog cache keys (`catalog:products:*`) in under 50 ms upon price commit per `RSK-004`

**Checkpoint**: All 5 user stories are fully implemented, audited, and independently testable.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Manual Playwright pre-release script, linting, and full quickstart validation.

- [X] T031 [P] Implement manual pre-release verification script for Playwright admin login and TOTP verification flow in `tests/e2e/test_admin_totp.playwright.ts`
- [X] T032 Run Ruff linter and code formatting across all backend and frontend changes (`ruff check backend/ && ruff format backend/`)
- [X] T033 Execute complete quickstart validation scenarios 1 through 7 per `specs/006-staff-admin-2fa/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — starts immediately. Ratifies Constitution Amendment (`T001`) and sets up infrastructure.
- **Foundational (Phase 2)**: Depends on Setup (Phase 1) — BLOCKS all user stories.
- **User Stories (Phases 3–7)**: Depend on Foundational (Phase 2) completion.
  - User stories can proceed sequentially in priority order (P1 → P2 → P3) or in parallel across independent modules.
- **Polish (Phase 8)**: Depends on completion of all user story phases.

### User Story Dependencies

```mermaid
flowchart TD
    Setup[Phase 1: Setup & Governance] --> Foundation[Phase 2: Foundational]
    Foundation --> US1[Phase 3: US1 - Route & Boundary Protection P1]
    Foundation --> US2[Phase 4: US2 - Mandatory TOTP 2FA P1]
    US1 -.-> US2
    Foundation --> US3[Phase 5: US3 - Student Dossier & Documents P2]
    Foundation --> US4[Phase 6: US4 - Order Lifecycle & Refunds P2]
    US2 --> US5[Phase 7: US5 - Audit Logging & Pricing P3]
    US3 --> US5
    US4 --> US5
    US5 --> Polish[Phase 8: Polish & Cross-Cutting]
```

- **User Story 1 (P1)**: Independent route and boundary protection.
- **User Story 2 (P1)**: Independent staff 2FA enrollment and verification.
- **User Story 3 (P2)**: Independent student application review and document streaming.
- **User Story 4 (P2)**: Independent order status transitions and administrative refund ledger.
- **User Story 5 (P3)**: Auditing across entities from US1–US4 and SuperAdmin pricing.

---

## Parallel Opportunities

```bash
# Parallel execution for Phase 1 (Setup & Governance):
Task T001: "Constitution Amendment in .specify/memory/constitution.md"
Task T003: "Configure settings in backend/config/settings.py"
Task T004: "Scaffold orders app in backend/orders/"
Task T005: "Update Nginx reverse proxy in docker/nginx/nginx.conf"

# Parallel execution for Phase 2 (Foundational):
Task T006: "Implement AuditLogEntry in backend/authentication/infrastructure/models.py"
Task T007: "Implement Order models in backend/orders/infrastructure/models.py"
Task T009: "Implement rate limiter in backend/authentication/infrastructure/rate_limiters.py"
Task T010: "Implement idle timeout middleware in backend/authentication/infrastructure/middleware.py"

# Parallel execution for User Story Tests:
Task T012: "Tests for US1 boundary in backend/tests/test_staff_admin_boundary.py"
Task T016: "Tests for US2 TOTP in backend/tests/test_staff_totp_auth.py"
Task T021: "Tests for US3 dossier in backend/tests/test_staff_dossier.py"
Task T024: "Tests for US4 refunds in backend/tests/test_staff_orders_refund.py"
Task T027: "Tests for US5 audit in backend/tests/test_staff_audit_pricing.py"
```

---

## Implementation Strategy

### MVP First (User Story 1 & User Story 2)

1. Complete Phase 1: Setup (`T001`–`T005`), including Constitution Amendment ratification (`T001`).
2. Complete Phase 2: Foundational (`T006`–`T011`).
3. Complete Phase 3: User Story 1 (`T012`–`T015`) to secure the administrative perimeter at Nginx.
4. Complete Phase 4: User Story 2 (`T016`–`T020`) to enforce mandatory TOTP 2FA.
5. **STOP and VALIDATE**: Verify allowlisted access and TOTP challenge independently as the core security MVP.

### Incremental Delivery

1. Setup + Foundational → Constitution ratified, solid security and data foundation.
2. US1 + US2 → Hardened staff access with mandatory 2FA.
3. US3 → Operational student dossier review and safe document streaming.
4. US4 → Order status transitions and Law 181/2018 refund governance.
5. US5 → Immutable audit logging and SuperAdmin price management.
6. Polish → Playwright script, Ruff formatting, quickstart verification.


---

## Phase 9: Convergence

**Purpose**: Address drift findings and architectural refinements identified during EGM review (`egm/006-staff-admin-2fa/*`).

- [X] T034 [P] Implement 300-second write-throttling for `last_staff_activity` session updates in `backend/authentication/infrastructure/middleware.py` to prevent PostgreSQL session table bloat per plan.md §4.1 (partial)
- [X] T035 [P] Bind `CatalogCacheService.invalidate_all()` to `transaction.on_commit()` in `backend/catalog/infrastructure/admin.py` to guarantee cache invalidation occurs only after database transaction commit per plan.md §4.1 and RSK-004 (partial)
- [X] T036 [P] Extract order status transition validation rules to `backend/orders/domain/state_machine.py` per T025 and Constitution VII (partial)
- [X] T037 Consolidate staff IP allowlist middleware in `backend/config/settings.py` removing redundant dual middleware execution per plan.md §4.1 and EGM ACT-02 (unrequested)
