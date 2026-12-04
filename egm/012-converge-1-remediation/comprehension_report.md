# Stage 6: Comprehension Test Report

**Target Document**: `specs/012-converge-1-remediation/plan.md` (Lines 1–105)
**Reviewer**: `egm-comprehension` (Naive Reader — document evaluated alone without external context)

---

### What this proposes

This plan proposes remediating 14 verified defects (`R1-01`–`R1-14`) across the UniGerman Platform's backend and frontend before introducing two upcoming features (`Specify-11` and `Specify-12`). On the backend, it gates `POST /api/v1/documents/` behind email verification (`403 Forbidden`) and per-student file/storage quotas (20 files, 50 MB total, 5 MB per file), requires and persists `full_name` during registration, adds a `"General Inquiry"` fallback to the Contact API, removes drifting profile alias routes to match `Docs/analysis/openapi.yaml`, unifies the default `ADMIN_URL_PATH` to `secure-admin-portal/`, and deletes two dead modules. On the frontend, it localizes Zod v4 form errors into English and Arabic, adds registration and contact form validation/fields, applies WCAG 2.1 AA accessibility attributes, redirects `/:lang/catalog` to `/:lang/courses`, fixes a `/not-found` link, and resolves layout, RTL/bilingual, and content issues. All changes preserve the existing repository layout, database schema, and external service footprint.

### How the existing system works, per this document

The UniGerman Platform is a full-stack bilingual (English/Arabic, RTL-ready) web application deployed across two Linux servers: an Nginx static SPA frontend (React 19.3.1, TypeScript, Vite, React Router, TanStack Query, React Hook Form, Zod v4, `react-i18next`, Tailwind CSS) and a 7-service Docker Compose backend modular monolith (Python 3.15.2, Django 6.1.3, Django REST Framework). Persistent data is stored in PostgreSQL 16+ via the Django ORM, including a "Document Vault" that stores uploaded files in `bytea` columns, with Redis used for cache-aside caching and as a Celery broker. Client-server communication uses REST JSON, with API routes documented in `Docs/analysis/openapi.yaml` and environment/deployment configuration spanning `backend/config/settings.py`, `.env.example`, `docker/nginx/`, and `Docs/Launch-Sys.md`. The project is governed by seven architectural "Constitution Principles" (Principles I–VII) covering storage, two-server resilience, authentication, payment gateway abstraction, topology/observability, bilingual UX, and clean architecture.

---

### Findings

1. **Severity**: Major
   - **Affected Scope**: Title (line 1), Summary (line 9), Project Structure (lines 62–98) — `Converge 1`, `Specify-11`, `Specify-12`, `R1-01`–`R1-14`, `FR-001`–`FR-014`
   - **Discrepancy Description & Rationale**: Project-specific milestone names (`Converge 1`, `Specify-11`, `Specify-12`) are used without definition or links. Additionally, the Summary refers to defects as `R1-01`–`R1-14`, whereas the Project Structure tree annotates files with `FR-001`–`FR-014`, with no mapping or explanation of how the two identifier schemes relate.

2. **Severity**: Major
   - **Affected Scope**: Technical Context (line 22), Constitution Check (lines 25–37), Project Structure (lines 43–54, 96–98)
   - **Discrepancy Description & Rationale**: Multiple authoritative project documents are referenced by name or path without links—specifically the Constitution (Principles I–VII), `Docs/analysis/openapi.yaml`, `Docs/Launch-Sys.md`, and the Phase 0/1 artifacts (`research.md`, `data-model.md`, `contracts/remediation-api.md`, `quickstart.md`). A fresh reader cannot navigate to the source of truth for the architectural gates or the detailed API/data contracts.

3. **Severity**: Major
   - **Affected Scope**: Summary (lines 10–11), Project Structure (lines 66, 86–91)
   - **Discrepancy Description & Rationale**: Several remediation items are described too vaguely to be self-contained:
     - "remove drifting profile alias routes to match `Docs/analysis/openapi.yaml` 1:1" (line 10) does not specify which routes are being removed or which canonical routes remain.
     - "fix `/not-found` link" (line 11) / "Back to Services Catalog link" (line 89) does not state the broken or target URL.
     - "fix desktop/mobile hero overlaps, `/ar` English leakage, ..., `/courses` offline error copy, `/partnerships` double numbering, `/services` imagery/CTAs, and mobile drawer icon/duplicate toggle" (line 11) lists symptoms without explaining the intended fix or pointing to the specific artifact (`research.md` or `spec.md` section) that defines them.

4. **Severity**: Nit
   - **Affected Scope**: Summary (line 11), Technical Context (line 17), Constitution Check (lines 29, 31, 34, 35) — `Document Vault`, `IPA`
   - **Discrepancy Description & Rationale**: `Document Vault` is a project-specific feature name referenced four times without a brief inline definition (e.g., what documents students upload and why). `IPA` ("German/IPA isolation", lines 11 and 34) is an unexpanded acronym whose role in the platform is not explained.

5. **Severity**: Nit
   - **Affected Scope**: Technical Context (line 19) — `7-service Docker Compose backend server`
   - **Discrepancy Description & Rationale**: Mentions a "7-service Docker Compose backend server" without listing the services or linking to the topology documentation (`Docs/Launch-Sys.md`).
