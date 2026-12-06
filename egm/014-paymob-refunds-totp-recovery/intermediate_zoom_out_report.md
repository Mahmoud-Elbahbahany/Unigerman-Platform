# Stage 8: Intermediate Zoom Out Review Report

- **Target**: `specs/014-paymob-refunds-totp-recovery/plan.md` (Lines 1–108)
- **Inputs Synthesized**: Stage 5 (`zoom_out_report.md`), Stage 6 (`comprehension_report.md`), Stage 7 (`critic_report.md`)
- **Verdict**: **PASS with 1 Major architectural decision to lock down** (0 Blockers; no altitude drops into implementation weeds).

---

## Findings & Simplicity Synthesis

1. **Severity**: Major
   - **Affected Scope**: `Summary` (line 10), `Technical Context` (line 22), `Constitution Check` (line 35), `Project Structure` (lines 70–71)
   - **Simplicity Rationale**: Stages 5, 6, and 7 all converge on the same architectural gap: `expire_stale_refund_attempts` (a 1-minute Celery Beat job) is specified in `research.md` and `contracts/payment-gateway-refund.md` but omitted from `plan.md`. Crucially, three separate Stage 7 Design Critic Majors—Beat-vs-Phase-C race condition (#2), missing Beat config in `plan.md` (#3), and missing audit actor in background Beat (#5)—are all **self-inflicted complexity** caused by polling every minute for a rare worker-crash edge case (since normal Paymob calls are bounded by a `(3, 10)`s timeout).
   - **Decision Required**:
     - **Simpler path (if lazy expiry satisfies FR-004/FR-014)**: Drop the 1-minute Beat task and rely on inline timeout handling plus lazy expiry (`pending_since < now - 2m`) on admin read/retry. This removes the Beat schedule, eliminates Beat-vs-Phase-C races, and keeps the acting staff user in context.
     - **Autonomous path (if FR-004/FR-014 requires unattended expiry)**: Explicitly add `expire_stale_refund_attempts` and `backend/config/settings.py` to `plan.md`, and adopt the Stage 7 mitigations (`select_for_update(skip_locked=True)`, Phase C `Confirmed` precedence, and attributing audit entries to `record.refunded_by` / `record.reason`).

2. **Severity**: Nit (Keep Stage 7 Zero-Complexity Safety Mitigations)
   - **Affected Scope**: `Project Structure` (lines 64, 75) & supporting contracts/data-model
   - **Simplicity Rationale**: Two Stage 7 Design Critic fixes add **zero architectural complexity** and should be adopted in the design artifacts without bloating `plan.md` into pseudocode:
     - **Recovery code consumption** (Stage 7 #1): Use an atomic conditional `.filter(pk=matched.pk, is_used=False).update(...)` requiring `updated == 1` instead of `select_for_update()`—simpler and race-free.
     - **`inquire_transaction` guard** (Stage 7 #4): Require `amount_cents > 0` (or pass `expected_amount_cents`) so malformed `0 == 0` payloads cannot falsely mark an order `Refunded`.

3. **Severity**: Nit (Plan Hygiene & Minimalism)
   - **Affected Scope**: `Constitution Check` (line 36), `Project Structure` (lines 69, 82, 100), `Post-Design Constitution Check` (lines 102–104)
   - **Simplicity Rationale**:
     - In `backend/common/logging.py` (line 82), only `"recovery_code"` and `"backup_code"` need to be added to `SENSITIVE_KEYS` (`"token"` already substring-matches `"totp_token"`).
     - Add `inquire_transaction` to the `paymob.py` comment (line 69), include `orders/infrastructure/admin.py` in the source tree, clarify "DB error rows" / audit mechanism (Stage 6 Nits #2–#3), and fold `## Post-Design Constitution Check` into `## Constitution Check` (Stage 7 Structural Nit #2).
