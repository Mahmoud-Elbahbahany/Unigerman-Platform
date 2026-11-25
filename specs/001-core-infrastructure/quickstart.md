# Quickstart Validation Guide: Core Infrastructure & PostgreSQL Persistence

**Feature**: `001-core-infrastructure`  
**Date**: 2026-11-25  
**Spec Reference**: `specs/001-core-infrastructure/spec.md`  

---

## 1. Prerequisites

- Docker Engine 24+ and Docker Compose v2+ installed.
- Valid environment configuration file (`.env`) copied from `.env.example`.
- Python 3.15.2 (or matching host virtualenv for local testing) with `ruff` and `pytest`.

---

## 2. Environment Setup

```bash
# 1. Copy environment template
cp .env.example .env

# 2. Build and boot all 6 coordinated Docker Compose containers
docker compose up -d --build

# 3. Verify container status and health
docker compose ps
```

**Expected Outcome**:
All 6 services (`nginx`, `django`, `celery_worker`, `pgbouncer`, `postgres`, `redis`) achieve `healthy` status within 45 seconds.

---

## 3. Validation Scenarios

### Scenario 1: Health Check Endpoint Verification
Validates end-to-end routing through Nginx, Django, PgBouncer, PostgreSQL, and Redis.

```bash
# Query the health endpoint through Nginx
curl -i https://localhost/api/health/ -k
```

**Expected Outcome**:
- HTTP Status `200 OK`
- JSON payload matching [health-check.json](contracts/health-check.json)
- `database_connected: true` and `redis_connected: true`
- Response time under 20ms

---

### Scenario 2: Nginx Security Headers & HTTP-to-HTTPS Redirection
Validates security headers and automatic 301 redirection.

```bash
# 1. Test HTTP port 80 redirection
curl -I http://localhost/

# 2. Test security headers on HTTPS
curl -I https://localhost/ -k
```

**Expected Outcome**:
- Port 80 returns `HTTP/1.1 301 Moved Permanently` with `Location: https://...`
- HTTPS response includes:
  - `Strict-Transport-Security: max-age=31536000; includeSubDomains`
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY`
  - `Referrer-Policy: strict-origin-when-cross-origin`

---

### Scenario 3: Upload Cap & Document Vault Binary Persistence
Validates 5 MB upload limits and binary `bytea` storage rules.

> **Note**: Public student document upload endpoints are deferred to Feature 05 (`005-student-authentication-and-document-vault`) per `spec.md` FR-010. Binary persistence, deferred payload loading, and size/format caps are verified via the test suite and Django Admin.

```bash
# 1. Run unit and model tests for 5 MB cap and magic byte validation (JPEG, PNG, PDF)
docker compose exec django pytest tests/test_vault.py

# 2. Test Nginx-level upload cap rejection with 6 MB payload (returns HTTP 413)
truncate -s 6M /tmp/test-large-file.pdf
curl -k -F "file=@/tmp/test-large-file.pdf" https://localhost/api/health/
```

**Expected Outcome**:
- `test_vault.py` passes 100%: valid JPEG, PNG, and PDF payloads <= 5 MB are stored as raw `bytea` in `common_document_vault`; SVG, HTML, executables, and files > 5 MB are rejected.
- Nginx immediately rejects requests with bodies > 5 MB with `HTTP 413 Payload Too Large` before reaching Django.

---

### Scenario 4: Monetary Precision & Schema Verification
Validates that currency columns are strictly created as `numeric(10, 2)`.

```bash
# Inspect PostgreSQL schema for money columns
docker compose exec postgres psql -U unigerman_app -d unigerman --pset=pager=off -c \
  "SELECT table_name, column_name, data_type, numeric_precision, numeric_scale \
   FROM information_schema.columns \
   WHERE data_type = 'numeric' AND numeric_scale = 2;"
```

**Expected Outcome**:
All monetary columns report `data_type: numeric`, `numeric_precision: 10`, `numeric_scale: 2`.

---

### Scenario 5: Automated Backup & Restore Drill
Validates disaster recovery and data durability.

```bash
# 1. Execute automated backup script
./scripts/backup-db.sh

# 2. Test restore drill into a temporary database container
./scripts/restore-db.sh --test
```

**Expected Outcome**:
- Compressed SQL dump generated in `backups/` stamped in `Africa/Cairo` timezone.
- Restore drill restores 100% of tables, views, and indexes without errors in < 15 minutes.
