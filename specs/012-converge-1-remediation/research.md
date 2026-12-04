# Phase 0 Research: Converge 1 Stability, Security & UX Remediation

**Feature**: `012-converge-1-remediation` | **Date**: 2026-12-04

## Research Decisions

### 1. Document Vault Verification Gate & Per-Student Quotas (`FR-001`, `FR-002`)
- **Decision**: Enforce `is_email_verified=True` and per-student quotas (max 20 files, max 50 MB total, max 5 MB per file) inside the `authentication` module's Clean Architecture application use case (`backend/authentication/application/document_use_cases.py`) and DRF view/permission layer (`DocumentListCreateView`). Serialize overlapping in-flight uploads per student by acquiring a PostgreSQL row-level lock (`select_for_update()`) on the owning `User` row inside `transaction.atomic()` behind a repository port method (`lock_student_for_upload(student_id)`) before computing `COUNT`/`SUM` and inserting `StudentDocument`.
- **Rationale**: Keeping business rules in `document_use_cases.py` satisfies Constitution Principle VII (Clean Architecture per module), while per-student row locking eliminates the TOCTOU race condition under PostgreSQL `READ COMMITTED` without database triggers or cross-student contention, enforcing `403 Forbidden` for unverified accounts and `400 Bad Request` for quota violations before any `bytea` payload is persisted (Principle I).
- **Alternatives considered**:
  - Plain Django ORM `COUNT`/`SUM` without locking — rejected because concurrent uploads from the same student can pass validation simultaneously and breach the 20-file / 50 MB quota.
  - Enforcing quotas only in DRF serializers — rejected because domain/application use cases must own business invariants independently of HTTP adapters.
  - Enforcing quotas via database triggers — rejected because Django ORM + `select_for_update()` is simpler, testable in `pytest`, and produces structured API error codes.

### 2. Localized Zod v4 Form Validation & Auth Form UX (`FR-003`, `FR-004`, `FR-005`)
- **Decision**: Replace all default Zod v4 error strings and raw regex messages in Contact, Login, Register, and Partnerships forms with `react-i18next` translation keys (both `en` and `ar`), and register a lightweight global Zod v4 fallback error map so unmapped validation codes cannot leak raw English strings. On `/contact`, inject a localized `"General Inquiry"` fallback option (`"general-inquiry"`) whenever `/api/v1/categories/` fails or returns empty; in `backend/inquiries/application/submit_inquiry.py`, normalize `null`, `""`, or `"general-inquiry"` to `"general-inquiry"` (stored in non-nullable `Inquiry.service_interest = models.SlugField(max_length=64)` with zero migrations). On `/register`, require `full_name` (trimmed `2–150` chars, persisted via a `CharField(max_length=150)` Django migration on `authentication.User`), `email`, `password` (min 12 chars per Constitution Principle III), and `confirm_password`.
- **Rationale**: Satisfies Constitution Principle II (React Hook Form + Zod with independent backend validation) and Principle VI (Bilingual EN/AR UX with resilient error states).
- **Alternatives considered**:
  - Custom global Zod error map only — rejected because field-specific regex/format hints (e.g., Egyptian phone number format, 12-character passphrase guidance) need explicit field-level i18n keys.

### 3. WCAG 2.1 AA Form & Page Accessibility (`FR-006`)
- **Decision**: Add explicit `id`/`htmlFor`, `name`, `aria-invalid`, and `aria-describedby` bindings to every form input on `/contact`, `/login`, `/register`, and `/partnerships`. Add `role="status"` and localized `aria-label` (or `sr-only` text) to `<Suspense>` loading fallbacks. Add a visible `<h1>` heading to the empty `/checkout` state.
- **Rationale**: Directly resolves `R1-05` and `R1-11` and satisfies Constitution Principle VI (keyboard access, visible labels, accessible names for icon/loading elements).
- **Alternatives considered**:
  - Relying on placeholder text or implicit label wrapping — rejected because WCAG 2.1 AA requires explicit programmatic association and `aria-describedby` for inline errors.

### 4. Routing, Visual/RTL Layout & Mobile Drawer Polish (`FR-007`–`FR-011`)
- **Decision**:
  - Add a React Router `<Navigate to={`/${lang}/courses`} replace />` route for `/:lang/catalog` and update `NotFoundPage` `"Back to Services Catalog"` link to `/:lang/courses`.
  - Adjust Home hero grid spacing/z-index/positioning at `1280×800` (desktop) and `375×812` (`/ar` mobile) so no subtitle is clipped and the floating Vocabulary card never overlaps the hero photo badge.
  - Localize `/ar` `<title>`, `"Max 10"`, footer street addresses, and navigation/language `aria-label`s; wrap German/IPA text in `<span dir="ltr">` (or `bdi`).
  - Replace raw HTTP 500 strings on `/courses` with a localized offline/error banner + retry button and hide contradictory package counts when the fetch fails.
  - Fix `/partnerships` double step numbers (`1.`–`8.`), update `/services` non-education sector imagery and route non-education CTAs to `/:lang/contact` with sector query/state context, and deduplicate the mobile drawer language toggle while swapping the menu icon to `X` when open.
- **Rationale**: Resolves `R1-06`, `R1-07`, `R1-08`, `R1-11`, `R1-12`, and `R1-13` with zero new dependencies.
- **Alternatives considered**:
  - Server-side Nginx redirect for `/:lang/catalog` — unnecessary since SPA routing already owns `/:lang/*` paths and client-side `<Navigate replace />` works identically in dev and production.

### 5. API Parity, Config Parity & Dead Code Removal (`FR-012`–`FR-014`)
- **Decision**:
  - Remove duplicate alias routes (`/profile/request-email-change/`, `/profile/confirm-email-change/`, `/profile/delete-account/`) from `backend/authentication/infrastructure/urls.py` and keep only the canonical routes defined in `Docs/analysis/openapi.yaml` (`/profile/change-email/`, `/profile/confirm-email/`, `/profile/delete/`), updating any frontend/test callers that reference the old aliases.
  - Standardize `ADMIN_URL_PATH` default to `secure-admin-portal/` across `backend/config/settings.py`, `.env.example`, `docker/nginx/`, and `Docs/Launch-Sys.md`.
  - Delete `backend/catalog/infrastructure/pagination.py` and `backend/inquiries/infrastructure/sitemap_view.py` after verifying zero active imports/references.
- **Rationale**: Eliminates API/config drift and dead code before `Specify-11` and `Specify-12` are built.
- **Alternatives considered**:
  - Keeping alias routes as deprecated in `openapi.yaml` — explicitly rejected during `/speckit-clarify` in favor of strict 1:1 canonical parity.
