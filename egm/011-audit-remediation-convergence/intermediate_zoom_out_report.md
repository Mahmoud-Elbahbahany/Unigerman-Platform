# Intermediate Zoom Out Review Report (Stage 8)

**Target:** `specs/011-audit-remediation-convergence/plan.md` (`Lines 1-157`)  
**Reviewed Inputs:** Stage 5 (`zoom_out_report.md`), Stage 6 (`comprehension_report.md`), Stage 7 (`critic_report.md`)  
**Severity Breakdown:** 0 🔴 Blocker | 3 🟡 Major | 2 🟢 Nit

## High-Altitude Verdict

The core `plan.md` architecture remains sound and appropriately scoped for an audit remediation effort. However, **three mitigations proposed in Stage 5 risk introducing unnecessary architectural bloat and YAGNI violations** if adopted verbatim (a new `PaymentAttempt` model, an HTTP `Idempotency-Key` subsystem, and dual-read plaintext/Fernet Celery task code). The remaining Stage 5–7 findings are legitimate correctness, cutover, or doc-hygiene fixes that should be applied in their simplest form.

---

## Findings on Proposed Stages 5–7 Mitigations

### 1. YAGNI Bloat: Introducing a `PaymentAttempt` Model for Payment Retries — Severity: Major
* **Affected Scope:** Stage 5 Finding 4 (`plan.md` lines 13, 48, 89)
* **Simplicity Rationale:** Stage 5 proposes either creating a new `Order` on retry or introducing a brand-new `PaymentAttempt` model/table and keeping `Order` in `PENDING`. Adding `PaymentAttempt` introduces a new schema migration, foreign-key lifecycle, and state-machine refactor that is not required by `spec.md` and expands scope during an audit remediation. **Simpler alternative:** Keep `Order.status = FAILED` terminal, let retries create a fresh `PENDING` `Order` (standard checkout flow), and log a high-severity alert / `ApplicationErrorLog` entry if a late `PAID` webhook arrives for a terminal `FAILED` order so staff can reconcile manually.

### 2. Over-Engineering: Full `Idempotency-Key` Subsystem for Out-of-Atomic Paymob Calls — Severity: Major
* **Affected Scope:** Stage 5 Finding 5 (`plan.md` lines 10, 33, 90)
* **Simplicity Rationale:** Adding an `Idempotency-Key` header protocol (client key generation, DB storage/unique index, response caching) to guard against orphaned `PENDING` orders when `PaymobGateway.create_intention()` times out is premature complexity. **Simpler alternative:** (1) If `create_intention()` raises or times out outside `transaction.atomic()`, immediately mark that `Order` as `FAILED` in a short follow-up update before returning `502`/`503`; and (2) in `reconcile_pending_orders`, expire any `PENDING` order with `payment_intention_id IS NULL` past a short TTL without calling Paymob. Zero new tables, headers, or client protocol changes.

### 3. Unnecessary Code Path: Temporary Dual-Read Fallback for Fernet Celery Tasks — Severity: Major
* **Affected Scope:** Stage 5 Finding 2 (`plan.md` lines 13, 132–143)
* **Simplicity Rationale:** Adding a temporary dual-read fallback in Celery workers to accept both plaintext and Fernet-encrypted auth task payloads introduces security-sensitive transitional code that must later be removed. **Simpler alternative:** Document a brief 3-bullet **Deployment & Cutover Note** in `plan.md` requiring a Celery queue drain before deploying Phase 3 (alongside pre-provisioning PgBouncer SCRAM credentials and coordinated Redis `--requirepass` restart). Operational cutover beats throwaway application code.

### 4. Documentation Duplication: Adding a 5-Row Phase Exit & Rollback Table to `plan.md` — Severity: Nit
* **Affected Scope:** Stage 5 Finding 8 (`plan.md` lines 27–37)
* **Simplicity Rationale:** `quickstart.md` already serves as the phase-by-phase verification runbook. Duplicating exit gates into a new table in `plan.md` creates another cross-artifact sync surface—and Stages 5–7 already surfaced three instances of cross-artifact drift (`Constitution v2.2.0`, `tasks.md` status, `6-service` vs `7-service` count). **Simpler alternative:** Add a single one-line reference to `quickstart.md` for phase exit gates and keep `plan.md` focused on high-altitude architecture.

### 5. Scope Guardrail: Keep Cross-Domain CSRF Refresh Minimal — Severity: Nit
* **Affected Scope:** Stage 5 Finding 6 (`plan.md` lines 13, 46, 108)
* **Simplicity Rationale:** Clearing the in-memory CSRF token in `frontend/src/api/client.ts` on login/logout is essential and trivial (2 lines). If a `403` CSRF retry is also added, keep it strictly to a single guarded refetch-and-retry on CSRF mismatch—do not build a generic HTTP retry/queueing interceptor.

---

## Mitigation Triage Summary for `plan.md` Revision

| Source Finding | Decision | Action |
| --- | --- | --- |
| Stage 5 #1 & Stage 7 #4 (5 MB vs 6 MB Nginx envelope) | **Accept** | Add 1-line clarification in `Constitution Check` (Principles I & III) that `6M` covers multipart framing while Django enforces `5 MB`. |
| Stage 5 #2 (Phase 3 infra cutover) | **Simplify** | Add a concise 3-bullet Cutover Note (queue drain, SCRAM creds, coordinated Redis restart); **reject** dual-read Fernet code. |
| Stage 5 #3 (Phase 0 vs Phase 3 launch gate) | **Accept** | Clarify in `Summary` that Phases 0–3 form the production launch security gate (`SC-001`). |
| Stage 5 #4 (Terminal `FAILED` vs retry) | **Simplify** | Specify new `Order` on retry + staff alert on late `PAID` webhook; **reject** `PaymentAttempt` model. |
| Stage 5 #5 (Orphaned `PENDING` orders) | **Simplify** | Mark `FAILED` on Paymob timeout + expire `payment_intention_id IS NULL` in reconciliation; **reject** `Idempotency-Key` subsystem. |
| Stage 5 #6 (CSRF token rotation on login/logout) | **Accept (Minimal)** | Clear/refetch in-memory CSRF token on login/logout; optional single `403` retry. |
| Stage 5 #7 & Stage 7 #1, #5 (Stale status/drift) | **Accept** | Remove completed Principle III amendment from Phase 4, mark `Complexity Tracking` rows resolved in `v2.2.0`, update `tasks.md` comment. |
| Stage 5 #8 (Phase exit gate table) | **Reject (Bloat)** | Link to `quickstart.md` instead of duplicating a 5-row table. |
| Stage 5 #9 (`RequestContextMiddleware` consolidation) | **Accept** | Endorse as a genuine simplification (single `ContextVar` for `request_id`, `client_ip`, `actor_id`). |
| Stage 6 #1–#4 & Stage 7 #2, #3, #6, #7 (Clarity & tree parity) | **Accept** | Briefly define `userlist.txt`, list the 6 existing backend containers, add the 1-line `plan.md` ↔ `tasks.md` phase mapping, add missing deploy files (`frontend/nginx.conf`, `docker-compose.yml`, Dockerfiles, `.env.example`), and clarify Python version. |
