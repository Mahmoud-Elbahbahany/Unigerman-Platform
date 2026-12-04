# Staff Advisor — Operations Reference

Each operation includes a **plain-language summary**, **technical trace**, and **Floorplan Answer Board** referencing `floorplan/architecture.json` and `floorplan/descriptions/*.json`.

---

## 1. Staff Sign-In & Mandatory TOTP 2FA Enrollment

### Plain-Language Summary
Every staff member signs in at the hidden admin web address with their email, password, and a 6-digit authenticator code. First-time staff are guided through a QR-code setup screen before they can see any admin data. Five failed tries lock the account and IP for 15 minutes.

```mermaid
sequenceDiagram
    actor Staff
    participant Admin as StaffOTPAdminSite
    participant Redis as StaffTOTPRateLimiter
    participant DB as Postgres (User + TOTPDevice)

    Staff->>Admin: POST /<ADMIN_URL_PATH>/login/ (email, password, otp_token)
    Admin->>Redis: Check IP & account lockout (max 5 / 15m)
    Admin->>DB: Authenticate user & check confirmed TOTPDevice
    alt No confirmed TOTP device
        Admin-->>Staff: Redirect to /<ADMIN_URL_PATH>/totp/setup/ (QR + backup key)
    else Valid OTP token
        Admin->>Redis: Reset failure counters
        Admin-->>Staff: Establish verified OTP session -> Admin Index
    else Invalid credentials or OTP
        Admin->>Redis: Increment failure counters
        Admin-->>Staff: Error (or 429 Too Many Requests if >= 5)
    end
```

### Floorplan Answer Board
| Card `ref` | Why it is on the board |
|---|---|
| `backend/authentication/infrastructure/admin_site.py` | Runs `StaffOTPAdminSite`, enforces TOTP, and logs structured security events. |
| `ANY /totp/setup` | Displays the QR code and backup key for guided two-factor enrollment. |
| `backend/authentication/infrastructure/rate_limiters.py` | Tracks dual-counter (account + IP) 5-attempt lockouts in Redis. |
| `backend/authentication/infrastructure/middleware.py` | Enforces 60-minute inactivity timeout and IP allowlist checks. |
| `redis` | Stores rate-limit lockout counters. |
| `postgres` | Stores `User` and `TOTPDevice` records. |

**Walkthrough**: `admin_site.py` → `rate_limiters.py` (`redis`) → `postgres` → `ANY /totp/setup` (if unconfirmed) or Admin Dashboard.

---

## 2. Inspect Student Admissions Dossier & Stream Vault Documents

### Plain-Language Summary
Staff open a student's dossier in the admin panel to see their profile, full order history, and uploaded verification documents, with one-click links to preview or download each document directly from the database.

### Floorplan Answer Board
| Card `ref` | Why it is on the board |
|---|---|
| `backend/authentication/infrastructure/admin.py` | Renders `UserDossierAdmin` with `OrderInline` and `DocumentVaultRecordInline`. |
| `api.auth.infra` | Streams document preview and download responses from Postgres. |
| `postgres` | Stores `User`, `Order`, and binary `DocumentVaultRecord` data. |

**Walkthrough**: `admin.py` (`UserDossierAdmin`) → `postgres` (read profile, orders, and stream document bytes).

---

## 3. Manage Catalog Categories & Courses

### Plain-Language Summary
Staff create or update course categories, courses, pricing, and cover images in the admin panel. As soon as a change is saved to Postgres, a signal automatically clears the saved catalog copies in Redis so visitors immediately see the update.

### Floorplan Answer Board
| Card `ref` | Why it is on the board |
|---|---|
| `backend/catalog/infrastructure/admin.py` | Provides staff admin screens for categories, courses, and cover image uploads. |
| `backend/catalog/infrastructure/signals.py` | Clears Redis catalog caches after a category or course is saved. |
| `backend/authentication/infrastructure/audit.py` | Records the staff mutation in `AuditLogEntry`. |
| `postgres` | Stores updated catalog records and cover image bytes. |
| `redis` | Has stale catalog cache keys invalidated. |

**Walkthrough**: `catalog/infrastructure/admin.py` → `postgres` → `signals.py` → `redis` (cache clear) + `audit.py` → `postgres` (`AuditLogEntry`).

---

## 4. Cancel Unpaid Orders & Process Full Ledger Refunds (Law 181/2018)

### Plain-Language Summary
Staff can cancel unpaid (`Pending_Payment`) orders or record a full refund for a `Paid` order with a mandatory reason (at least 5 characters). Once an order is `Cancelled` or `Refunded`, it becomes permanently read-only. **Note**: Recording a refund updates the platform ledger and audit log only—it does not call Paymob to move money.

```mermaid
sequenceDiagram
    actor Staff
    participant Admin as OrderAdmin (/<order_id>/refund/)
    participant Service as OrderRefundService
    participant DB as Postgres (Order + OrderRefundRecord + AuditLogEntry)

    Staff->>Admin: GET /<order_id>/refund/
    Admin-->>Staff: Confirmation form (only if status == Paid)
    Staff->>Admin: POST reason (>= 5 chars)
    Admin->>Service: process_full_refund(order, staff_user, reason, ip)
    Service->>DB: Lock order row (select_for_update), verify Paid
    Service->>DB: Create OrderRefundRecord (full total_egp) & set status = Refunded
    Service->>DB: Write immutable AuditLogEntry
    Service-->>Admin: Success (No external Paymob API call)
    Admin-->>Staff: Redirect to read-only Order view
```

### Floorplan Answer Board
| Card `ref` | Why it is on the board |
|---|---|
| `backend/orders/infrastructure/admin.py` | Hosts `OrderAdmin`, bulk cancel action, and the refund confirmation view. |
| `ANY /<path:order_id>/refund` | Handles GET confirmation and POST full refund recording. |
| `backend/orders/application/refund_service.py` | Enforces Law 181/2018 rules, terminal states, and ledger-only refund recording. |
| `backend/authentication/infrastructure/audit.py` | Writes the permanent `AuditLogEntry` for the refund or cancellation. |
| `postgres` | Stores `Order`, `OrderRefundRecord`, and `AuditLogEntry`. |

**Walkthrough**: `orders/infrastructure/admin.py` → `ANY /<path:order_id>/refund` → `refund_service.py` → `audit.py` → `postgres`.

---

## 5. Review Contact Inquiries & Audit Logs

### Plain-Language Summary
Staff review incoming website contact messages and partnership leads in the admin panel, and can inspect (but never alter) the permanent staff audit trail.

### Floorplan Answer Board
| Card `ref` | Why it is on the board |
|---|---|
| `backend/inquiries/infrastructure/admin.py` | Lets staff review and manage submitted contact inquiries and leads. |
| `backend/authentication/infrastructure/admin.py` | Provides read-only `AuditLogEntryAdmin` (no add/change/delete allowed). |
| `postgres` | Stores inquiries, leads, and immutable audit log entries. |

**Walkthrough**: `inquiries/infrastructure/admin.py` / `authentication/infrastructure/admin.py` → `postgres`.
