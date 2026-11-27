# Tasks: Student Authentication, Profile Management & PostgreSQL Document Vault

**Input**: Design documents from `specs/005-auth-document-vault/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/auth-api.json`, `quickstart.md`)  
**Prerequisites**: `plan.md` (complete), `spec.md` (complete), `research.md` (complete), `data-model.md` (complete), `contracts/` (complete), `quickstart.md` (complete)

## Format: `- [ ] [ID] [P?] [Story?] Description with file path`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Maps task to user story from `spec.md` (`[US1]`, `[US2]`, `[US3]`, `[US4]`)
- Every task includes an explicit, actionable description and target file path

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization, directory structure, settings, types, and translations for the authentication and document vault subsystems.

- [X] T001 Create Clean Architecture directory layout (`domain/`, `application/`, `infrastructure/`, `migrations/`) and initialize `backend/authentication/apps.py` (`AuthenticationConfig`) and `backend/authentication/__init__.py` for the authentication bounded context in `backend/authentication/`
- [X] T002 [P] Register `authentication.apps.AuthenticationConfig` and `AUTH_USER_MODEL = "authentication.User"` with Argon2 password hasher in `backend/config/settings.py`
- [X] T003 [P] Define core TypeScript auth and document vault interfaces citing `data-model.md` (`User.id`, `User.email`, `User.phone`, `User.is_email_verified`, `StudentDocument.id`, `StudentDocument.category`, `StudentDocument.filename`, `StudentDocument.file_size_bytes`, `StudentDocument.mime_type`, `StudentDocument.uploaded_at`) and Zod validation schemas per `contracts/auth-api.json` in `frontend/src/types/auth.ts`
- [X] T004 [P] Update English and Arabic translation dictionaries with auth modals, verification banners, profile dashboard, and document vault strings in `frontend/src/locales/en/translation.json` and `frontend/src/locales/ar/translation.json`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core domain entities, ORM models with check constraints, Redis rate limiter, magic-byte validator, and Celery email tasks.

**⚠️ CRITICAL**: No user story work can begin until this foundational phase is complete.

- [X] T005 [P] Implement pure domain entities (`UserEntity`, `TokenEntity`, `DocumentEntity`), domain exceptions, and repository interfaces citing `data-model.md §2.1-§2.3` in `backend/authentication/domain/entities.py`, `backend/authentication/domain/exceptions.py`, and `backend/authentication/domain/ports.py`
- [X] T006 [P] Implement `CustomUser` and `AuthToken` ORM models in `backend/authentication/infrastructure/models.py`, and consolidate `common.models.DocumentVaultRecord` with `user` foreign key and check constraints citing `data-model.md` (`chk_doc_vault_size` on `DocumentVaultRecord.file_size_bytes <= 5242880`, `chk_doc_vault_mime` on `DocumentVaultRecord.mime_type IN ('image/jpeg', 'image/png', 'application/pdf')`, `User.email`, `User.password`, `User.is_email_verified`, `User.is_totp_enabled`, `AuthToken.token_hash`, `AuthToken.token_type`, `AuthToken.expires_at`) in `backend/common/models.py`
- [X] T007 Generate and apply database migrations for `CustomUser` and `AuthToken` in `backend/authentication/migrations/0001_initial.py`, and `DocumentVaultRecord` user foreign key in `backend/common/migrations/0003_document_vault_user_fk.py`
- [X] T008 [P] Implement Django ORM repository adapters implementing domain ports for user persistence and token lookups in `backend/authentication/infrastructure/repositories.py`
- [X] T009 [P] Implement Redis-backed `LoginRateLimiter` enforcing 15-minute lockout upon 5 failed attempts per account/IP returning `Retry-After` seconds in `backend/authentication/infrastructure/rate_limiters.py`
- [X] T010 [P] Implement binary magic-byte validation adapter in `backend/authentication/infrastructure/validators.py` integrating `common.validators.validate_document_bytes` to inspect raw file headers (JPEG, PNG, PDF) and reject SVG, HTML, scripts, and executables with HTTP 400
- [X] T011 [P] Implement Celery email tasks (`send_verification_email_task`, `send_password_reset_email_task`, `send_email_change_confirmation_task`) for asynchronous transactional SMTP over TLS in `backend/authentication/infrastructure/tasks.py`
- [X] T012 Mount API route dispatchers for `/api/v1/auth/`, `/api/v1/profile/`, and `/api/v1/documents/` in `backend/config/urls.py` and `backend/authentication/infrastructure/urls.py`
- [X] T013 [P] Implement typed frontend API client with automatic `csrftoken` cookie reading and `X-CSRFToken` header injection on state-changing requests per `contracts/auth-api.json` in `frontend/src/services/authApi.ts`, `frontend/src/services/documentApi.ts`, and `frontend/src/api/client.ts`

