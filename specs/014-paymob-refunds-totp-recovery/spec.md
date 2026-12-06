# Feature Specification: End-to-End Payment Refunds, Customer Notifications & Staff 2FA Recovery

**Feature Branch**: `014-paymob-refunds-totp-recovery`

**Created**: 2026-12-05

**Status**: Draft

**Input**: User description: "Specify-12-paymob-refunds-notifications-and-totp-recovery.md — End-to-End Paymob Refunds, Customer Notifications & Staff TOTP Recovery"

## Clarifications

### Session 2026-12-05

- Q: When a payment gateway refund call is in flight or times out, how should the order and refund state be represented? → A: Keep the order in `Paid` status and track attempt status (`Pending`, `Confirmed`, `Failed`) on the Order Refund Record.
- Q: How should staff members who already have 2FA enabled before this release obtain their 8 backup recovery codes? → A: Only during new 2FA setup or after an emergency CLI reset (no separate regeneration page in v1).
- Q: What human-readable format should each of the 8 single-use backup recovery codes use? → A: 8 uppercase alphanumeric characters formatted as `XXXX-XXXX`, excluding ambiguous characters (`0`, `O`, `1`, `I`).
- Q: When a staff member signs in using a backup recovery code, should the portal notify them of how many unused recovery codes remain? → A: Yes — show a banner/notice after sign-in stating how many unused recovery codes remain.
- Q: Which order cancellations should trigger the automated bilingual cancellation email? → A: Staff-initiated order cancellations only.
- Q: When is a paid order allowed to become Refunded? → A: The gateway refund call’s own success response is enough. Store its refund reference and mark the order Refunded. A later notice must not refund again.
- Q: Who retries a timed-out or failed refund, and when does a Pending attempt become Failed? → A: Staff retries manually from the admin. If Pending has had no confirmation for 2 minutes, mark it Failed. No automatic second call to the gateway.
- Q: If a refund call times out, how should a later retry avoid paying the student twice? → A: Before calling refund again, ask the gateway if that payment was already refunded. If yes, store that reference and mark Confirmed. If the gateway cannot say, stay Failed and do not send a second refund.
- Q: How many refund records may one order have? → A: One refund record per order. It moves Pending, then Confirmed or Failed. A retry reuses that same Failed row.
- Q: Which staff cancellations send the cancellation email, and can staff cancel a paid order without a refund? → A: Staff can cancel only unpaid orders, and only those send the cancellation email. A paid order is refunded, and the student gets the refund email only.
- Q: Where does a staff member enter a backup recovery code? → A: After the password step, a separate “Use a backup code” action shows its own field instead of the authenticator-code field.
- Q: Should a failed refund be written to the audit log? → A: Audit both Confirmed refunds and terminal Failed attempts (decline or timeout), with no gateway secrets in the entry.
- Q: What must the student see in the app after a refund, besides email? → A: Email is the new notice. The order may already show Refunded, but this feature adds no refund amount, reason, or gateway reference on the student screen.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - End-to-End Payment Gateway Refund Execution (Priority: P1)

As a Staff Advisor processing a full refund for a paid order under Egyptian Consumer Protection Law 181/2018, I want the refund action to execute the actual refund through the payment gateway and record the gateway's refund reference identifier alongside the order's refund record and audit trail, so that the student's card or wallet is genuinely refunded and the platform's financial ledger stays synchronized with the payment provider.

**Why this priority**: Currently, staff refunds only update the internal ledger without returning funds through the payment provider, creating direct financial reconciliation risk and legal non-compliance under Consumer Protection Law 181/2018.

**Independent Test**: Can be fully tested by having a Staff Advisor initiate a full refund on a paid order and verifying that the payment gateway receives the refund request for the exact order amount, the order transitions to Refunded only when that call returns success with a refund reference, the reference is persisted on the single refund record, and an audit entry records who performed the refund and when. A timed-out call stays unrefunded until staff retries and the gateway lookup shows the payment was already refunded.

**Acceptance Scenarios**:

