# Student — Full Lifecycle

## Stage 1: Registration & Email Verification
1. **Registration**: Visitor submits full name, email, and 12+ char password on `RegisterPage.tsx` (`POST /api/v1/auth/register/`). Server creates the `User` (Argon2id hash), auto-logs in the session, queues a 24-hour verification email, and redirects to `returnTo` or `/:lang/profile`.
2. **Unverified Standing**: `Header.tsx` displays `VerificationBanner`. Student can browse, view `/:lang/dashboard`, edit profile, and place orders, but `POST /api/v1/documents/` returns HTTP `403 email_not_verified`.
3. **Verification**: Opening `/:lang/verify-email?token=...` auto-submits `POST /api/v1/auth/verify-email/`, sets `is_email_verified=True`, and unlocks Document Vault uploads.

## Stage 2: Sign In & Cart Merge
1. Returning student signs in on `LoginPage.tsx` (`POST /api/v1/auth/login/`).
2. `LoginRateLimiter` enforces a 5-attempt / 15-minute Redis lockout on repeated failures.
3. On success, `LoginPage.tsx` merges any guest `localStorage` cart into the account cart and redirects to `sanitizeReturnTo(returnTo, lang)` (default `/:lang/dashboard`).

## Stage 3: Student Tracking Dashboard (`/:lang/dashboard`)
1. `StudentDashboardPage.tsx` fetches `GET /api/v1/student/dashboard/`.
2. Renders three live tracking sections:
   - **Admissions Milestones**: `Account Verified`, `Paid Order`, `Vault Complete`, and `Advisor Review` (`dossier_reviewed_at`).
   - **My Orders**: Order history with status, EGP total, invoice view, and payment retry links.
   - **Document Vault**: Required-document completeness (`0 / 4` — `Passport`, `High School Transcript`, `Language Certificate`, `University Admission`) with shortcut to `/:lang/profile`.

## Stage 4: Document Vault & Profile Management (`/:lang/profile`)
1. **Account Tab**: View email and join date; update phone number (`PATCH /api/v1/profile/`).
2. **Document Vault Tab**: Upload PDF/JPEG/PNG files (<= 5 MB, quota 10 docs) to PostgreSQL `bytea` (`POST /api/v1/documents/`), list (`GET /api/v1/documents/`), inline-preview with `Content-Security-Policy: sandbox; default-src 'none'` (`GET /api/v1/documents/:id/preview/`), download (`GET /api/v1/documents/:id/`), and delete (`DELETE /api/v1/documents/:id/`).
3. **Security Tab**: Change password (`POST /api/v1/profile/change-password/`, rotates session hash), request email change (`POST /api/v1/profile/change-email/` → `POST /api/v1/profile/confirm-email/`), or permanently delete account (`POST /api/v1/profile/delete/`).

## Stage 5: Checkout, Payment & Inquiries
1. **Checkout**: Authenticated student opens `/:lang/checkout`, completes the 2-step `CheckoutWizard`, and submits `POST /api/v1/checkout/`. Server recalculates prices from Postgres, creates an `Order` in `Pending_Payment`, initiates Paymob Intention, and renders `OrderConfirmationView`.
2. **Order Self-Service**: Student views `/:lang/orders/:orderNumber` (`GET /api/v1/orders/:orderNumber/`), retries payment (`POST /api/v1/orders/:orderNumber/pay/`), or cancels unpaid orders (`POST /api/v1/orders/:orderNumber/cancel/`).
3. **Contact & Partnerships**: Authenticated student can access `/:lang/contact` (`POST /api/v1/contact/`) and `/:lang/partnerships` (`POST /api/v1/leads/`), both rate-limited to 3 per 10 minutes per IP.

## Stage 6: Account Deletion
- Student confirms password on `Security` tab (`POST /api/v1/profile/delete/`). User record and vault documents are deleted, while `Order` records are preserved on the financial ledger with `user=NULL`.

---

## Edge Cases & Failure Paths

| Scenario | System Behavior |
|---|---|
| **Unverified student uploads document** | `POST /api/v1/documents/` returns HTTP `403` (`email_not_verified`). |
| **5 failed login attempts** | `LoginRateLimiter` returns HTTP `429` for 15 minutes (fails open if Redis is unreachable). |
| **Student accesses another student's order/document** | Backend returns uniform HTTP `404` to prevent ID enumeration. |
| **Student tries to cancel a `Paid` order** | Rejected by `OrderStateMachine`; paid orders require a Staff refund under Law 181/2018. |
| **Password reset completed** | `ResetPasswordView` invalidates all active sessions across devices. |
