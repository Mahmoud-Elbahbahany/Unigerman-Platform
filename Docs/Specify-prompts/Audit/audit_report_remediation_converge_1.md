# UniGerman Platform — Converge 1 Remediation-Only Audit & `/speckit-specify` Prompt

> **Document Type**: Remediation-Only Audit + Ready-to-Run `/speckit-specify` Prompt  
> **Target Repository**: `unigerman-Platform`  
> **Audit Date**: 2026-12-04  
> **Perspectives Applied**: `Browser Live UI (BROW)` · `Senior Frontend (FE)` · `Senior Backend (BE)` · `Senior Fullstack (FS)` · `Senior Architect (ARCH)` · `Senior Security (SEC)`  
> **Implementation Order**: **1st (Implement BEFORE `Specify-11` and `Specify-12`)**  
> **Split New Features**:
> - [Specify-11: Strict Guest Browse-Only Boundary & Role-Based Dashboards](../Features/Specify-11-guest-boundary-and-role-dashboards.md)
> - [Specify-12: End-to-End Paymob Refunds, Customer Notifications & Staff TOTP Recovery](../Features/Specify-12-paymob-refunds-notifications-and-totp-recovery.md)

---

## 1. Remediation-Only Findings Catalog (16 Verified Issues)

| ID | Severity | Perspectives | Area | Verified Drawback |
|---|---|---|---|---|
| **R1-01** | **P0** | `SEC`, `BE`, `FS` | Document Vault | Unverified students (`is_email_verified=False`) can upload binary `bytea` files to PostgreSQL with no verification gate and no per-student file/storage quota cap. |
| **R1-02** | **P1** | `BROW`, `FE`, `FS` | Contact Form (`/contact`) | Raw, unlocalized Zod v4 validation errors and regex syntax (`/^(?:\+20|0)?1[0125]\d{8}$/`) are displayed directly to users on `/en/contact` and `/ar/contact`. |
| **R1-03** | **P1** | `BROW`, `FE`, `FS` | Contact Form (`/contact`) | When `/api/v1/categories/` fails, the `"Service interest"` `<select>` renders **0 options**, blocking valid submission. |
| **R1-04** | **P1** | `BROW`, `FE`, `FS` | Auth Forms (`/login`, `/register`) | Submitting empty fields shows `"Invalid email or password."` instead of field-level validation; `/register` lacks full name, confirm-password, and password requirement hints. |
| **R1-05** | **P1** | `BROW`, `FE` | Accessibility (WCAG) | Form controls on `/contact`, `/login`, `/register`, and `/partnerships` lack explicit `id`/`for`, `name`, `aria-invalid`, and `aria-describedby`; `<Suspense>` spinner is unlabeled. |
| **R1-06** | **P2** | `BROW`, `FE`, `FS` | Routing | `/en/catalog` hits 404 (`/en/not-found`), and `/en/not-found`'s `"Back to Services Catalog"` link points to `/en` (Home) instead of `/en/courses`. |
| **R1-07** | **P2** | `BROW`, `FE` | Hero Visual Overlap | Desktop (`1280x800`) clips the hero right-column subtitle behind `"Cairo • Germany Academic Bridge"`; mobile `/ar` (`375x812`) overlaps the floating Vocabulary card over the hero photo badge. |
| **R1-08** | **P2** | `BROW`, `FE` | RTL & Arabic Leakage | `/ar` leaks English `<title>`, `"Max 10"`, footer street addresses, and `aria-label`s (`"UniGerman Egypt Home"`, `"Switch language to English"`); German/IPA text lacks `dir="ltr"` isolation. |
| **R1-09** | **P2** | `BE`, `ARCH`, `FS` | API & OpenAPI Drift | Duplicate alias routes in `backend/authentication/infrastructure/urls.py` (`/change-email` vs `/request-email-change`, `/confirm-email` vs `/confirm-email-change`, `/delete` vs `/delete-account`) drift from `Docs/analysis/openapi.yaml`. |
| **R1-10** | **P2** | `SEC`, `ARCH` | Config Drift | `ADMIN_URL_PATH` default differs across `backend/config/settings.py` (`secure-admin-portal/`), `.env.example`, `docker/nginx/`, and `Docs/Launch-Sys.md`. |
| **R1-11** | **P2** | `BROW`, `FE` | Error & Empty States | `/en/courses` leaks raw `"API request failed with status 500"` alongside contradictory `"Showing 0 services"` vs `"100 standardized packages"`; `/en/checkout` empty state has no `<h1>`. |
| **R1-12** | **P3** | `BROW`, `FE` | Content & UI Polish | `/en/partnerships` renders double step numbers (`"1 1 ."`–`"8 8 ."`); `/en/services` uses mismatched photos and `"Explore Courses"` CTAs on non-education sectors. |
| **R1-13** | **P3** | `BROW`, `FE` | Mobile Drawer | At `375x812`, the mobile drawer duplicates the `"العربية"` toggle and does not toggle the hamburger icon to a close (`X`) icon. |
| **R1-14** | **P3** | `BE`, `ARCH` | Dead Code | `backend/catalog/infrastructure/pagination.py` (never imported) and `backend/inquiries/infrastructure/sitemap_view.py` (never routed; duplicates `catalog/infrastructure/sitemap_view.py`). |