**Checkpoint**: Foundation ready — user story implementation can now begin in parallel.

---

## Phase 3: User Story 1 - Secure Student Registration & Argon2 Session Authentication (Priority: P1) 🎯 MVP

**Goal**: Enable prospective students to register securely, log in via database-backed sessions with `HttpOnly`/`Secure`/`SameSite=Lax` cookies, handle rate limiting, and receive a 24-hour verification link with soft-gated checkout and vault access.

**Independent Test**: Register with valid email and 12+ character password; verify password in PostgreSQL is hashed with Argon2id; log in and verify `sessionid` cookie is set with no tokens in `localStorage`; test 5 consecutive failed logins trigger HTTP 429 on 6th attempt; verify unverified account displays reminder banner and gates document upload and order checkout.

### Tests for User Story 1

- [X] T014 [P] [US1] Create backend unit and integration tests for student registration, Argon2 hashing, session login, rate limiting, and logout in `backend/tests/test_auth_session.py`
- [X] T015 [P] [US1] Create frontend component and hook tests for `AuthContext`, `LoginModal`, `RegisterModal`, and `VerificationBanner` in `frontend/tests/components/AuthModals.test.tsx`

### Implementation for User Story 1

- [X] T016 [US1] Implement registration and login application use cases (`RegisterStudent`, `LoginStudent`, `LogoutStudent`, `VerifySignupEmail`, `ResendVerificationEmail`) in `backend/authentication/application/use_cases.py`
- [X] T017 [P] [US1] Implement DRF serializers and views for `/auth/csrf/`, `/auth/register/`, `/auth/login/`, `/auth/logout/`, `/auth/me/`, `/auth/verify-email/`, and `/auth/resend-verification/` in `backend/authentication/infrastructure/serializers.py` and `backend/authentication/infrastructure/views.py`
- [X] T018 [US1] Implement reactive `AuthContext.tsx` with TanStack Query managing session state and CSRF synchronization with zero tokens in `localStorage` in `frontend/src/context/AuthContext.tsx`
- [X] T019 [P] [US1] Implement `LoginModal.tsx` and `RegisterModal.tsx` dialogs with React Hook Form, Zod validation, and mobile-first RTL layout in `frontend/src/components/auth/LoginModal.tsx` and `frontend/src/components/auth/RegisterModal.tsx`
- [X] T020 [US1] Implement `VerificationBanner.tsx` and integrate auth modals and header account controls into the main application layout in `frontend/src/components/auth/VerificationBanner.tsx` and `frontend/src/components/layout/Header.tsx`

**Checkpoint**: User Story 1 is fully functional and testable independently as the standalone MVP.

---

## Phase 4: User Story 2 - Expiring Single-Use Password Recovery via Transactional Celery SMTP (Priority: P1)

**Goal**: Provide self-service password recovery via asynchronous Celery SMTP email with single-use 30-minute expiring tokens, purging all active database sessions upon completion.

**Independent Test**: Submit registered email on `/auth/forgot-password/`; verify Celery task delivers signed token link within 50 ms; submit new 12+ character password; verify old sessions are purged and subsequent logins require the new password; verify expired or reused tokens return HTTP 400.

### Tests for User Story 2

- [X] T021 [P] [US2] Create backend tests for password reset token generation, 30-minute expiry, Celery SMTP dispatch, and session purge in `backend/tests/test_password_reset.py`
- [X] T022 [P] [US2] Create frontend component tests for `ForgotPasswordModal` and `ResetPasswordPage` in `frontend/tests/components/PasswordReset.test.tsx`

### Implementation for User Story 2

- [X] T023 [US2] Implement password reset use cases (`RequestPasswordReset`, `ResetPassword`) with token validation and database session invalidation in `backend/authentication/application/password_reset_use_cases.py`
- [X] T024 [P] [US2] Implement DRF serializers and views for `/auth/forgot-password/` and `/auth/reset-password/` with enumeration-safe responses in `backend/authentication/infrastructure/views.py`
- [X] T025 [US2] Implement `ForgotPasswordModal.tsx` and standalone `ResetPasswordPage.tsx` with Zod validation and bilingual RTL layout in `frontend/src/components/auth/ForgotPasswordModal.tsx` and `frontend/src/pages/ResetPasswordPage.tsx`

**Checkpoint**: User Stories 1 AND 2 are both fully functional and testable independently.

---

## Phase 5: User Story 3 - PostgreSQL Binary Document Vault (`bytea`) with Magic-Byte Validation (Priority: P2)

**Goal**: Provide authenticated and verified students with a secure binary document vault stored directly in PostgreSQL `bytea` columns (JPEG, PNG, PDF only; 5 MB cap; max 10 documents per student) with dual inline preview and download capabilities.