1. **Given** a paid order with a recorded payment transaction, **When** a Staff Advisor initiates a full refund with a stated reason, **Then** the system submits a full refund request to the payment gateway for the exact paid amount without blocking unrelated order operations, and on that call’s success response marks the order as Refunded, stores the gateway refund reference identifier on the single refund record, and records an audit entry.
2. **Given** a refund request where the payment gateway times out or returns a temporary server error, **When** two minutes pass without a success response, **Then** the single refund record is marked Failed, the order stays Paid, and no automatic second gateway call is made. **When** the Staff Advisor later retries, the system first asks the gateway whether that payment was already refunded; if it was, the existing reference is stored and the order becomes Refunded without a second refund call; if the gateway cannot say, the record stays Failed and no second refund is sent.
3. **Given** an order that has already been refunded, **When** a Staff Advisor attempts to refund it again, **Then** the system rejects the duplicate refund attempt and does not call the payment gateway.
4. **Given** an unpaid or cancelled order, **When** a Staff Advisor attempts to issue a refund, **Then** the system rejects the action because no settled payment exists to refund.

---

### User Story 2 - Automated Bilingual Refund and Cancellation Emails (Priority: P2)

As a Student whose order has been refunded or cancelled by Staff, I want to automatically receive an email in my preferred language (English or Arabic) containing my order number, the reason for the action, and—for refunds—the refunded amount in EGP and the payment gateway refund reference identifier, so that I have a clear, trustworthy confirmation of my order status and refund.

**Why this priority**: Students currently receive no automated communication when staff refunds or cancels their order, leading to confusion, support inquiries, and lack of transparent proof of refund.

**Independent Test**: Can be fully tested by having Staff refund a paid order and cancel another order for students with English and Arabic language preferences, and verifying that each student receives the corresponding localized email containing the required order and refund details without slowing down the staff action.

**Acceptance Scenarios**:

1. **Given** a student whose preferred language is English and whose paid order is refunded by Staff, **When** the refund is confirmed and recorded, **Then** the system automatically dispatches an English refund confirmation email containing the order number, exact refund amount in EGP, refund reason, and gateway refund reference identifier.
2. **Given** a student whose preferred language is Arabic and whose paid order is refunded by Staff, **When** the refund is confirmed and recorded, **Then** the system automatically dispatches an Arabic (right-to-left) refund confirmation email containing the order number, exact refund amount in EGP, refund reason, and gateway refund reference identifier.
3. **Given** a student whose unpaid order is cancelled by Staff, **When** the cancellation is recorded, **Then** the system automatically dispatches a localized (English or Arabic) cancellation notification email containing the order number and cancellation reason. A paid order is not cancelled; it is refunded and produces only the refund email.
4. **Given** a temporary email delivery failure when sending a refund or cancellation notification, **When** delivery fails, **Then** the refund or cancellation itself remains committed, the system retries delivery up to 3 times with backoff, and if all retries fail, records the failure for staff visibility.

---

### User Story 3 - Staff Two-Factor Backup Recovery Codes (Priority: P3)

As a Staff Advisor or Superuser enrolling in two-factor authentication (2FA), I want to be issued 8 single-use backup recovery codes that are shown to me once upon setup and stored securely, so that if I lose access to my authenticator device I can still sign in to the staff administration portal without requiring emergency command-line intervention.

**Why this priority**: Losing an authenticator device currently locks out staff and superusers until an administrator with server access runs a manual reset command, creating operational downtime.

**Independent Test**: Can be fully tested by enrolling a staff user in 2FA, recording the 8 displayed recovery codes, signing in using one of those codes in place of a time-based code, verifying that the same code cannot be reused, and verifying that repeated invalid recovery code attempts trigger the login rate limiter.

**Acceptance Scenarios**:

1. **Given** a Staff Advisor or Superuser completing 2FA enrollment, **When** enrollment succeeds, **Then** the system generates 8 unique single-use backup recovery codes, displays them once with a clear instruction to store them safely, and stores only irreversible protected representations so the plaintext codes cannot be viewed again.
2. **Given** a Staff Advisor or Superuser with active 2FA who has lost their authenticator device, **When** they enter their credentials, choose “Use a backup code”, and submit a valid unused backup recovery code in that separate field, **Then** they are authenticated into the staff administration portal and that recovery code is immediately marked as used and cannot be reused.
3. **Given** a Staff Advisor or Superuser entering an already-used or invalid backup recovery code, **When** they submit the staff sign-in form, **Then** sign-in is rejected and the failed attempt counts toward the 5-attempt per 15-minute lockout limit.
4. **Given** a Staff Advisor or Superuser whose 2FA device is reset via the emergency administrative reset tool, **When** the reset completes, **Then** all previously issued backup recovery codes for that account are immediately invalidated.

