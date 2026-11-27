# Goldfish Comprehension Review Report (Stage 6)

**Target:** `specs/005-auth-document-vault/plan.md` (`FeatureRange`: 1..90, `DetailedRange`: 91..174)

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-comprehension` | completed |

---

### What this proposes
This plan proposes an end-to-end student authentication, profile management, and document vault subsystem for the UniGerman Platform. It implements user registration, Argon2-hashed credentials, database-backed HTTP-only cookie sessions, Redis rate limiting on logins, and Celery-managed email flows for verification and password reset. Additionally, it provides a binary document vault where files (restricted to JPEG, PNG, and PDF up to 5 MB each, max 10 per student) are validated via magic bytes and stored directly in PostgreSQL `bytea` columns, alongside self-service account deletion that anonymizes associated paid orders.

### How the existing system works, per this document
Per the plan, the existing platform is structured as a two-server web application featuring a standalone React SPA frontend and a Django modular monolith REST API backed by a 6-service Docker Compose topology on Linux. Persistence and queuing are handled via PostgreSQL 16 accessed through a PgBouncer connection pooler on port 6432, alongside a Redis 7 instance on port 6379 for caching and Celery task brokerage. The system enforces strict architectural constraints via a project constitution, specifically forbidding client-side token storage in `localStorage` and prohibiting external object storage like S3 in favor of direct database storage.

---

## Prioritized Findings (Blockers -> Major -> Nits)

### 1. Undefined Component Identifiers (`CMP-004`, `CMP-005`, `CMP-007`) - Severity: Major
* **Reviewer Lens:** `egm-comprehension`
* **Affected Scope:** Lines 9, 115 (`Summary`, `Project Structure > Source Code`)
* **Discrepancy Description & Rationale**: The document references component IDs (`CMP-004: Persistence Layer`, `CMP-005: Authentication & Security Subsystem`, `CMP-007: Celery Background Worker`). These codes clearly originate from a broader system architecture or requirements catalog, but they are neither defined nor linked to an authoritative document. A fresh reader has no way of verifying what these components encompass or where they are specified.
* **Recommendation**: Provide explicit documentation links or parent traceability citations for `CMP-004`, `CMP-005`, and `CMP-007`.

---

### 2. Unspecified "Backend 6-service Docker Compose topology" - Severity: Major
* **Reviewer Lens:** `egm-comprehension`
* **Affected Scope:** Line 33 (`Technical Context > Target Platform`)
* **Discrepancy Description & Rationale**: The target platform states that the backend runs as a "6-service Docker Compose topology", but only four services/components are explicitly mentioned throughout the document (Django, PostgreSQL/PgBouncer, Redis, Celery). The remaining services are omitted, leaving a new team member unclear about the full runtime topology or operational prerequisites.
* **Recommendation**: Explicitly enumerate all 6 services (e.g. Django, Celery Worker, Celery Beat, Redis, PostgreSQL, PgBouncer / Nginx) or link to the Docker Compose specification.

---

### 3. Ambiguous Purpose of `TokenEntity` and `AuthToken` - Severity: Major
* **Reviewer Lens:** `egm-comprehension`
* **Affected Scope:** Lines 118, 125, 135 (`Project Structure > Source Code`)
* **Discrepancy Description & Rationale**: In lines 46 and 73, the plan emphasizes an "absolute prohibition of authentication tokens (JWTs, session keys)" and mandates database-backed session authentication (`django.contrib.sessions`). However, the directory tree lists `TokenEntity` in domain entities and `AuthToken` in models and migrations. Without an inline comment or descriptive name (such as `OneTimeVerificationToken`), a naive reader would reasonably assume these are bearer authentication tokens, contradicting the session security model.
* **Recommendation**: Rename or annotate `AuthToken` / `TokenEntity` to `OneTimeActionToken` or `EmailVerificationToken` to clearly distinguish them from prohibited bearer session tokens.

---

### 4. Unintroduced Reference to "Paymob" and "Egyptian commercial compliance" - Severity: Nit
* **Reviewer Lens:** `egm-comprehension`
* **Affected Scope:** Lines 9, 81 (`Summary`, `Constitution Check > Principle IV`)
* **Discrepancy Description & Rationale**: Line 9 mentions "Egyptian commercial compliance" and Line 81 references "Paymob transaction records" without defining what Paymob is or clarifying how student account deletion relates to it. A fresh reader has no prior context that Paymob is the platform's payment gateway.
* **Recommendation**: Clarify inline that Paymob is the integrated payment gateway provider and cite relevant Egyptian tax/commercial retention requirements.

---

### 5. Undefined "Soft-gate" Verification Concept - Severity: Nit
* **Reviewer Lens:** `egm-comprehension`
* **Affected Scope:** Lines 129, 151 (`Project Structure > Source Code`)
* **Discrepancy Description & Rationale**: Line 151 introduces `VerificationBanner.tsx` as a "Soft-gate verification reminder banner", alongside `IsEmailVerifiedPermission` in Line 129. The plan does not explain what workflows are permitted under this "soft-gate" versus what workflows are strictly blocked prior to email verification.
* **Recommendation**: Document the exact boundary between allowed actions (e.g. browsing, profile view) and gated actions (e.g. course checkout, document upload).

---

### 6. Missing Links to Constitution Principles IV, V, VI, and VII - Severity: Nit
* **Reviewer Lens:** `egm-comprehension`
* **Affected Scope:** Lines 80–88 (`Constitution Check`)
* **Discrepancy Description & Rationale**: While Principles I and III in lines 46-47 provide explicit markdown links to the project constitution, Principles IV through VII under the Constitution Check section are plain text.
* **Recommendation**: Add explicit markdown links to `.specify/memory/constitution.md#...` for all cited principles.
