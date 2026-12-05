# Stage 8: Intermediate Zoom Out Review Report

**Target**: `specs/013-guest-boundary-role-dashboards/plan.md` (Lines 1–115)  
**Reviewer**: `egm-zoom-out` (evaluating Stage 5–7 findings and mitigations)

---

## 1. Essential Stage 5–7 Mitigations (Keep)

- **Dossier Review Mark (`Advisor Review` milestone)** *(Stage 5 Blocker #1, Stage 7 Blocker #1)*: Required by `FR-007`/`FR-010`. **Simplest path**: Add `dossier_reviewed_at` + `dossier_reviewed_by` fields on the existing student/dossier model via Django migration + one `StaffOTPAdminSite` admin action logging `AuditLogEntry`. Do not introduce a separate table or custom view.
- **Inline `PartnershipLead` / `InstitutionalLead` Editing on Staff Dashboard** *(Stage 5 Major #3, Stage 7 Blocker #2)*: Required by `FR-009`. **Simplest path**: Register a standard CSRF-protected POST view in `StaffOTPAdminSite.get_urls()` (reusing Django's `admin_view()` TOTP/staff guard and model change permission) that delegates to an `inquiries` application service function and logs `AuditLogEntry`. No REST API or JS/HTMX layer needed.
- **Guest → Account Cart Merge on Sign-In** *(Stage 5 Major #3, Stage 7 Blocker #3)*: Required by `FR-002`/`SC-007`. **Simplest path**: Document local guest cart vs. account cart storage and a single deterministic `max(guest_qty, account_qty)` merge clamped to caps on login; if merge fails, retain guest cart locally and show a retry banner (no background queue or distributed transaction).
- **Two-Server Post-Login Redirect Isolation** *(Stage 7 Blocker #4)*: Required by Constitution Principle III. **Simplest path**: Document in `plan.md` that SPA login (`/:lang/login`) is Student-only (fallback `/:lang/dashboard`, zero awareness of admin URL) and `StaffOTPAdminSite` handles Staff/Superuser login (fallback staff portal home).
- **Principle VII Public Read Interfaces** *(Stage 5 Major #4, Stage 7 Major #5)*: Thin read-only functions in `orders/application/` and `inquiries/application/` returning plain dicts/dataclasses for `StaffOTPAdminSite` and health reconciliation—no repository abstractions.
- **Bounded `orders` + `document_type` Enum + Ownership Checks** *(Stage 7 Major #8)*: Cap dashboard orders to latest 20, constrain `document_type` enum, and state `request.user` ownership enforcement on `invoice_url`/`preview_url`.
- **Stale Constitution v2.3.0 Status & Portability** *(Stage 5 Nit #6, Stage 7 Structural #1–#2)*: Mark Principle III `PASS`, clear Complexity Tracking, and replace the machine-specific `file://` URI with `[spec.md](./spec.md)`.

---

## 2. Over-Engineering Risks & Simplest-Path Consolidations

### 1. [Major] Reject Multi-Layer Health Probe Architecture (Async Fragment + Snapshot Cache + Celery Heartbeat Task)
- **Affected Scope**: Stage 5 Part 2 #1, Stage 5 Part 1 #5, Stage 7 Major #6 (`plan.md` lines 20, 28, 73–76, 90).
- **Simplicity / YAGNI Rationale**: Layering an async `fetch`/HTMX fragment endpoint or pre-computed stale-while-revalidate snapshot cache (Stage 5 Inventive Catalyst) on top of a new periodic Celery Beat heartbeat task + Redis keys (`plan.md` line 76) builds a mini-APM subsystem for an internal Superuser-only admin index page. It also creates tension with Constitution Principle I's restriction on Redis usage.
- **Simplest-Path Consolidation**: Drop the async fragment endpoint, drop the snapshot cache, and drop the periodic Celery Beat heartbeat task (use `control.inspect(timeout=0.5).ping()` unless proven broken in Docker). Run probes synchronously with a strict short socket timeout (≤ 500ms per probe, ≤ 1.5s total), batch staff Redis lockout checks with `MGET`, and short-circuit Redis-dependent checks (lockouts + Celery) if the Redis ping fails. This solves Gunicorn worker starvation and N+1 Redis timeouts in ~20 lines with zero new tasks, caches, or endpoints.

### 2. [Major] Reject Custom `?section=` Multiplexing on Student Dashboard Endpoint
- **Affected Scope**: Stage 5 Part 1 #2, Stage 5 Part 2 #2, Stage 7 Major #7 (`plan.md` lines 10, 45, 75, 95).
- **Simplicity / YAGNI Rationale**: Adding discriminated-union `{ status, data, error_code }` envelopes **plus** a `?section=orders|document_vault|milestones` query-param multiplexer to `GET /api/v1/student/dashboard/` reinvents HTTP status codes and TanStack Query's native per-query error/retry lifecycle inside a custom RPC layer.
- **Simplest-Path Consolidation**: Choose **one** minimal approach:
  - **Preferred**: Use independent TanStack Query hooks (reusing existing paginated `GET /api/v1/orders/?limit=20` alongside vault/milestones) so partial-failure isolation, per-widget retry, and bounded order lists work out of the box with zero custom envelope boilerplate.
  - **Alternative (if single endpoint is retained)**: Return `{ data, error }` per section and wire per-section retry buttons to `refetch()` the single query—drop the `?section=` query multiplexer (YAGNI).

### 3. [Nit] Keep Stage 6 Comprehension Fixes Concise (Avoid Duplicating `spec.md` / `data-model.md`)
- **Affected Scope**: Stage 6 Findings #1–#5 (`plan.md` lines 1–115).
- **Simplicity / Anti-Weeds Rationale**: Fixing standalone readability by copying full schemas, domain narratives, or Constitution amendment procedures into `plan.md` will create drift against `spec.md` and `data-model.md`.
- **Simplest-Path Consolidation**: Add 1-sentence inline glosses for project-specific terms (`InstitutionalLead`, `AuditLogEntry`, `reconciliation`, `returnTo`), a concise 4–5 bullet "Key Architectural Decisions" block covering the missing flows, and clickable relative Markdown links to sibling artifacts (`./data-model.md`, `./research.md`, etc.).
