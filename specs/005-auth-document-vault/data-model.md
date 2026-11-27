# Data Model: Student Authentication, Profile Management & PostgreSQL Document Vault

**Feature Branch**: `005-auth-document-vault`  
**Feature Directory**: `specs/005-auth-document-vault`  
**Date**: 2026-11-27  
**Status**: Completed  

---

## 1. Entity-Relationship Overview

```mermaid
erDiagram
    User ||--o{ AuthToken : "generates"
    User ||--o{ DocumentVaultRecord : "owns (max 10)"
    User ||--o{ UserSession : "authenticates via django_session"
    User ||--o{ Order : "places (retained upon deletion)"

    User {
        uuid id PK
        string email UK "Normalized, unique login credential"
        string password "Argon2id password hash"
        string phone "Optional, max 32 chars"
        boolean is_email_verified "Soft-gate verification flag"
        boolean is_totp_enabled "False in v1, staff-only on Admin"
        boolean is_active "Account status flag"
        boolean is_staff "Django admin staff flag"
        timestamptz date_joined "Account creation timestamp"
    }

    AuthToken {
        uuid id PK
        uuid user_id FK "References User"
        string token_hash UK "SHA-256 hash of secret token"
        string token_type "SIGNUP_VERIFICATION, PASSWORD_RESET, EMAIL_CHANGE"
        string new_email "Target address for email changes"
        timestamptz created_at "Generation timestamp"
        timestamptz expires_at "Expiration cutoff (30m reset / 24h verify)"
        timestamptz consumed_at "Timestamp when used"
    }

    DocumentVaultRecord {
        uuid id PK
        uuid user_id FK "References User (owner)"
        string document_type "passport, high_school_transcript, etc."
        string filename "Original sanitized file name"
        string mime_type "image/jpeg, image/png, application/pdf"
        integer file_size_bytes "Size in bytes (1 to 5242880)"
        bytea file_data "Binary payload stored in PostgreSQL"
        timestamptz uploaded_at "Upload timestamp"
    }

    UserSession {
        string session_key PK "Django 32-char session identifier (django_session)"
        text session_data "Encoded session payload"
        timestamptz expire_date "14-day expiration timestamp"
    }

    Order {
        uuid id PK
        uuid user_id FK "Nullable upon account self-deletion"
        numeric total_amount "NUMERIC(10, 2)"
        string status "Draft, Paid, Canceled"
    }
```

---

## 2. Table Specifications & Database Constraints

### 2.1 Table: `authentication_user` (Custom User Model)

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | Primary Key, Default `gen_random_uuid()` | Unique immutable student identity |
| `email` | `VARCHAR(254)` | Unique, Not Null, Indexed | Primary login credential (`USERNAME_FIELD`) |
| `password` | `VARCHAR(128)` | Not Null | Argon2id encrypted hash (`argon2$argon2id$...`) |
| `phone` | `VARCHAR(32)` | Nullable, Default `""` | Optional student contact phone number |
| `is_email_verified` | `BOOLEAN` | Not Null, Default `FALSE`, Indexed | Email confirmation status flag |
| `is_totp_enabled` | `BOOLEAN` | Not Null, Default `FALSE` | Reserved for staff in Django Admin (inactive in v1 SPA) |
| `is_active` | `BOOLEAN` | Not Null, Default `TRUE` | Standard Django active status flag |
| `is_staff` | `BOOLEAN` | Not Null, Default `FALSE` | Controls access to Django Admin |
| `is_superuser` | `BOOLEAN` | Not Null, Default `FALSE` | Superuser privileges flag |
| `date_joined` | `TIMESTAMPTZ` | Not Null, Default `NOW()` | Registration timestamp in `Africa/Cairo` |

**Constraints & Indexes**:
- `CONSTRAINT uq_auth_user_email UNIQUE (email)`
- `INDEX idx_auth_user_verified (is_email_verified)`

---

### 2.2 Table: `authentication_token` (Security & Verification Tokens)

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | Primary Key, Default `gen_random_uuid()` | Unique token record identifier |
| `user_id` | `UUID` | Foreign Key (`authentication_user.id`), On Delete Cascade | Target user account |
| `token_hash` | `CHAR(64)` | Not Null, Indexed | SHA-256 digest of secret single-use URL token |
| `token_type` | `VARCHAR(32)` | Not Null | Enum: `SIGNUP_VERIFICATION`, `PASSWORD_RESET`, `EMAIL_CHANGE` |
| `new_email` | `VARCHAR(254)` | Nullable, Default `NULL` | Staged new email address for `EMAIL_CHANGE` |
| `created_at` | `TIMESTAMPTZ` | Not Null, Default `NOW()` | Token generation timestamp |
| `expires_at` | `TIMESTAMPTZ` | Not Null, Indexed | Expiration cutoff timestamp |
| `consumed_at` | `TIMESTAMPTZ` | Nullable, Default `NULL` | Populated when token is successfully redeemed |