---

## 2. Ready-to-Run `/speckit-specify` Remediation Prompt

```markdown
# Feature Specification Request: UniGerman Platform — Converge 1 Stability, Security & UX Remediation

## Problem Statement
Before introducing new dashboards (`Specify-11`) and Paymob refund/TOTP recovery features (`Specify-12`), the existing UniGerman Platform has 14 verified remediation defects across Document Vault security, frontend form validation/accessibility, routing, RTL/mobile layout, API/OpenAPI consistency, and dead code.

## Remediation Requirements
- **FR-REM-01 (Vault Gate & Quotas)**: `POST /api/v1/documents/` MUST reject unverified accounts (`is_email_verified=False`) with `403 Forbidden` and enforce per-student quotas (max 20 files / 50 MB total, 5 MB per file).
- **FR-REM-02 (Localized Validation)**: Replace all raw Zod v4 error messages and regex strings on `/contact`, `/login`, `/register`, and `/partnerships` with localized EN/AR i18n keys; add a `"General Inquiry"` fallback option on `/contact` when `/api/v1/categories/` fails.
- **FR-REM-03 (Auth Form UX)**: Show field-level validation on empty `/login` and `/register` submit (never `"Invalid email or password."`); add full name, confirm-password, and password requirement hints to `/register`.
- **FR-REM-04 (WCAG 2.1 AA)**: Add explicit `id`/`for`, `name`, `aria-invalid`, and `aria-describedby` to all form controls; add an accessible label to `<Suspense>` spinners; ensure every page (including `/checkout` empty state) has an `<h1>`.
- **FR-REM-05 (Routing)**: Redirect `/:lang/catalog` → `/:lang/courses` and fix `/not-found`'s `"Back to Services Catalog"` link to point to `/:lang/courses`.
- **FR-REM-06 (Visual & RTL Polish)**: Fix hero subtitle clipping (desktop `1280x800`) and Vocabulary card overlap (mobile `/ar` `375x812`); localize `/ar` `<title>`, `"Max 10"`, footer addresses, and `aria-label`s; add `dir="ltr"` to German/IPA text; fix `/courses` offline error copy, `/partnerships` double numbering, `/services` CTAs/images, and mobile drawer icon/duplicate toggle.
- **FR-REM-07 (Hygiene & Parity)**: Unify duplicate profile alias routes in `authentication/infrastructure/urls.py` with `Docs/analysis/openapi.yaml`; align `ADMIN_URL_PATH` defaults across settings, `.env.example`, and Nginx; remove or wire dead code (`catalog/infrastructure/pagination.py`, `inquiries/infrastructure/sitemap_view.py`).

## Acceptance Criteria
1. Zero raw Zod strings, zero HTTP 500 technical error strings, and zero WCAG 2.1 AA form violations across EN and AR.
2. Zero visual element overlap and zero horizontal overflow at `375x812` and `1280x800` in both LTR and RTL.
3. Unverified student document upload returns `403 Forbidden`; exceeding quota returns `400 Bad Request`.
4. `openapi.yaml` matches live backend routes 1:1 and zero dead/unrouted modules remain.
```
