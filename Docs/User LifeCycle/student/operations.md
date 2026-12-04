# Student — Operations Reference

Each operation includes a **plain-language summary**, **technical trace**, and **Floorplan Answer Board** referencing `floorplan/architecture.json` and `floorplan/descriptions/*.json`.

---

## 1. Register, Verify Email, and Sign In

### Plain-Language Summary
A new student creates an account, receives a 24-hour verification email sent in the background, confirms their email address, and signs in. After five wrong password tries, sign-in locks for 15 minutes.

```mermaid
sequenceDiagram
    actor Student
    participant Web as RegisterPage / LoginPage
    participant API as api.auth
    participant Redis
    participant DB as Postgres
    participant Workers as Celery Workers

    Student->>Web: Submits registration form
    Web->>API: POST /api/v1/auth/register
    API->>DB: Create User (is_email_verified=False)
    API->>Workers: Queue 24h verification email
    API-->>Web: 201 Created
    Student->>Web: Opens verification link (VerifyEmailPage)
    Web->>API: POST /api/v1/auth/verify-email
    API->>DB: Mark is_email_verified=True
    Student->>Web: Signs in (LoginPage)
    Web->>API: POST /api/v1/auth/login
    API->>Redis: Check/update 5-attempt lockout counter
    API->>DB: Verify credentials & create session
    API-->>Web: 200 OK (session cookie)
```

### Floorplan Answer Board
| Card `ref` | Why it is on the board |
|---|---|
| `web.account` | Renders registration, sign-in, and verification forms. |
| `ANY /api/v1/auth/csrf` | Issues the form security cookie/token. |
| `ANY /api/v1/auth/register` | Creates the student account and queues the 24-hour verification email. |
| `ANY /api/v1/auth/verify-email` | Validates the 24-hour pass and marks the email verified. |
| `ANY /api/v1/auth/resend-verification` | Re-sends a fresh 24-hour verification link for unverified students. |
| `ANY /api/v1/auth/login` | Authenticates the student and enforces the 15-minute lockout after 5 failures. |
| `ANY /api/v1/auth/me` | Returns the currently signed-in student's details. |
| `ANY /api/v1/auth/logout` | Ends the session and clears the sign-in cookie. |
| `workers` | Sends verification and welcome emails in the background. |

**Walkthrough**: `web.account` → `web.server_calls` (`authApi.ts`) → `api.auth` → `postgres` + `redis` → `workers`.

---

## 2. Password Recovery & Profile Security (Password / Email / Delete)

### Plain-Language Summary
Students can recover a forgotten password using a 30-minute email link (which signs out all active devices), change their password or email address after confirming their current password, or delete their account while keeping paid order history intact.

### Floorplan Answer Board
| Card `ref` | Why it is on the board |
|---|---|
| `frontend/src/pages/auth/ForgotPasswordPage.tsx` | Requests a 30-minute password reset link. |
| `frontend/src/pages/ResetPasswordPage.tsx` | Sets a new password from the recovery link. |
| `frontend/src/pages/ProfilePage.tsx` | Manages profile edits, password change, email change, and account deletion. |
| `frontend/src/pages/ConfirmEmailChangePage.tsx` | Completes an email switch from the 24-hour confirmation link. |
| `ANY /api/v1/auth/forgot-password` | Queues a 30-minute password reset email. |
| `ANY /api/v1/auth/reset-password` | Updates the password and revokes all existing sessions. |
| `ANY /api/v1/profile` | Reads or updates student profile fields. |
| `ANY /api/v1/profile/change-password` | Updates password after verifying current password. |
| `ANY /api/v1/profile/change-email` | Sends a 24-hour confirmation link to the new email (alias: `/request-email-change`). |
| `ANY /api/v1/profile/confirm-email` | Switches the account to the new email (alias: `/confirm-email-change`). |
| `ANY /api/v1/profile/delete` | Deletes the account while preserving paid orders (alias: `/delete-account`). |

**Walkthrough**: `ProfilePage.tsx` / `ForgotPasswordPage.tsx` → `web.server_calls` (`authApi.ts`) → `api.auth` → `postgres` + `redis` → `workers`.

---

## 3. Document Vault (Upload, Preview, Download, Delete)

### Plain-Language Summary
Signed-in students upload verification documents (such as transcripts or IDs) into their personal Document Vault. The server checks the actual file bytes for allowed types and size limits before storing them in Postgres, and lets the student preview, download, or permanently delete their own files.

```mermaid
sequenceDiagram
    actor Student
    participant Web as ProfilePage (Document Vault)
    participant API as api.auth (views.py + validators.py)
    participant DB as Postgres (DocumentVaultRecord)

    Student->>Web: Selects file & document type
    Web->>API: POST /api/v1/documents
    API->>API: Validate file bytes (size & MIME type)
    API->>DB: Store binary file_data linked to user
    API-->>Web: 201 Created (document metadata + UUID)
    Student->>Web: Clicks Preview / Download / Delete
    Web->>API: GET /preview | GET /<uuid> | DELETE /<uuid>
    API->>DB: Verify ownership (user=request.user) & execute
    API-->>Web: Streamed file or 204 No Content
```

### Floorplan Answer Board
| Card `ref` | Why it is on the board |
|---|---|
| `frontend/src/pages/ProfilePage.tsx` | Hosts the student Document Vault UI. |
| `frontend/src/services/documentApi.ts` | Sends document list, upload, preview, download, and delete requests. |
| `ANY /api/v1/documents` | Lists own documents or validates and stores a newly uploaded document. |
| `ANY /api/v1/documents/<uuid:document_id>` | Downloads or permanently deletes a single owned document. |
| `ANY /api/v1/documents/<uuid:document_id>/preview` | Streams an owned document for inline browser preview. |
| `api.auth.infra` | Runs byte-level validation (`validators.py`) and stores binary records in Postgres. |

**Walkthrough**: `ProfilePage.tsx` → `documentApi.ts` → `ANY /api/v1/documents*` → `api.auth.infra` → `postgres`.

---

## 4. Authenticated Course Checkout & Order Management

### Plain-Language Summary
Signed-in students place orders from their cart, pay online through Paymob, and manage their own orders directly from their account without needing a temporary guest token.

### Floorplan Answer Board
| Card `ref` | Why it is on the board |
|---|---|
| `frontend/src/pages/CheckoutPage.tsx` | Submits the student's cart and billing details. |
| `frontend/src/pages/OrderStatusPage.tsx` | Displays order status, payment retry, and unpaid cancellation. |
| `ANY /api/v1/checkout` | Creates a server-priced order linked to `request.user` and starts Paymob. |
| `ANY /api/v1/orders/<str:orderNumber>` | Returns the full invoice and status for the owning student. |
| `ANY /api/v1/orders/<str:orderNumber>/pay` | Refreshes or returns the Paymob payment link for unpaid orders. |
| `ANY /api/v1/orders/<str:orderNumber>/cancel` | Cancels an unpaid (`Pending_Payment`) order. |
| `paymob` | Processes payment and calls `ANY /api/v1/webhooks/paymob`. |
| `workers` | Emails the itemized receipt and alerts intake staff. |

**Walkthrough**: `CheckoutPage.tsx` → `orderService.ts` → `api.orders` → `paymob` → `ANY /api/v1/webhooks/paymob` → `api.orders` → `postgres` + `redis` → `workers`.
