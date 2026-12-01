# Comprehension Test Report (Stage 6)

**Target Document**: `specs/011-audit-remediation-convergence/plan.md` (lines 1–157)

### What this proposes

This plan proposes remediating 56 deduplicated audit findings across the UniGerman Platform in 5 sequential, independently verifiable phases (Phases 0 through 4). Phase 0 resolves critical security and runtime blockers (staff 2FA bypass, privilege escalation, Celery task discovery, Paymob reconciliation and transaction-locking issues, PgBouncer compatibility, real encrypted backup/restore scripts, open redirects, and IP spoofing). Phase 1 repairs broken end-to-end flows and edge configuration (institutional partnership leads, missing SPA routes, Nginx HTTPS/security headers, admin URL templating, document vault hardening, and admin static/queryset fixes). Phases 2 through 4 address frontend correctness, accessibility, CI repair, rate-limiting and Redis/container hardening, Clean Architecture convergence, observability, bundle code-splitting, and hygiene cleanup, while formally amending the project's Constitution (`v2.1.0 -> v2.2.0`) to permit guest checkout and splitting `celery_beat` into a dedicated container.

### How the existing system works, per this document

The existing UniGerman Platform is a two-server web application composed of a decoupled React 19 / TypeScript SPA frontend served via Nginx and a Django 6 / DRF modular monolith backend (`authentication`, `catalog`, `orders`, `inquiries`, `common`, `config`) running in a 6-container Docker Compose stack. It uses PostgreSQL 16+ (behind PgBouncer in transaction mode) for ORM-managed data, EGP monetary values, DB-backed sessions, and `bytea` document storage, alongside Redis for catalog caching, rate limiting, and as a Celery broker, with Paymob as the payment gateway. Currently, the system has 56 audit defects including mock backup/restore scripts, a `797.28 kB` initial JS bundle, Celery beat embedded inside the worker container, cross-module ORM imports (including a `catalog`↔`inquiries` cycle), dead/duplicate directories (`backend/core/`, duplicate migration trees), and `@sentry/react` included despite a zero-paid-third-party constraint.

---

### Findings

1. **Severity**: Major
   **Affected Scope**: Constitution Check (line 49) — `userlist.txt`
   **Discrepancy Description & Rationale**: Line 49 states "untracks `userlist.txt`" without defining what `userlist.txt` is, where it lives in the repository, or why it is a security/topology issue. It does not appear in the `Project Structure` tree under `docker/pgbouncer/` (lines 137–138). A naive reader must guess that this refers to PgBouncer's credential file.

2. **Severity**: Major
   **Affected Scope**: Technical Context (line 29) & Complexity Tracking (line 157) — "existing 6" / "Backend 7-container stack"
   **Discrepancy Description & Rationale**: The plan states that adding `celery_beat` creates a "7th backend container in Compose alongside existing 6", but never enumerates what the existing 6 containers are. A reader without prior knowledge of the Compose file cannot verify the topology or understand which services are affected.

3. **Severity**: Major
   **Affected Scope**: Input (line 5), Constitution Check (lines 45–51), Project Structure (lines 58–67, 146–147), Complexity Tracking (line 156) — Unlinked external/project references (`specs/007`, `Docs/Specify-prompts/Audit/audit_report_remediation_converge.md`, `.specify/memory/constitution.md`, `FR-016`, `FR-030`, `CRIT-*`/`HIGH-*`/`MED-*`/`LOW-*`)
   **Discrepancy Description & Rationale**: Only `spec.md` (line 3) is linked. Other referenced project artifacts—such as `specs/007` ("discard working `specs/007` checkout UX"), the source audit report, the Constitution file (`.specify/memory/constitution.md`), and companion Phase 0/1 design docs (`research.md`, `data-model.md`, `quickstart.md`, `contracts/api-contracts.md`)—are cited as plain text without links. Additionally, requirement IDs (`FR-016`, `FR-030`) and finding IDs (`CRIT-01`, `HIGH-18`, etc.) are used throughout without stating which document defines them.

4. **Severity**: Nit
   **Affected Scope**: Summary (lines 10, 14), Technical Context (lines 23, 25, 35), Project Structure (lines 59, 67, 147) — Unexpanded acronyms and project-specific terms (`EGP`, `DR`, `SDD`, `document vault`, `/speckit-plan`, `/speckit-tasks`, `Session 2026-12-01`)
   **Discrepancy Description & Rationale**: Several domain/project acronyms and terms are used without inline expansion or brief definition on first use: `EGP` (Egyptian Pound), `DR` (Disaster Recovery), `SDD` (System Design Document), "document vault" (what documents are stored and for whom), `/speckit-plan` / `/speckit-tasks` (internal workflow commands), and "Session 2026-12-01" (an unlinked clarification session).
