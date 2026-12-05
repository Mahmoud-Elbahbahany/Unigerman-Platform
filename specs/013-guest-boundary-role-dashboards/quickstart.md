# Quickstart Validation Guide: Strict Guest Browse-Only Boundary & Role-Based Dashboards

**Feature**: `013-guest-boundary-role-dashboards`

## Prerequisites
- Backend environment running (PostgreSQL, Redis, Django, Celery Worker/Beat) via Docker Compose or local `.venv`.
- Frontend dev server running (`cd frontend && npm run dev`).
- Seeded test users: 1 Student (with orders & documents), 1 Staff Advisor (`is_staff=True`, TOTP enrolled), 1 Superuser (`is_superuser=True`, TOTP enrolled).

## 1. Automated Verification Commands

```bash
# Backend lint & test suite
cd backend
ruff check .
pytest

# Frontend lint, typecheck & unit tests
cd frontend
npm run lint
npm run typecheck
npm run test -- --run
```

## 2. End-to-End Validation Scenarios

1. **Guest Browse-Only Boundary (US-1)**:
   - While logged out, visit `/en/` → verify redirect to `/en/courses`.
   - Visit `/en/courses`, `/en/privacy`, `/en/login` → verify pages render normally.
   - Add a course to cart, click Checkout → verify immediate redirect to `/en/login?returnTo=%2Fen%2Fcheckout` with zero protected UI flash; sign in → verify redirect to `/en/checkout` with cart preserved.
   - Visit `/en/login?returnTo=//evil.example` and sign in → verify fallback to `/en/dashboard` (open redirect blocked).
   - Call `POST /api/v1/checkout/`, `GET /api/v1/orders/UG-2026-0001/`, `POST /api/v1/contact/`, `POST /api/v1/leads/` without a session cookie → verify `401 Unauthorized` on all.
2. **Student Tracking Dashboard (US-2)**:
   - Sign in as Student, click **Dashboard** in header → verify `/en/dashboard` and `/ar/dashboard` render orders (with invoice links & retry button for unpaid orders), Document Vault progress bar & checklist, and 4 auto-derived admissions milestones.
   - Verify mobile (`375×812`) and desktop (`1280×800`) layouts in both LTR (`en`) and RTL (`ar`) with zero horizontal overflow.
3. **Staff Advisor Operations & CRM Dashboard (US-3)**:
   - Sign in to `StaffOTPAdminSite` as Staff Advisor (with TOTP) → verify Operations summary panels render and Superuser Governance section is completely absent.
   - Open an `InstitutionalLead`, transition status (`New` → `Contacted` → `Closed` → `Feasibility`), add advisor notes, save → verify immutable `AuditLogEntry` is created.
4. **Superuser Governance & System Health Dashboard (US-4)**:
   - Sign in to `StaffOTPAdminSite` as Superuser (with TOTP) → verify Staff Roster (TOTP & lockout status), recent `AuditLogEntry` rows, health indicators (Postgres, Redis, Celery live ping 500ms timeout, unreconciled orders > 24h threshold), and `UserDossierAdmin` + `AuditLogEntry` quick links all render cleanly.
