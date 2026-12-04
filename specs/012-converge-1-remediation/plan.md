# Implementation Plan: Converge 1 Stability, Security & UX Remediation

**Branch**: `012-converge-1-remediation` | **Date**: 2026-12-04 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from [spec.md](spec.md)

## Problem Statement & Goals / Non-Goals

Before introducing new role-based dashboards (`Specify-11`) and Paymob refunds/TOTP recovery (`Specify-12`), the platform requires a stabilization pass (**Converge 1**) to close 14 verified defects (`R1-01`–`R1-14`, mapped 1:1 to `FR-001`–`FR-014` in [spec.md](spec.md)):

- **Goals**:
  1. **Backend Security & Hygiene**: Gate `POST /api/v1/documents/` (Document Vault — student uploaded document storage) behind `is_email_verified=True` (`403 Forbidden`) with serialized per-student quotas (`select_for_update()` inside `transaction.atomic()`: max 20 files, 50 MB total, 5 MB/file); require & persist `full_name` (trimmed `2–150` chars, additive migration on `authentication.User`); normalize `"general-inquiry"` fallback in `backend/inquiries/application/submit_inquiry.py`; remove duplicate profile alias routes (`/profile/request-email-change/`, `/profile/confirm-email-change/`, `/profile/delete-account/`) to match [Docs/analysis/openapi.yaml](../../Docs/analysis/openapi.yaml) 1:1; standardize `ADMIN_URL_PATH` to `secure-admin-portal/`; delete dead modules (`pagination.py`, `sitemap_view.py`).
  2. **Frontend UX, Accessibility & Localization Fixes**: Localize all Zod v4 form errors (EN/AR) with a lightweight global fallback error map; add `"General Inquiry"` fallback and display-only `?sector=<slug>` context on `/contact`; add field-level empty-submit validation, `full_name` (`2–150` chars), `confirm_password`, and 12-char password guidance on `/register`; add WCAG 2.1 AA form/spinner/heading attributes; redirect `/:lang/catalog` → `/:lang/courses` (dropping `location.search`) and point `/not-found` `"Back to Services Catalog"` to `/:lang/courses`; fix desktop/mobile hero overlaps, `/ar` English leakage, `dir="ltr"` German/International Phonetic Alphabet (IPA) isolation, `/courses` offline error copy, `/partnerships` double numbering, `/services` imagery/CTAs, and mobile drawer icon/duplicate toggle.
- **Non-Goals**: No new dashboards (`Specify-11`), no Paymob refunds or staff TOTP recovery (`Specify-12`), and no new database tables or external services.

## Technical Context

- **Language/Version**: Python 3.15.2 (Backend), TypeScript strict mode / Node.js 26.13.1 LTS (Frontend)
- **Primary Dependencies**: Django 6.1.3, Django REST Framework, React 19.3.1, Vite, React Router, TanStack Query, React Hook Form, Zod v4, `react-i18next`, Tailwind CSS
- **Storage**: PostgreSQL 16+ via Django ORM (`bytea` for Document Vault), Redis (cache-aside + Celery broker)
- **Testing**: `pytest` + `ruff` (Backend), `vitest` + `eslint` + `tsc --noEmit` (Frontend), Playwright (manual E2E/visual verification)
- **Target Platform**: Two-server Linux deployment (Nginx static SPA frontend server + [7-service Docker Compose backend server](../../Docs/Launch-Sys.md))
- **Project Type**: Full-stack web application (separated `frontend/` SPA + `backend/` modular monolith)
- **Performance Goals**: Zero horizontal overflow at `375×812` and `1280×800` viewports; no new synchronous network round-trips or database queries outside Document Vault quota enforcement
- **Constraints**: One additive column migration (`authentication.User.full_name`), zero new tables/services; strict adherence to [Constitution Principles I–VII](../../.specify/memory/constitution.md); WCAG 2.1 AA form compliance
- **Scale/Scope**: 14 targeted remediation items (`FR-001`–`FR-014`) across `backend/`, `frontend/`, `docker/nginx/`, `.env.example`, and `Docs/`

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Principle I (Single-ORM PostgreSQL & 5 MB `bytea` limit)**: PASS — Document Vault quotas and 5 MB per-file cap enforced via Django ORM with `select_for_update()` on existing `bytea` storage; no external object storage introduced.
- **Principle II (Two-Server Architecture & Resilient Error States)**: PASS — All client-server communication remains REST JSON; offline `/courses` and `/contact` category failure states display localized fallback messages and retry controls.
- **Principle III (Security-First Auth & Staff Isolation)**: PASS — Unverified students blocked (`403`) from Document Vault uploads; password hint enforces 12-character minimum without arbitrary composition rules; `ADMIN_URL_PATH` default unified to `secure-admin-portal/`.
- **Principle IV (Abstracted Payment Gateway)**: PASS — Payment gateway untouched.
- **Principle V (Reproducible Two-Server Topology & Observability)**: PASS — Configuration parity enforced across `settings.py`, `.env.example`, `docker/nginx/nginx.conf.template`, and [Docs/Launch-Sys.md](../../Docs/Launch-Sys.md).
- **Principle VI (Bilingual RTL-Ready UX & Mandatory Screen States)**: PASS — Eliminates English leakage in `/ar`, adds `dir="ltr"` for German/IPA, fixes `375×812` and `1280×800` overlaps, and enforces WCAG 2.1 AA labels/headings/loading announcements.
- **Principle VII (Modular Monolith & Clean Architecture)**: PASS — Document Vault verification/quota locking lives behind a repository port in `authentication/application/document_use_cases.py`; `"general-inquiry"` normalization lives in `inquiries/application/submit_inquiry.py`; dead unrouted modules deleted.