**Constraints & Indexes**:
- `CONSTRAINT uq_auth_token_hash UNIQUE (token_hash)`
- `INDEX idx_auth_token_lookup (token_hash, token_type, consumed_at)`
- `INDEX idx_auth_token_user_invalidation (user_id, token_type, consumed_at)`
- `INDEX idx_auth_token_expiry (expires_at)`

---

### 2.3 Table: `common_document_vault` (Consolidated Binary Document Vault)

*Note: Consolidates on the existing `common.models.DocumentVaultRecord` table created in Step 001, adding a `user` foreign key to `authentication_user` while preserving existing PostgreSQL check constraints.*

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | Primary Key, Default `gen_random_uuid()` | Unique document record identifier |
| `user_id` | `UUID` | Foreign Key (`authentication_user.id`), On Delete Cascade, Indexed | Owner student identifier |
| `document_type` | `VARCHAR(50)` | Not Null | Category: `PASSPORT`, `TRANSCRIPT`, `CERTIFICATE`, `ADMISSION`, `OTHER` |
| `filename` | `VARCHAR(255)` | Not Null | Sanitized original filename |
| `mime_type` | `VARCHAR(100)` | Not Null | Validated MIME type (`image/jpeg`, `image/png`, `application/pdf`) |
| `file_size_bytes` | `INTEGER` | Not Null | Exact binary size in bytes (1 to 5,242,880) |
| `file_data` | `BYTEA` | Not Null | Raw binary payload stored directly in PostgreSQL |
| `uploaded_at` | `TIMESTAMPTZ` | Not Null, Default `NOW()` | Upload timestamp in `Africa/Cairo` |

**Constraints & Indexes**:
- `CONSTRAINT chk_doc_vault_size CHECK (file_size_bytes > 0 AND file_size_bytes <= 5242880)` (Enforces 5 MB ceiling per Constitution Principle I)
- `CONSTRAINT chk_doc_vault_mime CHECK (mime_type IN ('image/jpeg', 'image/png', 'application/pdf'))` (Enforces permitted formats)
- `INDEX idx_doc_vault_user (user_id)`
- `INDEX idx_doc_vault_uploaded (uploaded_at DESC)`

---

## 3. Lifecycle & State Transitions

### 3.1 Student Account Lifecycle

```mermaid
stateDiagram-v2
    [*] --> UnverifiedRegistration: POST /auth/register/ (Argon2 hash, 24h token queued)
    UnverifiedRegistration --> SoftGatedSession: POST /auth/login/ (Session cookie set)
    SoftGatedSession --> VerifiedStudent: GET /auth/verify-email/{token}/ (is_email_verified = True)
    SoftGatedSession --> [*]: Timeout / Inactive
    VerifiedStudent --> AuthenticatedActive: POST /auth/login/
    AuthenticatedActive --> LoggedOut: POST /auth/logout/ (Session deleted in DB)
    AuthenticatedActive --> PasswordResetPurged: POST /auth/reset-password/ (All sessions deleted)
    AuthenticatedActive --> AnonymizedErased: POST /profile/delete/ (PII & docs deleted, orders user_id = NULL)
    AnonymizedErased --> [*]
```

### 3.2 Security Token Lifecycle

- **Creation**: Generated via `secrets.token_urlsafe(32)`. SHA-256 hash stored in `authentication_token`.
- **Validation**:
  - `expires_at > NOW()`
  - `consumed_at IS NULL`
  - `token_hash == SHA256(raw_token)`
- **Consumption**:
  - `consumed_at = NOW()` updated atomically in a database transaction.
  - Previous unconsumed tokens of the same type for that user are invalidated (`consumed_at = NOW()`).

### 3.3 Document Vault Lifecycle

- **Upload Pre-Check**: Count existing documents for `user_id`. If `count >= 10`, reject with HTTP 400 Bad Request before reading file stream into database.
- **Binary Insertion**: Verify magic bytes. Write to `bytea` column inside a PostgreSQL transaction.
- **Delivery**: Serve directly from `bytea` column with `Cache-Control: private, no-store` and `Content-Disposition: inline` (preview) or `attachment` (download).
- **Hard Deletion**: On `DELETE /api/v1/documents/{id}/`, delete the row. PostgreSQL immediately frees the storage allocation.
