# Student — Full Lifecycle

## Stage 1: Registration & Email Verification
1. **Sign-Up**: Student fills `RegisterPage.tsx` and submits `POST /api/v1/auth/register`.
2. **Account Creation**: `api.auth` validates account rules (`backend/authentication/domain/`), creates the `User` (`is_email_verified=False`, `is_staff=False`), and queues a Celery task (`backend/authentication/infrastructure/tasks.py`) to email a **24-hour single-use verification link**.
3. **Verification**: Student clicks the email link, landing on `VerifyEmailPage.tsx` which calls `POST /api/v1/auth/verify-email`. On success, `is_email_verified` becomes `True`.
4. **Resend**: If the 24-hour link expires, a signed-in unverified student can trigger `POST /api/v1/auth/resend-verification`.

## Stage 2: Authentication & Session Management
1. **CSRF Bootstrap**: Before submitting mutating forms, the frontend obtains a CSRF cookie/token from `GET /api/v1/auth/csrf`.
2. **Sign-In**: Student submits email and password on `LoginPage.tsx` (`POST /api/v1/auth/login`).
   - `rate_limiters.py` enforces a **15-minute Redis lockout after 5 failed attempts** (tracked by account and client IP).
3. **Session Hydration**: On page load, the frontend calls `GET /api/v1/auth/me` to hydrate `web.state`.
4. **Sign-Out**: Calling `POST /api/v1/auth/logout` ends the session and clears the session cookie.

## Stage 3: Profile & Document Vault Management
1. **Profile**: On `ProfilePage.tsx`, the student views and updates personal details (`GET`/`PATCH /api/v1/profile`).
2. **Document Vault**:
   - Student uploads verification documents (e.g., passport, transcripts, certificates) via `POST /api/v1/documents`.
   - `backend/authentication/infrastructure/validators.py` validates file bytes against size and MIME/file-type rules before storing binary `file_data` in PostgreSQL (`DocumentVaultRecord`).
   - Student can list (`GET /api/v1/documents`), preview inline (`GET /api/v1/documents/<uuid>/preview`), download (`GET /api/v1/documents/<uuid>`), or permanently delete (`DELETE /api/v1/documents/<uuid>`) their own documents.
   - Uploaded documents automatically appear in the student's **Admissions Dossier** for Staff Advisors in the admin panel.

## Stage 4: Course Enrollment & Payment
1. Student adds courses/services to cart and checks out via `CheckoutPage.tsx` (`POST /api/v1/checkout`).
2. Order is linked directly to `request.user` in Postgres (`Pending_Payment`).
3. Student pays on Paymob; Paymob sends a webhook to `POST /api/v1/webhooks/paymob` → order becomes `Paid` → Celery sends bilingual receipt email and notifies staff.
4. Student tracks orders on `OrderStatusPage.tsx`, retries payment (`POST /api/v1/orders/<orderNumber>/pay`), or cancels unpaid orders (`POST /api/v1/orders/<orderNumber>/cancel`).

## Stage 5: Account Security & Credential Changes
1. **Forgot / Reset Password**:
   - `ForgotPasswordPage.tsx` → `POST /api/v1/auth/forgot-password` sends a **30-minute reset link** via Celery.
   - `ResetPasswordPage.tsx` → `POST /api/v1/auth/reset-password` sets the new password and **invalidates/signs out all existing sessions across all devices**.
2. **Change Password (Signed-In)**: `POST /api/v1/profile/change-password` requires confirming the current password.
3. **Change Email (Signed-In)**:
   - `POST /api/v1/profile/change-email` (alias: `/request-email-change`) confirms the current password and emails a **24-hour confirmation link** to the new address.
   - `ConfirmEmailChangePage.tsx` → `POST /api/v1/profile/confirm-email` (alias: `/confirm-email-change`) switches the account email.

## Stage 6: Account Deletion
- Student confirms their password and calls `POST /api/v1/profile/delete` (alias: `/delete-account`).
- The account is deleted, while **paid order records are preserved** on the financial ledger for compliance and accounting.

---

## Edge Cases & Failure Paths

| Scenario | System Behavior |
|---|---|
| **5 failed login attempts** | Redis locks the account and/or IP for **15 minutes** (`429 Too Many Requests`). |
| **Expired verification or email-change token (>24h)** | Rejected; student must request a new link. |
| **Expired password reset token (>30m)** | Rejected; student must submit `/forgot-password` again. |
| **Invalid or oversized document upload** | `validators.py` inspects actual file bytes and rejects disallowed types or oversized files with `400 Bad Request`. |
| **Student tries to access another student's document UUID** | Scoped to `request.user`; returns `404` / `403`. |
| **Student tries to cancel a `Paid` order** | Rejected; paid orders require a Staff-processed full refund under Law 181/2018. |
| **Sensitive data in logs** | `backend/authentication/infrastructure/logging.py` scrubs passwords, tokens, and binary file bytes before writing logs. |
