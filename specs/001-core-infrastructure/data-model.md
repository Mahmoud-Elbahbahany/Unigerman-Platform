# Data Model: Core Infrastructure, Persistence & Document Vault

**Feature**: `001-core-infrastructure`  
**Date**: 2026-11-25  
**Spec Reference**: `specs/001-core-infrastructure/spec.md`  

---

## 1. Relational Entities

### `DocumentVaultRecord` (`common_document_vault`)

Represents student verification files (passports, national IDs, transcripts) persisted directly as binary data in PostgreSQL.

| Field | Data Type | Nullable | Default | Description & Validation Rules |
|---|---|---|---|---|
| `id` | `UUID` | No | `uuid_generate_v4()` | Primary key |
| `student_id` | `UUID` | Yes | `NULL` | Reference to Student entity (foreign key added when Student app is initialized in Prompt 05) |
| `document_type` | `VARCHAR(50)` | No | `'OTHER'` | Enum: `PASSPORT`, `NATIONAL_ID`, `CERTIFICATE`, `TRANSCRIPT`, `OTHER` |
| `filename` | `VARCHAR(255)` | No | - | Original uploaded filename, sanitized against path traversal |
| `mime_type` | `VARCHAR(100)` | No | - | MIME type validated via magic bytes: `image/jpeg`, `image/png`, `application/pdf` |
| `file_size_bytes` | `INTEGER` | No | - | Size in bytes; strictly capped: `0 < file_size_bytes <= 5242880` (5 MB) |
| `file_data` | `BYTEA` | No | - | Raw binary file content stored on-disk in PostgreSQL |
| `uploaded_at` | `TIMESTAMPTZ` | No | `NOW()` | Timestamp when document was accepted and saved |

#### Constraints & Indexes
- **CHECK constraint (`chk_doc_vault_size`)**: `file_size_bytes > 0 AND file_size_bytes <= 5242880`
- **CHECK constraint (`chk_doc_vault_mime`)**: `mime_type IN ('image/jpeg', 'image/png', 'application/pdf')`
- **Index (`idx_doc_vault_student`)**: `ON common_document_vault (student_id)`
- **Index (`idx_doc_vault_uploaded`)**: `ON common_document_vault (uploaded_at DESC)`

---

### `ApplicationErrorLog` (`common_application_error_log`)

Captures structured application error events within PostgreSQL, eliminating external SaaS error tracking dependencies per Constitution Principle V.

| Field | Data Type | Nullable | Default | Description & Validation Rules |
|---|---|---|---|---|
| `id` | `BIGSERIAL` | No | Auto | Primary key |
| `timestamp` | `TIMESTAMPTZ` | No | `NOW()` | Event timestamp recorded in `Africa/Cairo` timezone |
| `level` | `VARCHAR(20)` | No | `'ERROR'` | Severity level: `ERROR`, `CRITICAL` |
| `logger_name` | `VARCHAR(255)` | No | - | Python logger name (e.g. `unigerman.payments`, `django.request`) |
| `message` | `TEXT` | No | - | Sanitized human-readable error summary |
| `stack_trace` | `TEXT` | Yes | `NULL` | Sanitized stack trace (passwords/tokens/secrets stripped) |
| `context_data` | `JSONB` | No | `'{}'::jsonb` | Structured metadata (user ID, request path, HTTP method, client IP) with sensitive fields scrubbed |
| `request_path` | `VARCHAR(512)`| Yes | `NULL` | Associated HTTP endpoint path |

#### Constraints & Indexes
- **Index (`idx_err_log_timestamp`)**: `ON common_application_error_log (timestamp DESC)`
- **Index (`idx_err_log_level`)**: `ON common_application_error_log (level)`
- **Index (`idx_err_log_logger`)**: `ON common_application_error_log (logger_name)`

---

## 2. Standard Monetary Precision Standard (Base Schema Rule)

Per Constitution Principle I and NFR-003, all future entities containing currency values (courses, discounts, cart items, order items, invoices, refunds) must adhere to the following schema specification:

```python
# Standard Model Definition Pattern
from django.db import models

class MonetaryFieldMixin(models.Model):
    amount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        help_text="Amount in Egyptian Pounds (EGP) with exact piaster precision."
    )

    class Meta:
        abstract = True
```

- **PostgreSQL Data Type**: `NUMERIC(10, 2)`
- **Range**: `0.00` to `99,999,999.99` EGP
- **Serialization**: DRF `DecimalField(coerce_to_string=True)` ensures all JSON values are transmitted as `"450.00"`, never `450` or `450.0`.
- **Prohibited Types**: PostgreSQL `float4`, `float8`, `double precision`, and Python `float`.

---

## 3. Ephemeral / Operational DTOs

### `HealthStatus` (Non-persisted Data Transfer Object)

Returned by `/api/health/` per FR-005 and `contracts/health-check.json` to monitor runtime container health (strictly flat boolean flags without timing, latency, or metadata):

```json
{
  "status": "healthy",
  "database_connected": true,
  "redis_connected": true
}
```

- **HTTP 200**: Both `database_connected` and `redis_connected` are `true`, `status` is `"healthy"`.
- **HTTP 503**: Either `database_connected` or `redis_connected` is `false`, `status` is `"unhealthy"`.
- **Design Rule (FR-005)**: No internal latencies, pool names, timestamps, or system error messages are exposed to unauthenticated callers.
