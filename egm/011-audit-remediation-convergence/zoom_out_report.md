# Initial Zoom Out Review Report (Stage 5)

**Target:** `/run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance Projects/unigerman-Platform/specs/011-audit-remediation-convergence/plan.md` (`Lines 1-157`)
**Severity Breakdown:** 0 🔴 Blocker | 7 🟡 Major | 2 🟢 Nit

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-zoom-out` | completed |
| `egm-inventive-catalyst` | completed |

## Prioritized Findings (Blockers -> Major -> Nits)

### 1. Constitution Principle I/III Wording Conflict on 6 MB Nginx Upload Limit - Severity: Major
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** `Lines 35, 45, 47, 152-157` (`Constraints`, `Constitution Check`, `Complexity Tracking`)
* **Discrepancy Description**: `plan.md` specifies a `6 MB Nginx multipart envelope` (`client_max_body_size 6M`) while enforcing a `5 MB` file payload limit in Django, and marks Constitution Principles I and III as `PASS`. However, `.specify/memory/constitution.md` (Principle I, line 17; Principle III, line 29) literally mandates: *"Nginx and Django MUST reject any single upload larger than 5 MB"* and *"The backend server Nginx MUST enforce the 5 MB upload limit."* This variance is not recorded in `Complexity Tracking` or reconciled in the Constitution.
* **Rationale & Recommendation**: Raising Nginx to `6M` is technically required so a valid 5.0 MB file plus HTTP multipart framing is not rejected with `413`. Either document this explicitly in `Complexity Tracking` as a clarifying interpretation (6 MB HTTP multipart envelope for a 5 MB file payload) or include a `PATCH` clarification in `constitution.md` so automated/manual compliance audits do not flag `nginx.conf` as a constitutional violation.

### 2. Missing Live-System Rollout & Cutover Strategy for Breaking Infra Changes - Severity: Major
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** `Lines 9-14, 132-143` (`Summary`, `Project Structure`)
* **Discrepancy Description**: `plan.md` schedules several breaking runtime/infrastructure transitions without defining a cutover or rollback sequence:
  1. **PgBouncer `scram-sha-256` & untracking `userlist.txt` (Phase 3)**: Requires provisioning host-side SCRAM credentials before container restart or the DB pool fails to boot.
  2. **Redis `--requirepass` (Phase 3)**: Enabling Redis auth without coordinated rollout across Django, Celery Worker, and Celery Beat will trigger the new fail-closed `503` rate-limiter path on all auth/2FA endpoints.
  3. **Fernet-encrypted Celery auth task payloads (Phase 3)**: In-flight plaintext tasks queued in Redis before deploy will fail if workers only accept Fernet-encrypted payloads.
  4. **Dynamic `ADMIN_URL_PATH` templating (Phase 1)**: Changing the admin path requires synchronized operator/VPN allowlist updates.
* **Rationale & Recommendation**: Add a concise **Deployment & Cutover Notes** section to `plan.md` specifying pre-deploy secret provisioning, Celery queue drain (or temporary dual-read fallback for auth tasks), and coordinated Compose restarts for Redis/PgBouncer changes.

### 3. Phase 0 ("Emergency Blockers") vs. Phase 3 Security Dependency Inversion - Severity: Major
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** `Lines 9-14` (`Summary`)
* **Discrepancy Description**: Phase 0 is framed as closing emergency security blockers (and `tasks.md` marks US1/Phase 0 as the MVP gate), yet `HIGH-03` (DRF `ScopedRateThrottle` on auth/2FA), `HIGH-07` (`DJANGO_SECRET_KEY`/`POSTGRES_PASSWORD` fail-fast), `HIGH-08` (Redis `--requirepass`), and `MED-01` (`DEFAULT_PERMISSION_CLASSES = [IsAuthenticated]`) are deferred to Phase 3. Meanwhile, `spec.md` `SC-001` requires 100% of Critical **and** High findings closed before staging/production launch.
* **Rationale & Recommendation**: Clarify in `plan.md` that Phases 0–3 collectively form the **minimum production-launch security gate** (per `SC-001`) while Phase 0 is an internal milestone, OR pull `DJANGO_SECRET_KEY`/`POSTGRES_PASSWORD` fail-fast into Phase 0 alongside `BACKEND_URL` fail-fast so all startup secret checks land together.

### 4. Terminal `FAILED` Order State vs. Payment Retry & Out-of-Order Webhooks - Severity: Major
* **Reviewer Lens:** `egm-inventive-catalyst`
* **Affected Scope:** `Lines 13, 48, 89` (`Summary`, `Constitution Check`, `Project Structure`)
* **Discrepancy Description**: `plan.md` enforces `Order.status = FAILED` as strictly terminal (`no direct FAILED -> PAID transition`), while also supporting payment retries (`OrderStatusPage` POST retry) and asynchronous Paymob webhooks. Two gaps emerge:
  1. If a student's first card attempt fails (marking `Order` as `FAILED`) and a late/out-of-order `PAID` webhook arrives for a subsequent capture, `OrderStateMachine` rejects it ("logged as anomaly, `FAILED` stays terminal"), leaving a paid customer unfulfilled with no defined recovery workflow.
  2. `research.md` notes retries must "create a new pending attempt/order," but neither `data-model.md` nor `contracts/api-contracts.md` defines a `PaymentAttempt` entity or the retry endpoint contract (`POST /api/v1/orders/<order_number>/retry/`).
* **Rationale & Recommendation**: Explicitly specify in `plan.md` (and sync to `data-model.md` / `api-contracts.md`) how payment retry works—either creating a new `Order` cloned from the `FAILED` order or introducing a `PaymentAttempt` model while keeping `Order` in `PENDING` until `PAID`/`CANCELLED`/`EXPIRED`—and define the staff alert/reconciliation path when a `PAID` webhook hits a terminal `FAILED` order.

### 5. Out-of-Atomic `PaymobGateway.create_intention()` Orphaned `PENDING` Orders - Severity: Major
* **Reviewer Lens:** `egm-inventive-catalyst`
* **Affected Scope:** `Lines 10, 33, 90` (`Summary`, `Performance Goals`, `Project Structure`)
* **Discrepancy Description**: Moving `PaymobGateway.create_intention()` outside `transaction.atomic()` fixes DB connection starvation (`CRIT-06`), but introduces a partial-failure state: `Order` is committed as `PENDING` with `payment_intention_id = NULL`. If Paymob times out at `(3, 7)` s and the student retries checkout, duplicate `PENDING` orders are created, and `reconcile_pending_orders` has no `payment_intention_id` for the orphaned order.
* **Rationale & Recommendation**: Add an idempotency mechanism (e.g., `Idempotency-Key` header or short-window cart deduplication) on `POST /api/v1/orders/` so retries resume/reuse an uninitialized `PENDING` order, and explicitly handle `payment_intention_id IS NULL` in `reconcile_pending_orders` (expiring cleanly without futile Paymob API calls).

### 6. In-Memory Cross-Domain CSRF Token Staleness After Login/Logout Rotation - Severity: Major
* **Reviewer Lens:** `egm-inventive-catalyst`
* **Affected Scope:** `Lines 13, 46, 108` (`Summary`, `Constitution Check`, `Project Structure`)
* **Discrepancy Description**: `plan.md` introduces `GET /api/v1/auth/csrf/` with in-memory caching in `frontend/src/api/client.ts` for cross-domain deployments (`FR-030`). Django automatically rotates the CSRF token on login (`django.contrib.auth.login()`). If `client.ts` retains the pre-login cached token in memory, the first authenticated mutating request after login (e.g., profile update, checkout, document upload) will fail with `403 CSRF verification failed`.
* **Rationale & Recommendation**: Specify that `client.ts` must clear/refetch its in-memory CSRF token on login/logout and perform a single automatic token refresh + retry on `403` CSRF mismatch.

### 7. Cross-Artifact Status Drift in `plan.md` (Constitution v2.2.0 & `tasks.md`) - Severity: Major
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** `Lines 14, 47, 67` (`Summary`, `Constitution Check`, `Documentation`)
* **Discrepancy Description**: `plan.md` contains internal and cross-artifact status contradictions:
  - Line 14 schedules the Principle III guest-checkout amendment in **Phase 4**, whereas line 47 reports it as already `PASS (v2.2.0)` ("formally ratified") and `tasks.md` `T001` already marks it `[x]` complete in Phase 1.
  - Line 67 lists `tasks.md` as `not created here`, though `tasks.md` exists and is populated.
  - (Context drift noted in `quickstart.md` line 13: still says `6-service backend stack` while listing 7 services.)
* **Rationale & Recommendation**: Update `plan.md` lines 14 and 67 to reflect that Constitution `v2.2.0` is already ratified and `tasks.md` is generated, and align `quickstart.md` line 13 to `7-service backend stack`.

### 8. Missing Phase Exit Gates & Rollback Criteria Summary in `plan.md` - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** `Lines 27-37` (`Technical Context`)
* **Discrepancy Description**: `plan.md` describes the 5 phases and testing tools, but delegates all phase-exit verification gates exclusively to `quickstart.md` and omits rollback criteria per phase.
* **Rationale & Recommendation**: Add a compact 5-row **Phase Exit & Rollback Gate** table referencing `quickstart.md` so `plan.md` serves as a self-contained execution contract.

### 9. Consolidation Opportunity: Single `RequestContextMiddleware` for IP, `X-Request-ID`, and `AuditLog` - Severity: Nit
* **Reviewer Lens:** `egm-inventive-catalyst`
* **Affected Scope:** `Lines 93-95` (`Project Structure` — `backend/common/`)
* **Discrepancy Description**: `plan.md` introduces `common/ip.py`, `common/middleware.py` (`X-Request-ID`), and migrates `AuditLog` to `contextvars.ContextVar` across separate touchpoints.
* **Rationale & Recommendation**: Populate a single immutable `ContextVar` (`request_id`, `client_ip`, `actor_id`) in `common/middleware.py` and reset it in `finally`, giving structured JSON logs, `ApplicationErrorLog`, `AuditLog`, and rate limiters one unified, leak-free source of request context.
