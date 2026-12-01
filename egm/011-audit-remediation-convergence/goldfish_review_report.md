# Goldfish Annotated Review Report

**Status:** resolved  
**Target:** `specs/011-audit-remediation-convergence/plan.md` (`Lines 1-157`)

## Prioritized Findings & AI Suggestions

### [M-01] Stale Constitution `v2.2.0` Amendment & `tasks.md` Status [`egm-zoom-out`, `egm-structural`, `egm-implementation-readiness`] - Severity: Major
* **Affected Scope:** [Lines 14, 47, 67, 154-157](../../specs/011-audit-remediation-convergence/plan.md#L14) (`Summary`, `Documentation`, `Complexity Tracking`)
* **Discrepancy Description:** Line 14 places the formal Principle III Constitution amendment for guest checkout in Phase 4, line 67 marks `tasks.md` as `not created here`, and `Complexity Tracking` (lines 156–157) lists both the Principle III amendment and `celery_beat` as active exceptions—even though `.specify/memory/constitution.md` is already ratified at `v2.2.0` and `tasks.md` exists.
* **Rationale:** Governance amendments are pre-implementation prerequisites already completed in `v2.2.0` (`T001`), and stale status markers cause confusion during execution.
* ***AI Suggestion:*** `PROPOSE FIX`
* ***Justification:*** Verified directly against `constitution.md` (`v2.2.0`) and `tasks.md` (`T001` checked off).
* ***Proposed Edit:***
  * Location: Lines 14, 67, 156–157
  * Change: Remove `(including formal Principle III amendment for guest checkout)` from Phase 4 (line 14), update line 67 to `# Phase 2 output (/speckit-tasks)`, and mark both rows in `Complexity Tracking` as `(Resolved in Constitution v2.2.0)`.

### [M-02] Missing Infrastructure & Config Files in Source Code Map [`egm-design`, `egm-structural`, `egm-codebase-details`] - Severity: Major
* **Affected Scope:** [Lines 70-148](../../specs/011-audit-remediation-convergence/plan.md#L70-L148) (`### Source Code`)
* **Discrepancy Description:** `docker-compose.yml`, `backend/Dockerfile`, `frontend/Dockerfile`, `frontend/nginx.conf`, `frontend/eslint.config.js`, `backend/tests/conftest.py`, and `.env.example` are modified in `tasks.md` but omitted from `plan.md`'s Source Code tree.
* **Rationale:** The architectural file map should match `tasks.md` 1:1 across both servers of the two-server topology.
* ***AI Suggestion:*** `PROPOSE FIX`
* ***Justification:*** Verified against `tasks.md` (`T002`, `T003`, `T020`, `T022`, `T032`, `T038`, `T040`, `T043`).
* ***Proposed Edit:***
  * Location: `### Source Code` tree (lines 102–148)
  * Change: Add `backend/tests/conftest.py`, `backend/Dockerfile`, `frontend/nginx.conf`, `frontend/Dockerfile`, `frontend/eslint.config.js`, `docker-compose.yml`, and `.env.example` to the tree.

### [M-03] Domain Port Naming Drift (`ProductReader` vs `CatalogProductReader`) [`egm-codebase-details`] - Severity: Major
* **Affected Scope:** [Line 80](../../specs/011-audit-remediation-convergence/plan.md#L80) (`backend/catalog/domain/`)
* **Discrepancy Description:** `plan.md` line 80 names the new catalog domain port `ProductReader`, whereas `tasks.md` (`T039`) and `research.md` name it `CatalogProductReader`.
* **Rationale:** Standardizing the interface name prevents drift during Phase 4 implementation.
* ***AI Suggestion:*** `PROPOSE FIX`
* ***Justification:*** Confirmed in `tasks.md` (`T039`) and `research.md`.
* ***Proposed Edit:***
  * Location: Line 80
  * Change: Replace `ProductReader port (HIGH-18)` with `CatalogProductReader port (HIGH-18)`.

### [M-04] Undocumented Phase Numbering Offset Between `plan.md` and `tasks.md` [`egm-structural`, `egm-implementation-readiness`] - Severity: Major
* **Affected Scope:** [Lines 9-14](../../specs/011-audit-remediation-convergence/plan.md#L9-L14) (`## Summary`)
* **Discrepancy Description:** `plan.md` and `quickstart.md` use Remediation Phases 0–4, while `tasks.md` uses Phases 1–8 (Phases 3–7 = US1–US5 / Remediation Phases 0–4).
* **Rationale:** Without a mapping note, engineers can confuse `plan.md` Phase 1 with `tasks.md` Phase 1.
* ***AI Suggestion:*** `PROPOSE FIX`
* ***Justification:*** Valid cross-artifact navigation aid.
* ***Proposed Edit:***
  * Location: After line 14 (`## Summary`)
  * Change: Add a concise note: `*Execution Mapping*: Remediation Phases 0–4 map 1:1 to User Stories 1–5 (`tasks.md` Phases 3–7), preceded by Setup/Foundational (`tasks.md` Phases 1–2) and followed by Final Verification (`tasks.md` Phase 8). See [quickstart.md](./quickstart.md) for per-phase exit gates.`

### [M-05] Unreconciled 5 MB vs. 6 MB Nginx Upload Limit Nuance [`egm-zoom-out`, `egm-design`] - Severity: Major
* **Affected Scope:** [Lines 35, 45, 47](../../specs/011-audit-remediation-convergence/plan.md#L45) (`Constitution Check`)
* **Discrepancy Description:** `plan.md` sets Nginx `client_max_body_size 6M` while Constitution Principles I & III state Nginx and Django must reject uploads > 5 MB.
* **Rationale:** `6M` is needed for HTTP multipart framing of a valid 5.0 MB file while Django enforces the strict 5,242,880-byte ceiling before `.read()`. Documenting this prevents false-positive compliance rejections.
* ***AI Suggestion:*** `PROPOSE FIX`
* ***Justification:*** Accurate technical distinction worth recording explicitly in `Constitution Check`.
* ***Proposed Edit:***
  * Location: Line 45 (`Constitution Check`, Principle I)
  * Change: Clarify `5 MB bytea limit enforced before read in Django (with 6 MB Nginx client_max_body_size solely for HTTP multipart framing overhead)`.

### [M-06] Missing Operational Cutover Notes for Breaking Phase 3 Infra Changes [`egm-zoom-out`] - Severity: Major
* **Affected Scope:** [Lines 132-143](../../specs/011-audit-remediation-convergence/plan.md#L132-L143) (`Project Structure`)
* **Discrepancy Description:** Phase 3 introduces breaking infra changes (PgBouncer `scram-sha-256`, Redis `--requirepass`, Fernet-encrypted Celery auth tasks) and Phase 1 templates `ADMIN_URL_PATH` without cutover guidance.
* **Rationale:** Operational cutover steps (queue drain, pre-provisioned SCRAM creds, coordinated Compose restart) avoid outage without adding throwaway dual-read code.
* ***AI Suggestion:*** `PROPOSE FIX`
* ***Justification:*** Accepted in simplified operational form per Stage 8.
* ***Proposed Edit:***
  * Location: After `**Structure Decision**` (line 150)
  * Change: Add a 3-bullet `### Deployment & Cutover Notes` subsection covering Celery queue drain before Fernet encryption, pre-provisioning host-side PgBouncer SCRAM credentials, and coordinated Compose restarts for Redis `--requirepass` and `ADMIN_URL_PATH`.

### [M-07] Clarify Production Launch Security Gate (`SC-001`: Phases 0–3) [`egm-zoom-out`] - Severity: Major
* **Affected Scope:** [Lines 9-14](../../specs/011-audit-remediation-convergence/plan.md#L9-L14) (`## Summary`)
* **Discrepancy Description:** Phase 0 is framed as emergency blockers, while several High security items (`HIGH-03`, `HIGH-07`, `HIGH-08`) land in Phase 3, and `SC-001` requires 100% of Critical and High findings closed before launch.
* **Rationale:** Prevents misinterpreting Phase 0 alone as a production-ready security gate.
* ***AI Suggestion:*** `PROPOSE FIX`
* ***Justification:*** Directly aligns `plan.md` with `spec.md` `SC-001`.
* ***Proposed Edit:***
  * Location: Line 9 (`## Summary`)
  * Change: Append `(Phases 0–3 collectively form the minimum staging/production launch security gate per spec.md SC-001; Phase 4 delivers architectural convergence and hygiene.)`

### [M-08] Specify Terminal `FAILED` Retry & Late-Webhook Behavior [`egm-inventive-catalyst`, `egm-zoom-out`] - Severity: Major
* **Affected Scope:** [Line 48](../../specs/011-audit-remediation-convergence/plan.md#L48) (`Constitution Check`, Principle IV)
* **Discrepancy Description:** `plan.md` enforces terminal `FAILED` order state without specifying how retries work or how a late `PAID` webhook on a terminal `FAILED` order is handled.
* **Rationale:** Clarifying that retries create a fresh `PENDING` `Order` (no new `PaymentAttempt` table) and late `PAID` webhooks log a high-severity `ApplicationErrorLog` alert for staff reconciliation closes the gap simply.
* ***AI Suggestion:*** `PROPOSE FIX`
* ***Justification:*** Accepted in simplified form per Stage 8.
* ***Proposed Edit:***
  * Location: Line 48 (`Constitution Check`, Principle IV)
  * Change: Clarify `enforces terminal FAILED state machine (retries create a fresh PENDING order; late PAID webhooks on FAILED orders log a high-severity ApplicationErrorLog alert for staff reconciliation)`.

### [M-09] Specify Out-of-Atomic Paymob Timeout & Orphaned `PENDING` Order Cleanup [`egm-inventive-catalyst`, `egm-zoom-out`] - Severity: Major
* **Affected Scope:** [Line 33, Line 48](../../specs/011-audit-remediation-convergence/plan.md#L33) (`Performance Goals`, `Constitution Check`)
* **Discrepancy Description:** Moving `PaymobGateway.create_intention()` outside `transaction.atomic()` can leave `PENDING` orders with `payment_intention_id IS NULL` on timeout.
* **Rationale:** Marking the order `FAILED` on timeout and expiring `payment_intention_id IS NULL` orders in `reconcile_pending_orders` prevents orphaned orders without an `Idempotency-Key` subsystem.
* ***AI Suggestion:*** `PROPOSE FIX`
* ***Justification:*** Accepted in simplified form per Stage 8.
* ***Proposed Edit:***
  * Location: Line 33 (`Performance Goals`)
  * Change: Clarify `checkout external Paymob calls outside DB transactions with (3, 7) s timeouts (marking the order FAILED on timeout and expiring any payment_intention_id IS NULL orders in reconcile_pending_orders)`.

### [M-10] Specify Minimal Cross-Domain CSRF Token Refresh on Login/Logout [`egm-inventive-catalyst`, `egm-zoom-out`] - Severity: Major
* **Affected Scope:** [Line 108](../../specs/011-audit-remediation-convergence/plan.md#L108) (`frontend/src/api/client.ts`)
* **Discrepancy Description:** Django rotates the CSRF token on `login()`; an in-memory cached token in `client.ts` will cause `403` on the first authenticated mutation unless cleared/refetched.
* **Rationale:** Trivial 2-line prevention of a real cross-domain auth bug.
* ***AI Suggestion:*** `PROPOSE FIX`
* ***Justification:*** Essential correctness detail for `FR-030`.
* ***Proposed Edit:***
  * Location: Line 108
  * Change: Update comment to `# Cross-domain CSRF fallback (clear/refetch on login/logout + single 403 retry) & field error parser`.

### [M-11] Fix Self-Containment Gaps (`userlist.txt`, 6 Existing Containers, Unlinked Companion Docs) [`egm-comprehension`] - Severity: Major
* **Affected Scope:** [Lines 29, 49, 58-67, 137-138, 146](../../specs/011-audit-remediation-convergence/plan.md#L29)
* **Discrepancy Description:** `userlist.txt` is mentioned without definition/path, the "existing 6" backend containers are never enumerated, and companion docs (`research.md`, `data-model.md`, `quickstart.md`, `contracts/api-contracts.md`, `tasks.md`, `constitution.md`) are unlinked.
* **Rationale:** Comprehension gaps must be fixed so a fresh reader can follow the plan without guessing.
* ***AI Suggestion:*** `PROPOSE FIX`
* ***Justification:*** Directly resolves all Major Stage 6 comprehension findings.
* ***Proposed Edit:***
  * Location: Lines 29, 49, 58–67, 137–138, 146
  * Change: Enumerate the 7 backend containers on line 29 (`nginx`, `django`, `celery_worker`, `celery_beat`, `pgbouncer`, `postgres`, `redis`), clarify `docker/pgbouncer/userlist.txt` (PgBouncer credentials) on line 49 and in the tree, and add markdown links for companion docs.

---

### [N-01] Cross-Artifact Hygiene (`quickstart.md` & `checklists/requirements.md`) [`egm-codebase-details`, `egm-structural`] - Severity: Nit
* **Affected Scope:** External companion files (`quickstart.md` line 13, `checklists/requirements.md` line 34)
* **Discrepancy Description:** `quickstart.md` line 13 says `6-service backend stack` while listing 7 services, and `checklists/requirements.md` line 34 has a stale `FR-016 [NEEDS CLARIFICATION]` note.
* **Rationale:** Minor hygiene in companion files outside `TargetFile` (`plan.md`).
* ***AI Suggestion:*** `DECLINE`
* ***Justification:*** Outside `TargetFile` (`plan.md`); recorded for optional follow-up cleanup.

### [N-02] Consolidate Request Context into Single `ContextVar` in `common/middleware.py` [`egm-inventive-catalyst`] - Severity: Nit
* **Affected Scope:** [Line 94](../../specs/011-audit-remediation-convergence/plan.md#L94) (`backend/common/middleware.py`)
* **Discrepancy Description:** `request_id`, `client_ip`, and `actor_id` can share a single immutable `ContextVar` reset in `finally`.
* **Rationale:** Genuine simplification that unifies JSON logs, `ApplicationErrorLog`, `AuditLog`, and rate limiters.
* ***AI Suggestion:*** `PROPOSE FIX`
* ***Justification:*** Endorsed by Stage 8 as a clean simplification.
* ***Proposed Edit:***
  * Location: Line 94
  * Change: Update comment to `# NEW/UPDATED: Unified ContextVar middleware (request_id, client_ip, actor_id) (HIGH-18)`.

### [N-03] Expand Domain Acronyms on First Use (`EGP`, `DR`, `SDD`) [`egm-comprehension`] - Severity: Nit
* **Affected Scope:** [Lines 10, 14, 25](../../specs/011-audit-remediation-convergence/plan.md#L10)
* **Discrepancy Description:** `DR`, `SDD`, and `EGP` are used without inline expansion on first use.
* **Rationale:** Improves readability for fresh readers.
* ***AI Suggestion:*** `PROPOSE FIX`
* ***Justification:*** Low-cost clarity improvement.
* ***Proposed Edit:***
  * Location: Lines 10, 14, 25
  * Change: Expand to `Disaster Recovery (DR)`, `System Design Document (SDD)`, and `Egyptian Pound (EGP)` on first use.

### [N-04] Clarify Python Version Notation [`egm-style`, `egm-design`] - Severity: Nit
* **Affected Scope:** [Line 18](../../specs/011-audit-remediation-convergence/plan.md#L18) (`Technical Context`)
* **Discrepancy Description:** `Python 3.12+ / 3.15.2` is ambiguous about which is target vs. floor.
* **Rationale:** Aligns cleanly with `constitution.md` pinning `Python 3.15.2`.
* ***AI Suggestion:*** `PROPOSE FIX`
* ***Justification:*** One-line precision fix.
* ***Proposed Edit:***
  * Location: Line 18
  * Change: Replace `Python 3.12+ / 3.15.2` with `Python 3.15.2 (target runtime; 3.12+ local/CI compatible)`.

### [N-05] Add `hardening/gzip/HTTP 1.1` to `nginx.conf.template` Comment [`egm-style`] - Severity: Nit
* **Affected Scope:** [Line 135](../../specs/011-audit-remediation-convergence/plan.md#L135)
* **Discrepancy Description:** Inline comment omits `proxy_http_version 1.1`, `gzip on`, and `server_tokens off`.
* **Rationale:** Minor completeness improvement.
* ***AI Suggestion:*** `PROPOSE FIX`
* ***Justification:*** Trivial 3-word addition.
* ***Proposed Edit:***
  * Location: Line 135
  * Change: Append `, hardening/gzip/HTTP 1.1`.

### [N-06] Reformat `## Summary` Bullets into a Table & Harmonize ID Citations [`egm-style`] - Severity: Nit
* **Affected Scope:** [Lines 9-14](../../specs/011-audit-remediation-convergence/plan.md#L9-L14)
* **Discrepancy Description:** Phase bullets are dense and ID citation styles vary across sections.
* **Rationale:** Optional stylistic preference.
* ***AI Suggestion:*** `DECLINE`
* ***Justification:*** Current bullet format is standard for Speckit `plan.md` and M-04 already links `quickstart.md` for phase exit gates.