**Post-Design Re-Check**: All Phase 1 artifacts ([research.md](research.md), [data-model.md](data-model.md), [contracts/remediation-api.md](contracts/remediation-api.md), [quickstart.md](quickstart.md)) comply with Principles I–VII.

## Alternatives Considered

See [research.md](research.md) for full trade-off analysis:
- **Quota concurrency**: Chose `transaction.atomic()` + `select_for_update()` on the owning student row behind a Clean Architecture port over plain `READ COMMITTED` queries (TOCTOU race) or PostgreSQL triggers (harder to test and map to API error codes).
- **Zod v4 localization**: Chose per-field `react-i18next` keys + lightweight global Zod v4 fallback error map over per-field keys alone (prevents future unmapped validation leaks).
- **Profile alias routes (`FR-012`)**: Chose deleting duplicate aliases for 1:1 [Docs/analysis/openapi.yaml](../../Docs/analysis/openapi.yaml) parity over keeping deprecated aliases.

## Risks & Mitigations

| Risk | Mitigation |
|---|---|
| **TOCTOU quota breach on concurrent uploads (`FR-002`)** | Lock owning `User` row with `select_for_update()` inside `transaction.atomic()` before `COUNT`/`SUM` + insert; verify with concurrent-upload test. |
| **Breaking callers on deleted profile alias routes (`FR-012`)** | Audit and update all `frontend/src/` and `backend/tests/` references to canonical routes (`/profile/change-email/`, `/profile/confirm-email/`, `/profile/delete/`). |
| **`ADMIN_URL_PATH` rollout drift across environments (`FR-013`)** | Align default to `secure-admin-portal/` across `settings.py`, `.env.example`, `docker/nginx/nginx.conf.template`, and [Docs/Launch-Sys.md](../../Docs/Launch-Sys.md); verify with `grep`. |
| **Memory pressure from concurrent 5 MB `bytea` uploads** | Nginx and Django enforce the 5 MB cap early; per-student row locking serializes concurrent uploads from the same student. |

## Project Structure

### Documentation (this feature)

```text
specs/012-converge-1-remediation/
├── plan.md              # This file
├── research.md          # Phase 0 decisions ([research.md](research.md))
├── data-model.md        # Entity invariants ([data-model.md](data-model.md))
├── quickstart.md        # Validation guide ([quickstart.md](quickstart.md))
├── contracts/
│   └── remediation-api.md
├── checklists/
│   └── requirements.md
└── tasks.md             # Dependency-ordered tasks ([tasks.md](tasks.md))
```

### Source Code File Boundary (repository root)

