# Data Model: Converge 1 Stability, Security & UX Remediation

**Feature**: `012-converge-1-remediation` | **Date**: 2026-12-04

This remediation feature adds **zero new database tables** and requires **one additive Django migration** (`full_name` on `authentication.User`, `CharField(max_length=150, blank=True, default="")`) managed exclusively via Django ORM (Constitution Principle I).

## Entities & Validation Invariants

### 1. Student Account (`authentication.User`)
- **Relevant Attributes**:
  - `email` (string, unique, required)
  - `full_name` (`CharField(max_length=150, blank=True, default="")` — additive Django migration on `authentication.User`; required on registration, trimmed `2–150` characters)
  - `is_email_verified` (boolean, default `False`)
  - `password` (Argon2 hash; plaintext minimum length 12 characters, no extra composition rules that reject long passphrases)
- **Validation Rules**:
  - Registration MUST require `full_name` (trimmed `min_length=2`, `max_length=150` enforced in both DRF serializer and frontend Zod schema), valid `email`, `password` (≥ 12 characters), and matching `confirm_password` (validated on client).
  - Document Vault upload operations MUST check `is_email_verified == True`; if `False`, reject with `403 Forbidden`.

### 2. Student Document (`authentication.StudentDocument`)
- **Relevant Attributes**:
  - `id` (UUID, primary key)
  - `student` (FK → `authentication.User`)
  - `file_bytes` (`bytea`, max 5 MB per file)
  - `file_size` (integer, bytes)
  - `mime_type` (enum: `image/jpeg`, `image/png`, `application/pdf`)
  - `created_at` (timestamp, `Africa/Cairo`)
- **Per-Student Quota & Concurrency Invariants**:
  - **Concurrency serialization**: Uploads MUST execute inside `transaction.atomic()` and acquire a PostgreSQL row-level lock (`select_for_update()`) on the owning `User` row via a repository port (`lock_student_for_upload(student_id)`) before computing `COUNT`/`SUM` and inserting `StudentDocument`, guaranteeing overlapping in-flight uploads cannot breach quotas.
  - **Max single file size**: `5 * 1024 * 1024` bytes (5 MB) — exact boundary accepted; `> 5 MB` rejected (`400 Bad Request`).
  - **Max file count per student**: `20` active documents — uploading when `count >= 20` rejected (`400 Bad Request`).
  - **Max total storage per student**: `50 * 1024 * 1024` bytes (50 MB) — uploading when `sum(file_size) + incoming_size > 50 MB` rejected (`400 Bad Request`).
  - **Deletion effect**: Deleting a document immediately reduces the student's active count and total `file_size` sum, freeing quota for future uploads.

### 3. Contact Inquiry (`inquiries.Inquiry`)
- **Relevant Attributes**:
  - `full_name` (string, required)
  - `email` (string, required)
  - `phone` (string, Egyptian phone format validated with localized EN/AR error messages)
  - `service_interest` (`models.SlugField(max_length=64)`, non-nullable; no migration required)
  - `message` (text, required)
- **Validation Rules**:
  - In `backend/inquiries/application/submit_inquiry.py`, if `service_interest` is `null`, `""`, or `"general-inquiry"`, normalize and persist it as `"general-inquiry"` without requiring a matching published catalog category slug.