**Independent Test**: Upload a valid 2 MB PDF transcript; verify binary data is saved in PostgreSQL `bytea`; verify 6 MB file is rejected (413); verify executable disguised as PDF is rejected (400); verify 11th upload is rejected (400 quota); preview file inline (`Content-Disposition: inline`) and test download (`attachment`) confirming `Cache-Control: private, no-store`; verify Student A cannot access Student B's document (403); delete document and confirm hard deletion.

### Tests for User Story 3

- [X] T026 [P] [US3] Create backend unit and integration tests for document upload, 5 MB cap, magic-byte inspection, 10-quota ceiling, dual preview/download delivery, and ownership isolation in `backend/tests/test_document_vault.py`
- [X] T027 [P] [US3] Create frontend component tests for document dropzone, document list, preview modal, and delete action in `frontend/tests/components/DocumentVault.test.tsx`

### Implementation for User Story 3

- [X] T028 [US3] Implement document vault application use cases (`UploadDocument`, `ListDocuments`, `GetDocument`, `DeleteDocument`) enforcing 10-document quota, `DocumentVaultRecord.document_type` validation, `.defer('file_data')` on metadata listings, and immediate hard deletion citing `data-model.md §2.3` in `backend/authentication/application/document_use_cases.py`
- [X] T029 [P] [US3] Implement DRF serializers, `IsDocumentOwner` permissions, and views for `GET /api/v1/documents/`, `POST /api/v1/documents/`, `GET /api/v1/documents/{id}/`, and `DELETE /api/v1/documents/{id}/` delivering `Cache-Control: private, no-store` in `backend/authentication/infrastructure/views.py`
- [X] T030 [US3] Implement `DocumentVaultView.tsx` with drag-and-drop file upload, category selector, inline preview modal, download button, and delete confirmation in `frontend/src/components/profile/DocumentVaultView.tsx`

**Checkpoint**: User Stories 1, 2, AND 3 are fully functional and testable independently.

---

## Phase 6: User Story 4 - Student Profile Management & Self-Service Data Deletion with Legal Retention (Priority: P2)

**Goal**: Allow students to manage optional phone numbers, change passwords, update email via 24-hour verification link, and self-delete their accounts while preserving historical paid orders with `user_id = NULL` for Egyptian commercial compliance.

**Independent Test**: Update phone on `/profile`; change password from profile verifying current session remains active and others are purged; request email change and verify confirmation link is sent while old email remains active; execute account self-deletion with password confirmation; verify credentials and vault documents are erased and paid orders retain `user_id = NULL`.

### Tests for User Story 4

- [X] T031 [P] [US4] Create backend tests for profile phone update, logged-in password change (retaining current session), email change verification, and account self-deletion preserving paid orders with `user_id = NULL` in `backend/tests/test_profile_lifecycle.py`
- [X] T032 [P] [US4] Create frontend tests for student profile page, password change, email update, and deletion modal in `frontend/tests/components/ProfilePage.test.tsx`

### Implementation for User Story 4

- [X] T033 [US4] Implement profile use cases (`UpdateProfile`, `ChangePassword`, `RequestEmailChange`, `ConfirmEmailChange`, `DeleteAccount`) citing `data-model.md §2.1-§2.2` in `backend/authentication/application/profile_use_cases.py`
- [X] T034 [P] [US4] Implement DRF views and endpoints for `/profile/`, `/profile/change-password/`, `/profile/change-email/`, `/profile/confirm-email/`, and `/profile/delete/` in `backend/authentication/infrastructure/views.py`
- [X] T035 [US4] Implement `ProfilePage.tsx` combining account settings, order history link, document vault tab, and account deletion confirmation in `frontend/src/pages/ProfilePage.tsx`

**Checkpoint**: All user stories (1, 2, 3, and 4) are now fully functional and testable independently.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Nginx proxy configuration, structured log sanitization, and automated test execution.

- [X] T036 [P] Configure Nginx reverse proxy `client_max_body_size 5M` in `docker/nginx/nginx.conf`
- [X] T037 [P] Audit structured JSON logging to ensure passwords, session tokens, reset links, and document bytes are never logged per Constitution Principle V in `backend/authentication/infrastructure/logging.py`
- [X] T038 Execute end-to-end test scenarios per `quickstart.md` (`pytest tests/test_auth_session.py tests/test_password_reset.py tests/test_document_vault.py tests/test_profile_lifecycle.py tests/test_rate_limit.py`, `ruff check`, `npm run test:unit`)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Can start immediately.
- **Foundational (Phase 2)**: Depends on Setup (Phase 1); blocks all User Stories.
- **User Stories (Phases 3-6)**: Depend on Foundational (Phase 2).
  - Can proceed sequentially in priority order (US1 → US2 → US3 → US4) or in parallel by distinct developers.
