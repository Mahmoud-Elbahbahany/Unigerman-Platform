# Student Role

A **Student** is an authenticated user (`is_staff=False`, `is_superuser=False`) with a registered account on the UniGerman Platform. Students have access to the **Student Tracking Dashboard** (`/:lang/dashboard`), their 3-tab **Profile & Document Vault** (`/:lang/profile`), authenticated **Checkout & Order Management**, and authenticated **Contact & Institutional Partnership** forms.

## Role Boundaries

- **Identity**: Cookie-based Django session authentication (`credentials: 'include'`, 14-day session age, `HttpOnly`, `SameSite=Lax`) + CSRF token (`GET /api/v1/auth/csrf/`). Zero JWTs in `localStorage`.
- **Sub-States**:
  - **Unverified Student** (`is_email_verified=False`): Can sign in, view `/:lang/dashboard`, edit profile, place orders, submit inquiries/leads, and request a fresh 24-hour verification email (`VerificationBanner` shown in header). **Blocked** from uploading new documents (`POST /api/v1/documents/` returns HTTP `403 email_not_verified`).
  - **Verified Student** (`is_email_verified=True`): Full student standing, including uploading documents to the PostgreSQL Document Vault (up to 10 documents, <= 5 MB each, PDF/JPEG/PNG).
- **Permissions**:
  - View **Student Tracking Dashboard** (`GET /api/v1/student/dashboard/`): 4 Admissions Milestones (`Account Verified`, `Paid Order`, `Vault Complete`, `Advisor Review`), Orders list, and Document Vault completeness summary (`0 / 4` required documents).
  - Full CRUD on own profile phone, password (12+ chars, Argon2id), email (with 24h confirmation), and self-service account deletion (preserves orders with `user=NULL`).
  - List, upload (when verified), inline-preview (CSP sandboxed), download, and delete **own** documents in the Document Vault.
  - Place orders (`POST /api/v1/checkout/`), view own order status (`GET /api/v1/orders/:orderNumber/`), retry payment (`POST /api/v1/orders/:orderNumber/pay/`), and cancel own `Pending_Payment` orders (`POST /api/v1/orders/:orderNumber/cancel/`).
  - Submit Contact inquiries (`POST /api/v1/contact/`) and Institutional Partnership leads (`POST /api/v1/leads/`), rate-limited to 3 per 10 minutes per IP.
- **Restrictions**:
  - Cannot view or access another student's profile, documents, or orders (uniform HTTP `404` on ownership mismatch).
  - Cannot refund a `Paid` order (staff-only under Egyptian Consumer Protection Law 181/2018).
  - Cannot access the Staff Admin Panel (`StaffOTPAdminSite`).

## Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> Registered_Unverified: POST /api/v1/auth/register/ (lands on /:lang/profile)
    Registered_Unverified --> Registered_Unverified: Resend verification email (24h link)
    Registered_Unverified --> Active_Verified: Opens 24h link (POST /api/v1/auth/verify-email/)
    Active_Verified --> DashboardActive: Signs in (merges cart, lands on /:lang/dashboard)
    DashboardActive --> VaultComplete: Uploads 4 required docs (Passport, Transcript, Language Cert, Admission)
    DashboardActive --> OrderPaid: Completes Paymob checkout & webhook confirms payment
    VaultComplete --> AdvisorReviewed: Staff Advisor reviews dossier (dossier_reviewed_at set)
    Active_Verified --> LockedOut: 5 failed sign-in attempts (15-min Redis lockout)
    LockedOut --> Active_Verified: Lockout expires & valid sign-in
    Active_Verified --> PasswordRecovery: Forgot password (30-min reset link)
    PasswordRecovery --> Active_Verified: Reset password (all sessions invalidated)
    Active_Verified --> PendingEmailChange: Requests email change (24h confirmation link)
    PendingEmailChange --> Active_Verified: Confirms new email address
    Active_Verified --> Deleted: Confirms password & deletes account (orders preserved with user=NULL)
    Deleted --> [*]
```

## Documents in This Folder

- [lifecycle.md](./lifecycle.md) — End-to-end Student lifecycle stages, transitions, edge cases, and failure paths.
- [operations.md](./operations.md) — Every Student operation with plain-language overview, technical traces, and API endpoints.
- [Drawbacks.md](./Drawbacks.md) — Verified browser and code-level drawbacks for the Student role.
