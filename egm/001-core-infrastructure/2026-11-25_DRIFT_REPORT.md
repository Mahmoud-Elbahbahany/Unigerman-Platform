# Drift Report: `specs/001-core-infrastructure` vs. Codebase Implementation

**Date**: 2026-11-25  
**Target Specification Directory**: `specs/001-core-infrastructure`  
**Inspected Repository Root**: `/run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance Projects/unigerman-Platform`

---

## specs/001-core-infrastructure/spec.md

- **Staff Network IP Allowlisting Enforced on Admin Path (FR-004 & Clarification 22)**: `spec.md` specifies that the system "MUST proxy only the non-default admin path supplied by environment variable, and only from an allowlisted staff network. It MUST reject every other admin-like path." In the codebase, while `STAFF_IP_ALLOWLIST` is declared in `backend/config/settings.py` and `.env`, neither Django middleware nor Nginx configuration enforces IP address filtering against this allowlist for requests targeting `ADMIN_URL_PATH`.
- **Pull Request CI Workflow Tooling (FR-017 & Clarification 17)**: `spec.md` specifies that pull requests must run "Ruff, pytest, ESLint with TypeScript strict checking, and Vitest". In `.github/workflows/ci.yml`, only `ruff` and `pytest` are executed; ESLint, TypeScript strict checking, and Vitest are omitted because the current repository contains exclusively backend Python infrastructure without a Node manifest or frontend directory.
- **Python Runtime Version**: `spec.md` cites Python 3.15.2; the active implementation uses `python:3.12-alpine` in `backend/Dockerfile` and `target-version = "py312"` in `backend/pyproject.toml`.

---

## specs/001-core-infrastructure/plan.md

No drift detected.

---

## specs/001-core-infrastructure/tasks.md

- **Python Runtime Baseline in Task T002**: Task T002 specifies defining backend runtime dependencies "pinned to Python 3.15.2 and Django 6.1.3 in `backend/requirements.txt`". In reality, while `requirements.txt` includes a header comment referencing 3.15.2, `backend/Dockerfile` uses `python:3.12-alpine` and `backend/pyproject.toml` pins `target-version = "py312"`.

---

## specs/001-core-infrastructure/data-model.md

- **`HealthStatus` DTO Schema Divergence (§3, Lines 88–103)**: `data-model.md` specifies `HealthStatus` as a nested payload containing `version`, `timestamp`, `database: { connected, pool, latency_ms }`, and `redis: { connected, latency_ms }`. In the actual implementation (`backend/common/views.py`, `backend/common/serializers.py`, and `backend/tests/test_health.py`), the payload returns the flat 3-field boolean schema: `{"status": "healthy", "database_connected": true, "redis_connected": true}` per `spec.md` FR-005.

---

## specs/001-core-infrastructure/quickstart.md

- **Incorrect Pytest Path Inside Docker Container (Scenario 3, Line 81)**: `quickstart.md` instructs running `docker compose exec django pytest backend/tests/test_vault.py`. Inside the container, working directory is `/app` (`backend/` mounted directly), causing pytest to fail with `ERROR: file or directory not found: backend/tests/test_vault.py`. The valid path inside the container is `tests/test_vault.py`.
- **Non-Existent PostgreSQL Role in Inspection Command (Scenario 4, Line 99)**: `quickstart.md` specifies `docker compose exec postgres psql -U unigerman -d unigerman -c ...`. The configured database user role is `unigerman_app`, causing the documented command to fail with `FATAL: role "unigerman" does not exist`.
- **Runtime Version Prerequisite (§1, Line 13)**: Mentions `Python 3.15.2 (or matching host virtualenv for local testing)`, while the container and codebase run on Python 3.12.

---

## specs/001-core-infrastructure/contracts/health-check.json

No drift detected.

---

## specs/001-core-infrastructure/research.md

- **Python Runtime Specification (§2, Line 36)**: Documents `Python 3.15.2 running Django 6.1.3`, whereas the active Dockerfile baseline runs `python:3.12-alpine`.
- **Bounded Context Allocation for Monitoring (§6, Line 109)**: Documents that `backend/core/` handles "infrastructure, health, runtime monitoring". In the codebase, health check routing (`HealthCheckView`) and runtime error logging (`PostgreSQLLogHandler`) are implemented in `backend/common/`, while `backend/core/` serves as scaffolding.