- **Polish (Phase 7)**: Depends on completion of all user story phases.

### User Story Dependencies

- **User Story 1 (P1 - MVP)**: Can start after Foundational (Phase 2). Has no dependencies on other stories.
- **User Story 2 (P1)**: Can start after Foundational (Phase 2). Operates independently on authentication tokens.
- **User Story 3 (P2)**: Can start after Foundational (Phase 2). Relies on session authentication from US1 to test document upload and download permissions.
- **User Story 4 (P2)**: Can start after Foundational (Phase 2). Relies on session authentication from US1 and document vault from US3 to test full profile deletion.

---

## Parallel Execution Examples

### Parallel Example: Foundational Phase (Phase 2)
```bash
# Launch independent models and utilities together:
Task: T005 "Domain entities and exceptions in backend/authentication/domain/entities.py"
Task: T006 "ORM models and check constraints in backend/authentication/infrastructure/models.py"
Task: T009 "Redis rate limiter in backend/authentication/infrastructure/rate_limiters.py"
Task: T010 "Magic-byte validator in backend/authentication/infrastructure/validators.py"
Task: T011 "Celery tasks in backend/authentication/infrastructure/tasks.py"
Task: T013 "Frontend API client in frontend/src/services/authApi.ts"
```

### Parallel Example: User Story 1 (Phase 3)
```bash
# Launch tests first:
Task: T014 "Backend session auth tests in backend/tests/test_auth_session.py"
Task: T015 "Frontend auth modal tests in frontend/tests/components/AuthModals.test.tsx"

# Launch frontend UI components in parallel:
Task: T019 "Login and register modals in frontend/src/components/auth/LoginModal.tsx"
Task: T020 "Verification banner in frontend/src/components/auth/VerificationBanner.tsx"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)
1. Complete Phase 1 (Setup) and Phase 2 (Foundational).
2. Complete Phase 3 (User Story 1 - Secure Student Registration & Argon2 Session Authentication).
3. **STOP and VALIDATE**: Run `pytest backend/tests/test_auth_session.py` and verify login, rate limiting, and session cookies end-to-end.

### Incremental Delivery
1. Add User Story 2 (Expiring Password Recovery) → Validate Celery SMTP delivery and all-session purge.
2. Add User Story 3 (PostgreSQL Document Vault) → Validate 5 MB cap, magic-byte inspection, 10-quota ceiling, and dual preview/download delivery.
3. Add User Story 4 (Profile Management & Account Deletion) → Validate phone update, email change verification, and self-deletion preserving historical paid orders.
4. Execute Polish (Phase 7) → Validate Nginx caps and full regression test suite.

---

## Phase 8: Convergence

**Purpose**: Remediate design-to-code drift identified between specification artifacts (`contracts/auth-api.json`, `plan.md §4`, `tasks.md`) and codebase implementation.

- [X] T039 Bind canonical contract endpoints for `/profile/change-email/`, `/profile/confirm-email/`, and `/profile/delete/` alongside existing routes in `backend/authentication/infrastructure/urls.py` per contracts/auth-api.json and T034 (contradicts)
- [X] T040 Partition consolidated use cases into modular application files (`password_reset_use_cases.py`, `document_use_cases.py`, `profile_use_cases.py`) with backward-compatible re-exports in `backend/authentication/application/use_cases.py` per plan §4 and T023, T028, T033 (partial)
- [X] T041 Extract pure domain token expiration and validation business rules into `backend/authentication/domain/token_rules.py` decoupled from ORM models per Constitution VII and plan §4 (partial)
- [X] T042 Add `"test:unit": "vitest run"` script alias in `frontend/package.json` to align test command invocations per T038 and quickstart §3 (partial)

---

## Phase 9: Convergence

**Purpose**: Remediate remaining technical findings and divergences identified in `egm/005-auth-document-vault/*` (`contracts/auth-api.json`, `quickstart.md`, `ACT-16`).

- [X] T043 Align `frontend/src/services/authApi.ts` to dispatch requests directly to canonical endpoints `/profile/change-email/`, `/profile/confirm-email/`, and `/profile/delete/` per contracts/auth-api.json (partial)
- [X] T044 Support `?disposition=inline` query parameter in `DocumentDetailView` in `backend/authentication/infrastructure/views.py` per FR-015.6 and quickstart §2 (partial)
- [X] T045 Implement `cleanup_expired_sessions_task` in `backend/authentication/infrastructure/tasks.py` invoking `clearsessions` to automate database session pruning per egm ACT-16 and Constitution I/III (partial)
- [X] T046 Add application Data Transfer Objects in `backend/authentication/application/dto.py` per plan §4 and egm drift report (partial)


