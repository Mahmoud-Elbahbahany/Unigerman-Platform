# Quickstart & Verification Guide: Student Authentication & PostgreSQL Document Vault

**Feature Branch**: `005-auth-document-vault`  
**Feature Directory**: `specs/005-auth-document-vault`  
**Date**: 2026-11-27  
**Status**: Ready for Execution  

---

## 1. Prerequisites & Environment Setup

Ensure the 6-service Docker Compose topology is active:

```bash
# Verify running services
docker compose ps

# Apply pending database migrations
docker compose exec django python manage.py migrate

# Ensure Celery worker is active
docker compose logs -f celery_worker
```

---

## 2. End-to-End Validation Scenarios

### Scenario 1: Student Registration & Argon2 Verification

```bash
# 1. Obtain CSRF cookie
curl -c cookies.txt -b cookies.txt http://localhost:8000/api/v1/auth/csrf/

# Extract CSRF token from cookie jar
CSRF_TOKEN=$(grep csrftoken cookies.txt | awk '{print $7}')

# 2. Register student
curl -i -X POST http://localhost:8000/api/v1/auth/register/ \
  -b cookies.txt -c cookies.txt \
  -H "Content-Type: application/json" \
  -H "X-CSRFToken: $CSRF_TOKEN" \
  -d '{"email": "student1@example.com", "password": "SuperSecurePassphrase123!"}'

# Expected: HTTP 201 Created with JSON body:
# {"id": "<uuid>", "email": "student1@example.com", "is_email_verified": false, "detail": "Registration successful. Please verify your email."}

# 3. Verify password hash in PostgreSQL
docker compose exec postgres psql -U unigerman_app -d unigerman -c \
  "SELECT email, password FROM authentication_user WHERE email='student1@example.com';"

# Expected: Password begins with 'argon2$argon2id$...'
```

---

### Scenario 2: Session Login, HttpOnly Cookie & Rate Limiting

```bash
# 1. Perform 5 invalid logins to test rate limiting
for i in {1..5}; do
  curl -s -o /dev/null -w "%{http_code}\n" -X POST http://localhost:8000/api/v1/auth/login/ \
    -b cookies.txt -c cookies.txt \
    -H "Content-Type: application/json" \
    -H "X-CSRFToken: $CSRF_TOKEN" \
    -d '{"email": "student1@example.com", "password": "WrongPassword!"}'
done
# Expected: 401 401 401 401 401

# 2. Attempt 6th login (Lockout triggered)
curl -i -X POST http://localhost:8000/api/v1/auth/login/ \
  -b cookies.txt -c cookies.txt \
  -H "Content-Type: application/json" \
  -H "X-CSRFToken: $CSRF_TOKEN" \
  -d '{"email": "student1@example.com", "password": "WrongPassword!"}'
# Expected: HTTP 429 Too Many Requests with header "Retry-After: 900" (15 minutes lockout)
```

---

### Scenario 3: Single-Use Expiring Password Reset

```bash
# 1. Request password reset
curl -i -X POST http://localhost:8000/api/v1/auth/forgot-password/ \
  -b cookies.txt -c cookies.txt \
  -H "Content-Type: application/json" \
  -H "X-CSRFToken: $CSRF_TOKEN" \
  -d '{"email": "student1@example.com"}'
# Expected: HTTP 200 OK within 50 ms ("If an account exists with this email, reset instructions have been sent.")

# 2. Check Celery task logs for email dispatch
docker compose logs --tail=20 celery_worker | grep "password_reset"

# 3. Retrieve raw token from test mailout and submit new password
# POST /api/v1/auth/reset-password/ with {"token": "<raw_token>", "password": "BrandNewPassword123!"}
# Expected: HTTP 200 OK
# Attempting to use the same token a second time yields HTTP 400 Bad Request
```

---

### Scenario 4: PostgreSQL `bytea` Document Vault & Validation

```bash
# 1. Log in with valid credentials
curl -i -X POST http://localhost:8000/api/v1/auth/login/ \
  -b cookies.txt -c cookies.txt \
  -H "Content-Type: application/json" \
  -H "X-CSRFToken: $CSRF_TOKEN" \
  -d '{"email": "student1@example.com", "password": "BrandNewPassword123!"}'
# Expected: HTTP 200 with sessionid cookie set

# 2. Upload valid PDF document (under 5 MB)
curl -i -X POST http://localhost:8000/api/v1/documents/ \
  -b cookies.txt -c cookies.txt \
  -H "X-CSRFToken: $CSRF_TOKEN" \
  -F "category=high_school_transcript" \
  -F "file=@sample_transcript.pdf;type=application/pdf"
# Expected: HTTP 201 Created with document UUID

# 3. Attempt to upload disguised executable file (e.g. script renamed to sample.pdf)
curl -i -X POST http://localhost:8000/api/v1/documents/ \
  -b cookies.txt -c cookies.txt \
  -H "X-CSRFToken: $CSRF_TOKEN" \
  -F "category=other" \
  -F "file=@evil_script.sh;type=application/pdf"
# Expected: HTTP 400 Bad Request (Magic-byte validation failure)

# 4. Preview document (inline) vs download (attachment)
curl -i -b cookies.txt "http://localhost:8000/api/v1/documents/<DOC_UUID>/?disposition=inline"
# Expected: HTTP 200 with headers:
# Content-Disposition: inline; filename="sample_transcript.pdf"
# Cache-Control: private, no-store, no-cache, must-revalidate

# 5. Delete document
curl -i -X DELETE "http://localhost:8000/api/v1/documents/<DOC_UUID>/" \
  -b cookies.txt -c cookies.txt \
  -H "X-CSRFToken: $CSRF_TOKEN"
# Expected: HTTP 204 No Content (binary row hard-deleted from PostgreSQL)
```

---

### Scenario 5: Self-Service Account Deletion & Order Disassociation

```bash
# 1. Delete student account
curl -i -X POST http://localhost:8000/api/v1/profile/delete/ \
  -b cookies.txt -c cookies.txt \
  -H "Content-Type: application/json" \
  -H "X-CSRFToken: $CSRF_TOKEN" \
  -d '{"password": "BrandNewPassword123!"}'
# Expected: HTTP 200 OK

# 2. Verify account is erased and historical orders retain user_id = NULL
docker compose exec postgres psql -U unigerman_app -d unigerman -c \
  "SELECT id, email FROM authentication_user WHERE email='student1@example.com';"
# Expected: 0 rows

docker compose exec postgres psql -U unigerman_app -d unigerman -c \
  "SELECT id, total_amount, user_id FROM orders_order WHERE user_id IS NULL;"
# Expected: historical orders preserved for commercial tax audit
```

---

## 3. Automated Test Suite Execution

Run the backend test suite:

```bash
# Run authentication unit and integration tests
docker compose exec django pytest tests/test_auth_session.py tests/test_password_reset.py tests/test_document_vault.py tests/test_profile_lifecycle.py tests/test_rate_limit.py -v

# Run Python linting & formatting checks
docker compose exec django ruff check .
docker compose exec django ruff format --check .

# Run frontend tests
docker compose exec frontend npm run test:unit
```