---

### Edge Cases

- **Gateway confirms refund, but local persistence fails**: If the payment gateway succeeds in refunding the transaction and a transient local error occurs before the refund record is saved, a later staff retry must ask the gateway whether that payment was already refunded and, if so, store that reference and mark the single record Confirmed without submitting a second refund.
- **Pending attempt with no response**: A refund record that is still Pending 2 minutes after the gateway call started, with no success response, becomes Failed. The order stays Paid. Nothing calls the gateway again until a staff member retries.
- **Gateway cannot say whether a payment was refunded**: The refund record stays Failed and the system does not submit another refund.
- **A later gateway notice after success**: Once the refund call’s success response has marked the order Refunded, a later notice must not start another refund.
- **Concurrent refund attempts by two staff members**: If two staff members submit a full refund for the same paid order simultaneously, only one refund request may proceed to the payment gateway; the second must be rejected cleanly without double-refunding. The order has only one refund record.
- **Payment gateway declines refund (e.g., already refunded externally or outside provider window)**: The order must remain in its prior `Paid` state, no `Refunded` record is finalized, and the staff member receives a clear, actionable error message.
- **Student language preference missing or unrecognized**: When a student has no recorded language preference, the notification email defaults to English.
- **Email provider quota or billing limit**: Consistent with platform cost-control rules, if sending transactional email would exceed a free-tier limit, delivery is deferred rather than incurring charges, without blocking the refund or cancellation.
- **Staff member exhausts all 8 recovery codes**: Once all 8 codes are consumed, no recovery codes remain valid; the staff member must either use their authenticator device or request an emergency administrative 2FA reset (which triggers fresh 2FA setup and a new set of 8 codes).
- **Recovery code formatting variations**: Staff entering a recovery code with extra leading/trailing whitespace or different letter casing (if alphanumeric) should be handled consistently without leaking whether a code was valid or already used in error messages.
- **Sensitive data in logs**: Neither plaintext backup recovery codes nor payment gateway secrets may ever appear in application logs or stored error records.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The payment gateway abstraction MUST support full refund execution for a settled payment transaction, accepting the original payment transaction identifier and exact refund amount, and returning the payment gateway's refund reference identifier.
- **FR-002**: When a Staff Advisor initiates a full refund of a `Paid` order, the system MUST invoke the payment gateway refund capability without holding long-running database locks during the external network call.
- **FR-003**: The system MUST keep the order in `Paid` status while a refund attempt is Pending or Failed. Each order has exactly one Order Refund Record, whose status moves from `Pending` to `Confirmed` or `Failed`. The order becomes `Refunded` only when the gateway refund call’s own success response returns a refund reference identifier. That reference is stored on the same record. A later gateway notice MUST NOT start another refund. A Confirmed refund records an audit entry with the acting staff member, timestamp, and reason.
- **FR-004**: Staff retries a Failed refund manually from the administration portal. There is no automatic second call to the gateway. A record still `Pending` two minutes after the call started, with no success response, MUST be marked `Failed` and the order MUST stay `Paid`. On retry the system MUST reuse that same Failed record and MUST first ask the gateway whether the payment was already refunded. If it was, the system stores that reference, marks the record `Confirmed`, and moves the order to `Refunded` without a second refund call. If the gateway cannot say, the record stays `Failed` and no second refund is sent.
- **FR-005**: The system MUST reject refund attempts on orders that are not in `Paid` status (including already `Refunded`, `Pending`, or `Cancelled` orders) and prevent a second refund submission for the same order while its single refund record is `Pending` or `Confirmed`.
- **FR-006**: When Staff records a confirmed full refund, the system MUST automatically schedule a localized refund confirmation email (English or Arabic, matching the student's last chosen language, defaulting to English) containing the order number, exact refund amount in EGP, refund reason, and gateway refund reference identifier. This feature MUST NOT add refund amount, reason, or gateway reference fields to the student order screen.
- **FR-007**: Staff MUST be able to cancel only unpaid orders. When Staff cancels an unpaid order, the system MUST automatically schedule a localized cancellation notification email (English or Arabic, matching the student's last chosen language, defaulting to English) containing the order number and cancellation reason. A paid order is refunded and produces only the refund email.
- **FR-008**: Refund and cancellation emails MUST be dispatched asynchronously after the order status change is committed, with up to 3 automatic retries with backoff on transient delivery failure and error recording if all retries fail.
- **FR-009**: During Staff or Superuser 2FA enrollment (including re-enrollment after an emergency administrative reset), the system MUST generate 8 unique single-use backup recovery codes formatted as `XXXX-XXXX` (8 uppercase alphanumeric characters excluding ambiguous characters `0`, `O`, `1`, and `I`), display them once to the user, and store only irreversibly hashed representations. No separate self-service regeneration page is included in v1.
- **FR-010**: After the password step, the staff sign-in flow MUST offer a separate “Use a backup code” action that shows its own field instead of the authenticator-code field. A valid unused backup recovery code authenticates the staff account, is invalidated immediately, and is followed by a post-login notice stating how many unused recovery codes remain.
- **FR-011**: Failed backup recovery code attempts MUST be governed by the same rate limit as staff login and 2FA verification (maximum 5 failed attempts per account per 15 minutes).
- **FR-012**: Running the emergency administrative 2FA device reset for a staff user MUST immediately invalidate all existing backup recovery codes for that user.
- **FR-013**: Plaintext backup recovery codes MUST never be written to application logs, audit logs, or stored error records.
- **FR-014**: A terminal Failed refund (gateway decline, or Pending aged to Failed after 2 minutes) MUST be written to the audit log with the acting staff member, timestamp, reason, and a non-sensitive outcome. Gateway secrets MUST NOT appear in that entry.

### Key Entities

- **Order Refund Record**: Exactly one record per order. It captures the associated order, attempt status (`Pending`, `Confirmed`, or `Failed`), exact refunded amount in EGP, reason, acting staff member, timestamp, and the payment gateway's refund reference identifier once confirmed. A retry updates this same row.
- **Audit Log Entry**: Immutable administrative accountability record capturing the acting staff user, action type (confirmed refund, failed refund, cancellation, or 2FA reset), target entity, timestamp, and non-sensitive context.
- **Customer Notification Email**: Localized transactional message (English or Arabic) sent to a student upon staff-initiated refund or cancellation, linked to the order and carrying order number, reason, and (for refunds) amount in EGP and gateway refund reference identifier.
- **Staff 2FA Recovery Code**: A single-use backup credential belonging to a staff or superuser account, stored only as a one-way cryptographic hash alongside its creation timestamp and consumed/invalidated status.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of orders in `Refunded` status have a corresponding verified refund record containing a non-empty payment gateway refund reference identifier and a matching audit log entry.
- **SC-002**: 0% of staff retries or concurrent refund attempts result in a second gateway refund. An order is `Refunded` only after the refund call’s success response, or after a retry lookup shows the gateway already refunded that payment. Every such order has exactly one refund record.
- **SC-003**: 100% of staff-initiated refunds and cancellations trigger a localized (English or Arabic) student notification email within 1 minute of confirmation under normal email provider operation.
- **SC-004**: Staff members who lose their authenticator device can regain access to the staff administration portal using a backup recovery code in under 2 minutes without requiring command-line or server administrator intervention.
- **SC-005**: 100% of consumed recovery codes and 100% of recovery codes belonging to reset accounts are rejected on any subsequent sign-in attempt, and 0 plaintext recovery codes appear in application logs or error records.

## Assumptions

- Refunds in scope are **full refunds** of `Paid` orders initiated exclusively by Staff in the staff administration portal; partial refunds and student self-service refunds remain out of scope (per Platform Constitution Principle IV). Confirmation is the refund call’s own success response. Staff retries are manual. The student notice is email only.
- Staff may cancel only unpaid orders, and only those cancellations send the cancellation email. Student-initiated cancellations of unpaid orders are outside this feature's scope unless already handled separately. Paid orders are refunded rather than cancelled.
- The existing transactional email delivery path and free-tier cost-control policy (deferring rather than incurring charges) apply to the new refund and cancellation emails.
- The existing emergency command-line 2FA reset procedure remains available as a last-resort fallback when a staff member loses both their authenticator device and all 8 backup recovery codes.
- Recovery code regeneration (generating a fresh set of 8 codes without resetting the authenticator device) is out of scope for this iteration; re-enrolling after an emergency reset issues a fresh set of 8 codes.
