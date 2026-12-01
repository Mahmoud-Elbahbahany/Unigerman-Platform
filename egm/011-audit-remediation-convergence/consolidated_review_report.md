# Consolidated Goldfish Review Report

**Target Document:** `specs/011-audit-remediation-convergence/plan.md` (Lines 1–157)  
**Execution Mode:** Uninterrupted Full Flow (Stages 5, 6, 7, 8, 9)  
**Report Directory:** `egm/011-audit-remediation-convergence/`

## Executive Summary

Across all five review stages, **0 🔴 Blockers** were found—the core remediation architecture in `plan.md` is sound and ready for implementation once **11 🟡 Major** action items (and **6 🟢 Nits**) are resolved. Stage 8 (Intermediate Zoom Out) filtered out three over-engineered Stage 5 proposals (`PaymentAttempt` model, `Idempotency-Key` subsystem, and dual-read Fernet Celery code) in favor of simpler operational and code-level mitigations.

**Consolidated Breakdown:** 0 🔴 Blocker | 11 🟡 Major | 6 🟢 Nit

---

## Stage Reports

- Stage 5 (Initial Zoom Out): [zoom_out_report.md](./zoom_out_report.md)
- Stage 6 (Comprehension Test): [comprehension_report.md](./comprehension_report.md)
- Stage 7 (Critic Review): [critic_report.md](./critic_report.md)
- Stage 8 (Intermediate Zoom Out): [intermediate_zoom_out_report.md](./intermediate_zoom_out_report.md)
- Stage 9 (Implementation Readiness): [implementation_readiness_report.md](./implementation_readiness_report.md)

---

## Prioritized Action Items

### 🔴 Blockers (0)

None.

---

### 🟡 Major Action Items (11)

#### M-01: Reconcile Stale Constitution `v2.2.0` Amendment & `tasks.md` Status
* **Affected Scope:** `plan.md` lines 14, 47, 67, 146, 154–157
* **Action:** Remove the already-ratified Principle III guest-checkout amendment from Phase 4 (line 14), update line 67 from `not created here` to `# Phase 2 output (/speckit-tasks)`, and mark both rows in `Complexity Tracking` (lines 156–157) as **Resolved in Constitution `v2.2.0`**.

#### M-02: Add Missing Infrastructure & Config Files to `### Source Code` Tree
* **Affected Scope:** `plan.md` lines 70–148
* **Action:** Add `docker-compose.yml`, `backend/Dockerfile`, `frontend/Dockerfile`, `frontend/nginx.conf`, `frontend/eslint.config.js`, `backend/tests/conftest.py`, and `.env.example` to the Source Code map so `plan.md` matches `tasks.md` 1:1 across both servers of the two-server topology.

#### M-03: Standardize Domain Port Name (`ProductReader` → `CatalogProductReader`)
* **Affected Scope:** `plan.md` line 80
* **Action:** Rename `ProductReader` to `CatalogProductReader` in `backend/catalog/domain/` to match `tasks.md` (`T039`) and `research.md`.

#### M-04: Document Phase Numbering Mapping Between `plan.md` (Phases 0–4) and `tasks.md` (Phases 1–8)
* **Affected Scope:** `plan.md` lines 9–14, 67
* **Action:** Add a one-line mapping note clarifying that Audit Phases 0–4 map 1:1 to User Stories 1–5 / `tasks.md` Phases 3–7 (preceded by Setup/Foundational Phases 1–2 and followed by Phase 8 Verification).

#### M-05: Clarify 5 MB File Limit vs. 6 MB Nginx Multipart Envelope Against Constitution Principles I & III
* **Affected Scope:** `plan.md` lines 35, 45, 47, 135
* **Action:** Add a one-line clarification in `Constitution Check` (Principles I & III) noting that `client_max_body_size 6M` accommodates HTTP multipart framing for valid `<= 5.0 MB` files while Django enforces the strict `5,242,880`-byte ceiling before `.read()`.

#### M-06: Add Concise Phase 3 Deployment & Cutover Note (No Dual-Read Code)
* **Affected Scope:** `plan.md` lines 9–14, 132–143
* **Action:** Add a 3-bullet operational cutover note for breaking Phase 3 infra changes: (1) drain Celery auth queues before enabling Fernet task encryption (rejecting throwaway dual-read code per Stage 8), (2) pre-provision host-side PgBouncer SCRAM credentials before container restart, and (3) coordinate Compose restarts when enabling Redis `--requirepass` and `ADMIN_URL_PATH` changes.

#### M-07: Clarify Production Launch Security Gate (`SC-001`: Phases 0–3)
* **Affected Scope:** `plan.md` lines 9–14
* **Action:** State explicitly that while Phase 0 is the internal emergency-blocker milestone, Phases 0–3 collectively form the minimum staging/production launch security gate required by `spec.md` `SC-001` (closing 100% of Critical and High findings).

#### M-08: Specify Terminal `FAILED` Retry & Late-Webhook Behavior (No `PaymentAttempt` Model)
* **Affected Scope:** `plan.md` lines 13, 48, 89
* **Action:** Clarify that `Order.status = FAILED` remains terminal, payment retries create a fresh `PENDING` `Order` (rejecting a new `PaymentAttempt` table per Stage 8), and any late `PAID` webhook hitting a terminal `FAILED` order logs a high-severity `ApplicationErrorLog` alert for staff reconciliation.

