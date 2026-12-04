# Student Role

A **Student** is an authenticated user (`is_staff=False`, `is_superuser=False`) with a registered account on the UniGerman Platform. Students can manage their profile, upload and preview verification documents in their encrypted PostgreSQL Document Vault, place and track course orders through Paymob, change their password or email, and delete their account while preserving paid order records.

## Role Boundaries

- **Identity**: Authenticated via session cookie + CSRF token (`/api/v1/auth/csrf`).
- **Sub-States**:
  - **Unverified Student** (`is_email_verified=False`): Can sign in, view/edit profile, request a fresh 24-hour verification email.
  - **Verified Student** (`is_email_verified=True`): Full student account standing.
- **Permissions**:
  - Full CRUD on own profile details, password, and email (with re-verification).
  - Upload, list, inline-preview, download, and permanently delete **own** documents in the Document Vault.
  - Place orders, view own order history/invoices, retry payment, and cancel own unpaid orders.
  - Self-service account deletion (password confirmation required; paid orders are retained on the platform ledger).
- **Restrictions**:
  - Cannot view or access another student's profile, documents, or orders.
  - Cannot refund a `Paid` order (staff-only under Egyptian Consumer Protection Law 181/2018).
  - Cannot access the Staff Admin Panel (`StaffOTPAdminSite`).

## Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> Registered_Unverified: POST /api/v1/auth/register
    Registered_Unverified --> Registered_Unverified: Resend verification email (24h link)
    Registered_Unverified --> Active_Verified: Opens 24h link (POST /api/v1/auth/verify-email)
    Active_Verified --> LockedOut: 5 failed sign-in attempts (15-min Redis lockout)
    LockedOut --> Active_Verified: Lockout expires & valid sign-in
    Active_Verified --> PasswordRecovery: Forgot password (30-min reset link)
    PasswordRecovery --> Active_Verified: Reset password (all devices signed out)
    Active_Verified --> PendingEmailChange: Requests email change (24h confirmation link)
    PendingEmailChange --> Active_Verified: Confirms new email address
    Active_Verified --> Deleted: Confirms password & deletes account (paid orders preserved)
    Deleted --> [*]
```

## Documents in This Folder

- [lifecycle.md](./lifecycle.md) — End-to-end Student lifecycle stages, transitions, edge cases, and failure paths.
- [operations.md](./operations.md) — Every Student operation with plain-language overview, Mermaid diagrams, technical traces, and Floorplan Answer Boards.
