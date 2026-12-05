# Drift Report: `specs/013-guest-boundary-role-dashboards/`

**Date**: 2026-12-05 (Re-audit #8)  
**Scope**: All 9 design documents in `specs/013-guest-boundary-role-dashboards/` compared against `backend/` and `frontend/`.

---

## specs/013-guest-boundary-role-dashboards/plan.md

- **Wrong file path (`plan.md:106`)**: Lists `frontend/src/pages/LoginPage.tsx`; actual file is `frontend/src/pages/auth/LoginPage.tsx`.
- **Unlisted utility file (`plan.md:110-111`)**: Lists only `frontend/src/utils/returnTo.ts` under `frontend/src/utils/`, omitting `frontend/src/utils/cartMerge.ts`.

## specs/013-guest-boundary-role-dashboards/data-model.md

No drift detected.

## specs/013-guest-boundary-role-dashboards/research.md

No drift detected.

## specs/013-guest-boundary-role-dashboards/contracts/student-dashboard.openapi.yaml

No drift detected.

## specs/013-guest-boundary-role-dashboards/contracts/admin-dashboards.md

No drift detected.

## specs/013-guest-boundary-role-dashboards/quickstart.md

No drift detected.

## specs/013-guest-boundary-role-dashboards/spec.md

- **Worker health check threshold (`lines 19, 91, 121, 131`)**: Spec requires flagging degraded/warning status when the background worker heartbeat is stale `> 5 minutes`. Actual implementation in `backend/authentication/infrastructure/health.py:53-63` (`check_celery_worker`) performs a live `celery_app.control.inspect(timeout=0.5).ping()` check (500ms timeout).

## specs/013-guest-boundary-role-dashboards/tasks.md

- **T003 (`line 29`, `[X]`)**: References `frontend/src/utils/returnTo.test.ts`; actual file is `frontend/tests/unit/returnTo.test.ts`.
- **T010 (`line 49`, `[X]`)**: References `frontend/src/utils/cartMerge.test.ts`; actual file is `frontend/tests/unit/cartMerge.test.ts`.
- **T014 (`line 53`, `[X]`)**: References `frontend/src/routes/GuestBoundaryGuard.test.tsx`; actual file is `frontend/tests/unit/GuestBoundaryGuard.test.tsx`.
- **T016 (`line 68`, `[X]`)**: Description still lists legacy document vault keys (`passport`, `transcript`, `language_certificate`, `cv`), whereas `backend/authentication/application/student_dashboard.py:15-20` (`REQUIRED_DOCUMENT_TYPES`, updated via `T042`) uses `passport`, `high_school_transcript`, `language_certificate`, and `university_admission`.
- **T023 (`line 75`, `[X]`)**: References `frontend/src/pages/StudentDashboardPage.test.tsx`; actual file is `frontend/tests/pages/StudentDashboardPage.test.tsx`.

## specs/013-guest-boundary-role-dashboards/checklists/requirements.md

No drift detected.
