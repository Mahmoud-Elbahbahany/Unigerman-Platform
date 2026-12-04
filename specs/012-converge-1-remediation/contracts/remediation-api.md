# Interface Contracts: Converge 1 Stability, Security & UX Remediation

**Feature**: `012-converge-1-remediation` | **Date**: 2026-12-04

## 1. Document Vault Upload Contract (`FR-001`, `FR-002`)

### `POST /api/v1/documents/`
- **Authentication**: Required (Django session cookie + CSRF token)
- **Concurrency & Preconditions**:
  1. Authenticated student MUST have `is_email_verified == True`.
  2. File MIME type MUST be `image/jpeg`, `image/png`, or `application/pdf`.
  3. Single file size MUST be `<= 5,242,880` bytes (5 MB).
  4. Inside `transaction.atomic()` after `select_for_update()` on the student row (`lock_student_for_upload(student_id)`):
     - Student's existing document count MUST be `< 20`.
     - Student's existing total storage + incoming file size MUST be `<= 52,428,800` bytes (50 MB).
- **Responses**:
  - `201 Created`: Document metadata JSON (`id`, `filename`, `file_size`, `mime_type`, `created_at`).
  - `403 Forbidden`: Unverified email (`{"detail": "Email verification is required to upload documents.", "code": "email_not_verified"}`).
  - `400 Bad Request`: Quota or file-size/type violation (`{"detail": "...", "code": "file_too_large" | "file_count_quota_exceeded" | "storage_quota_exceeded" | "invalid_file_type"}`).

## 2. Registration Contract (`FR-005`)

### `POST /api/v1/auth/register/`
- **Request Payload**:
  ```json
  {
    "full_name": "Ahmed Hassan",
    "email": "ahmed@example.com",
    "password": "a-secure-twelve-char-passphrase"
  }
  ```
- **Validation**:
  - `full_name`: Required, trimmed string between `2` and `150` characters (persisted to `authentication.User.full_name`).
  - `email`: Required, valid email format.
  - `password`: Required, minimum 12 characters.
- **Responses**:
  - `201 Created`: Account created with `full_name` persisted and verification email dispatched.
  - `400 Bad Request`: Structured field-level validation errors.

## 3. Contact Inquiry Contract (`FR-004`, `FR-011`)

### `POST /api/v1/inquiries/contact/`
- **Request Field**: `serviceInterest` / `service_interest`
- **Fallback Behavior**:
  - `backend/inquiries/application/submit_inquiry.py` accepts `null`, `""`, or `"general-inquiry"` and normalizes it to `"general-inquiry"`, persisting to `Inquiry.service_interest` (`SlugField(max_length=64)`, no migration required).
  - `?sector=<slug>` passed from `ServicesPage` to `ContactPage` is **display-only context** (e.g., an informational banner) and is **excluded** from the Contact API payload.

## 4. Canonical Account-Management Routes (`FR-012`)

The following routes in `backend/authentication/infrastructure/urls.py` MUST match [Docs/analysis/openapi.yaml](../../../Docs/analysis/openapi.yaml) 1:1:
- **Retained (Canonical)**:
  - `POST /api/v1/profile/change-email/`
  - `POST /api/v1/profile/confirm-email/`
  - `POST /api/v1/profile/delete/`
- **Removed (Duplicate Aliases)**:
  - `/api/v1/profile/request-email-change/`
  - `/api/v1/profile/confirm-email-change/`
  - `/api/v1/profile/delete-account/`

## 5. Frontend Routing & Configuration Contracts (`FR-007`, `FR-011`, `FR-013`)

- `/:lang/catalog` (and `/:lang/catalog/`) → Client-side redirect (`replace`) to `/:lang/courses`, explicitly dropping `location.search` (query string stripped).
- `NotFoundPage` `"Back to Services Catalog"` link → `/:lang/courses`.
- `ServicesPage` non-education sector CTAs → `/:lang/contact?sector=<sector_slug>` (display-only on `ContactPage`); education sector CTAs → `/:lang/courses`.
- `ADMIN_URL_PATH` default value → `secure-admin-portal/` across `backend/config/settings.py`, `.env.example`, `docker/nginx/nginx.conf.template`, and [Docs/Launch-Sys.md](../../../Docs/Launch-Sys.md).