#### M-09: Specify Out-of-Atomic Paymob Timeout & Orphaned `PENDING` Order Cleanup (No `Idempotency-Key` Subsystem)
* **Affected Scope:** `plan.md` lines 10, 33, 90
* **Action:** Specify that (1) if `PaymobGateway.create_intention()` fails or times out outside `transaction.atomic()`, the order is immediately marked `FAILED` in a short follow-up update before returning `502`/`503`, and (2) `reconcile_pending_orders` expires `PENDING` orders with `payment_intention_id IS NULL` past a short TTL without calling Paymob (rejecting a full `Idempotency-Key` subsystem per Stage 8).

#### M-10: Specify Minimal Cross-Domain CSRF Token Refresh on Login/Logout
* **Affected Scope:** `plan.md` lines 13, 46, 108
* **Action:** Specify that `frontend/src/api/client.ts` must clear/refetch its in-memory CSRF token on login/logout (since Django rotates CSRF tokens on `login()`), with an optional single guarded refetch-and-retry on `403` CSRF mismatch.

#### M-11: Fix Self-Containment Gaps (`userlist.txt`, 6 Existing Containers, Unlinked Project Artifacts)
* **Affected Scope:** `plan.md` lines 5, 29, 45–51, 58–67, 137–138, 146–147, 156–157
* **Action:** Briefly define `userlist.txt` as PgBouncer's credential file (and list it under `docker/pgbouncer/`), enumerate the 6 existing backend containers (`nginx`, `django`, `celery_worker`, `pgbouncer`, `postgres`, `redis`) before adding `celery_beat`, and link companion spec docs (`research.md`, `data-model.md`, `quickstart.md`, `contracts/api-contracts.md`, `tasks.md`) and `.specify/memory/constitution.md`.

---

### 🟢 Nits (6)

- **N-01 (Cross-Artifact Hygiene):** Update `quickstart.md` line 13 (`6-service` → `7-service backend stack`) and remove the stale `FR-016 [NEEDS CLARIFICATION]` note in `checklists/requirements.md` line 34.
- **N-02 (Middleware Consolidation):** Consolidate `request_id`, `client_ip`, and `actor_id` into a single immutable `ContextVar` in `backend/common/middleware.py` (reset in `finally`) for JSON logs, `ApplicationErrorLog`, `AuditLog`, and rate limiters.
- **N-03 (Acronym Expansion):** Expand domain/project acronyms on first use (`EGP`, `DR`, `SDD`, and brief context for "document vault").
- **N-04 (Python Version Precision):** Clarify line 18 `Python 3.12+ / 3.15.2` as `Python 3.15.2 (target runtime; 3.12+ local/CI compatible)`.
- **N-05 (`nginx.conf.template` Scope Note):** Optionally add `hardening/gzip/HTTP 1.1` to the inline comment on line 135.
- **N-06 (Summary Scannability & ID Consistency):** Optionally format the 5 phase bullets in `## Summary` as a compact table (linking to `quickstart.md` for exit gates rather than duplicating them) and keep finding/FR ID citations consistent.

---

## Traceability Matrix

| Action ID | Priority | Source Stage Findings | Stage 8 Triage |
| --- | --- | --- | --- |
| **M-01** | 🟡 Major | Stage 5 #7, Stage 7 #1, Stage 7 #5, Stage 9 #1 | Accepted |
| **M-02** | 🟡 Major | Stage 7 #3, Stage 9 #2 | Accepted |
| **M-03** | 🟡 Major | Stage 9 #3 | Accepted |
| **M-04** | 🟡 Major | Stage 7 #2, Stage 9 #4 | Accepted |
| **M-05** | 🟡 Major | Stage 5 #1, Stage 7 #4 | Accepted |
| **M-06** | 🟡 Major | Stage 5 #2, Stage 8 #3 | Simplified (operational cutover; dual-read rejected) |
| **M-07** | 🟡 Major | Stage 5 #3 | Accepted |
| **M-08** | 🟡 Major | Stage 5 #4, Stage 8 #1 | Simplified (new `Order` on retry; `PaymentAttempt` rejected) |
| **M-09** | 🟡 Major | Stage 5 #5, Stage 8 #2 | Simplified (mark `FAILED` + TTL expiry; `Idempotency-Key` rejected) |
| **M-10** | 🟡 Major | Stage 5 #6, Stage 8 #5 | Accepted (minimal) |
| **M-11** | 🟡 Major | Stage 6 #1, Stage 6 #2, Stage 6 #3 | Accepted |
| **N-01** | 🟢 Nit | Stage 5 #7, Stage 7 #5, Stage 9 #5 | Accepted |
| **N-02** | 🟢 Nit | Stage 5 #9 | Accepted |
| **N-03** | 🟢 Nit | Stage 6 #4 | Accepted |
| **N-04** | 🟢 Nit | Stage 7 #6 | Accepted |
| **N-05** | 🟢 Nit | Stage 7 #7 | Accepted |
| **N-06** | 🟢 Nit | Stage 5 #8, Stage 8 #4, Stage 9 #6, Stage 9 #7 | Simplified (link `quickstart.md`; no duplicate exit-gate table) |
