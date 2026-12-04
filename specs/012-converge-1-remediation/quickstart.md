# Quickstart Validation Guide: Converge 1 Remediation

**Feature**: `012-converge-1-remediation` | **Date**: 2026-12-04

## Prerequisites
- Backend virtual environment (`backend/.venv`) with `pytest` and `ruff` installed.
- Frontend dependencies installed in `frontend/` (`npm ci` / `npm install`) with `eslint`, `tsc`, and `vitest`.
- Running local stack (or test runners) for live browser verification at `375×812` and `1280×800`.

## 1. Backend Quality & Unit/Integration Verification
```bash
cd backend
ruff check .
pytest
```
**Expected outcomes**:
- Unverified student `POST /api/v1/documents/` returns `403 Forbidden`.
- Verified student uploading `> 5 MB`, `21st` file, or exceeding `50 MB` total returns `400 Bad Request`; deleting a document frees quota immediately.
- `POST /api/v1/auth/register/` requires and persists `full_name`.
- Contact endpoint accepts `"General Inquiry"` / empty category fallback.
- Only canonical profile routes (`/profile/change-email/`, `/profile/confirm-email/`, `/profile/delete/`) exist and match `Docs/analysis/openapi.yaml` 1:1.
- `backend/catalog/infrastructure/pagination.py` and `backend/inquiries/infrastructure/sitemap_view.py` do not exist.

## 2. Frontend Quality & Unit Verification
```bash
cd frontend
npm run lint
npx tsc --noEmit
npm run test
```
**Expected outcomes**:
- Zero TypeScript strict-mode errors, zero ESLint errors, and all Vitest tests pass.
- Form validation tests confirm localized EN/AR messages (zero raw Zod strings or regex patterns).
- Routing tests confirm `/:lang/catalog` redirects to `/:lang/courses` and `NotFoundPage` links to `/:lang/courses`.

## 3. Configuration & Parity Verification
```bash
grep -rn "ADMIN_URL_PATH\|secure-admin-portal" backend/config/settings.py .env.example docker/nginx/ Docs/Launch-Sys.md
```
**Expected outcomes**:
- All four locations agree on `secure-admin-portal/` as the default administrative portal path.

## 4. Visual, RTL & Accessibility Verification (Manual / Playwright)
Verify in both `/en` (LTR) and `/ar` (RTL) at `1280×800` and `375×812`:
1. **Home**: Zero hero subtitle clipping on desktop (`1280×800`), zero Vocabulary card overlap on mobile `/ar` (`375×812`), zero horizontal scroll.
2. **Arabic (`/ar`)**: Localized `<title>`, `"Max 10"`, footer street addresses, and `aria-label`s; German/IPA text wrapped with `dir="ltr"`.
3. **Forms (`/contact`, `/login`, `/register`, `/partnerships`)**: Every input has `id`/`for`, `name`, `aria-invalid`, `aria-describedby`; empty submit on `/login` and `/register` shows field-level errors; `/contact` shows `"General Inquiry"` when categories fail.
4. **Courses & Checkout**: Offline `/courses` shows localized error + retry (no raw `500` or contradictory counts); empty `/checkout` has an `<h1>`.
5. **Partnerships, Services & Mobile Drawer**: Single step numbers (`1.`–`8.`), sector-appropriate Services imagery and CTAs, mobile drawer closes with `X` icon and shows only one language toggle.