```text
backend/
├── authentication/
│   ├── application/
│   │   ├── document_use_cases.py       # [Modify] FR-001, FR-002 (email gate + lock_student_for_upload + quotas)
│   │   └── use_cases.py                # [Modify] FR-005 (require & persist full_name)
│   ├── infrastructure/
│   │   ├── models.py                   # [Modify] FR-005 (add full_name CharField max_length=150)
│   │   ├── repositories.py             # [Modify] FR-002 (implement select_for_update lock port)
│   │   ├── serializers.py              # [Modify] FR-005 (full_name trimmed 2-150 validation)
│   │   ├── urls.py                     # [Modify] FR-012 (remove 3 duplicate profile alias routes)
│   │   └── views.py                    # [Modify] FR-001, FR-002 (map errors to 403/400)
│   └── migrations/                     # [Create] FR-005 (additive migration for User.full_name)
├── catalog/
│   └── infrastructure/
│       └── pagination.py               # [Delete] FR-014 (unused dead module)
├── inquiries/
│   ├── application/
│   │   └── submit_inquiry.py           # [Modify] FR-004 (normalize null/""/"general-inquiry" -> "general-inquiry")
│   └── infrastructure/
│       ├── api.py                      # [Modify] FR-004 (allow omitted/empty service_interest in serializer/view)
│       └── sitemap_view.py             # [Delete] FR-014 (duplicate unrouted dead module)
├── config/
│   └── settings.py                     # [Modify] FR-013 (ADMIN_URL_PATH = "secure-admin-portal/")
└── tests/                              # [Create/Modify] Unit & API tests for FR-001..005, FR-012..014

frontend/
└── src/
    ├── locales/
    │   ├── en/translation.json         # [Modify] FR-003, FR-004, FR-009, FR-010
    │   └── ar/translation.json         # [Modify] FR-003, FR-004, FR-009, FR-010
    ├── routes/
    │   └── index.tsx                   # [Modify] FR-006 (Suspense spinner a11y), FR-007 (/:lang/catalog -> /:lang/courses dropping location.search)
    ├── components/                     # [Modify] FR-006, FR-008, FR-009, FR-011 (Navbar/Drawer, Footer, Hero, Zod fallback map)
    └── pages/
        ├── auth/
        │   ├── LoginPage.tsx           # [Modify] FR-003, FR-005, FR-006
        │   └── RegisterPage.tsx        # [Modify] FR-003, FR-005 (full_name 2-150, confirm_password, 12-char hint), FR-006
        ├── contact/
        │   └── ContactPage.tsx         # [Modify] FR-003, FR-004 ("General Inquiry"), FR-006, FR-011 (display-only ?sector=<slug>)
        ├── CatalogPage.tsx             # [Modify] FR-010 (localized offline error + retry, hide contradictory counts)
        ├── CheckoutPage.tsx            # [Modify] FR-006 (empty state <h1>)
        ├── HomePage.tsx                # [Modify] FR-008 (desktop/mobile hero overlap), FR-009 ("Max 10", dir="ltr" German/IPA)
        ├── NotFoundPage.tsx            # [Modify] FR-007 ("Back to Services Catalog" -> /:lang/courses)
        ├── PartnershipsPage.tsx        # [Modify] FR-003, FR-006, FR-011 (single step numbers 1.-8.)
        └── ServicesPage.tsx            # [Modify] FR-011 (sector-appropriate imagery & non-education CTAs -> /:lang/contact?sector=<slug>)

docker/nginx/nginx.conf.template        # [Modify] FR-013 (ADMIN_URL_PATH = secure-admin-portal/)
.env.example                            # [Modify] FR-013 (ADMIN_URL_PATH = secure-admin-portal/)
Docs/Launch-Sys.md                      # [Modify] FR-013 (ADMIN_URL_PATH = secure-admin-portal/)
Docs/analysis/openapi.yaml              # [Verify] FR-012 (1:1 parity with canonical profile routes)
```

**Structure Decision**: Existing two-server repository layout (`backend/` + `frontend/` + `docker/` + `Docs/`) is preserved with zero new top-level directories.

## Phasing & Checkpoints

1. **Phase 1 — Backend Security & Hygiene (`US1`, `T005`–`T009`, `T023`–`T025`)**: Implement Document Vault `is_email_verified` gate + `select_for_update()` quotas, `User.full_name` migration (`2–150` chars), `submit_inquiry.py` `"general-inquiry"` normalization, canonical profile routes, `ADMIN_URL_PATH` parity, and dead-module deletion. *Checkpoint*: `ruff check . && pytest` passes.
2. **Phase 2 — Frontend i18n, Forms & WCAG 2.1 AA (`US2`, `T003`–`T004`, `T010`–`T015`)**: Add EN/AR keys + global Zod v4 fallback map, update Contact/Login/Register/Partnerships/Checkout/Suspense accessibility and validation. *Checkpoint*: `npm run lint && npx tsc --noEmit && npm run test` passes.
3. **Phase 3 — Routing, Visual/RTL & Content Polish (`US3`–`US4`, `T016`–`T022`)**: Add `/:lang/catalog` redirect (dropping `location.search`), fix `/not-found`, hero overlaps, `/ar` localization + `dir="ltr"`, `/courses` offline error, `/partnerships` numbering, `/services` imagery/CTAs, and mobile drawer. *Checkpoint*: Live browser check at `1280×800` and `375×812` in `/en` and `/ar` passes.
4. **Phase 4 — Final Verification (`T026`–`T028`)**: Full backend/frontend quality gates + [quickstart.md](quickstart.md) checklist.

## Actionable Steps & Test Plan

- **Key Actionable Steps**: Mapped 1:1 to `T001`–`T028` in [tasks.md](tasks.md).
- **Test Plan**:
  - *Backend (`pytest`)*: Unverified upload → `403`; exact 5 MB / 20-file / 50 MB boundary accept + 1-byte/1-file over-limit `400`; concurrent overlapping uploads serialized without breaching quota; delete frees quota; `full_name` `<2` / `>150` rejected and valid trimmed `2–150` persisted; Contact `"general-inquiry"` / `""` / `null` persisted as `"general-inquiry"`; deleted profile alias routes return `404`.
  - *Frontend (`vitest` + Playwright)*: Zero raw Zod/regex strings on Contact/Login/Register/Partnerships in EN/AR; `"General Inquiry"` fallback when categories fail; display-only `?sector=<slug>` excluded from Contact API payload; `/:lang/catalog?foo=bar` redirects to `/:lang/courses` without query string; zero visual overlap / horizontal scroll at `375×812` and `1280×800` in LTR & RTL.

## Complexity Tracking

No Constitution Check violations.
