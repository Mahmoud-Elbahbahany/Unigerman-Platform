# Implementation Plan: Staff Administration & Security Subsystem with TOTP 2FA

**Branch**: `006-staff-admin-2fa` | **Date**: 2026-11-27 | **Spec**: [spec.md](file:///run/media/mahmoud-g-m/__Chaos__10011_11/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/006-staff-admin-2fa/spec.md)

---

## 1. Summary

Implement the staff administrative and security subsystem (`CMP-005`, `CMP-008`), restricting all staff capabilities to Django Admin. The administrative interface is mounted at an unlinked, non-default URL path (`ADMIN_URL_PATH`), guarded at the Nginx reverse proxy by an IP allowlist (`STAFF_IP_ALLOWLIST`) and HTTP 404 traps on default probing paths. Mandatory RFC 6238 TOTP two-factor authentication is enforced across all staff and superuser accounts via `django-otp`.

Staff workflows support reviewing student application dossiers, streaming binary documents from PostgreSQL `bytea`, transitioning order states (`Pending_Payment` → `Cancelled`, `Paid` → `Refunded`), and recording full administrative refunds under Egyptian Consumer Protection Law 181/2018. All administrative mutations append an immutable record to `AuditLogEntry`. SuperAdmins manage EGP service pricing with automated Redis catalog cache invalidation (`RSK-004`). Public React SPA builds contain 0 bytes of administrative code (Constitution Principles II, III, IV).

---

## 2. Problem Statement

Administrative functions in web platforms are primary attack vectors. Exposing standard Django Admin endpoints (`/admin/`) with single-factor password authentication invites automated credential stuffing, brute-force dictionary attacks, and unauthorized access to confidential applicant dossiers (including passport scans and academic transcripts). 

Furthermore, staff require operational workflows to review applicant files without storing binaries on unmanaged file systems, manage order lifecycle transitions, and record full statutory refunds under Egyptian consumer protection regulations. Without dedicated administrative route protection, two-factor authentication, rate-limited lockout defense, and an immutable audit trail, the platform risks regulatory non-compliance, credential compromise, and data leakage.

---

## 3. Goals & Non-Goals

### Goals
- **Network Boundary Isolation**: Restrict administrative portal access to allowlisted corporate and VPN CIDRs via Nginx and Django middleware, responding with HTTP 404 on default probing paths (`/admin/`, `/wp-admin/`).
- **Mandatory 2FA Enforcement**: Enforce RFC 6238 TOTP authentication for all staff and superusers with stable unconfirmed secret handling, $\pm 1$ step (30-second) clock drift tolerance, and emergency CLI recovery.
- **Brute-Force & DoS Protection**: Implement composite `(user_id, client_ip)` rate limiting in Redis with progressive delays and an aggregate CIDR threshold to prevent collateral office lockouts.
- **Session Hardening**: Enforce a 60-minute rolling inactivity session timeout with 300-second write-throttling to prevent PostgreSQL session table bloat.
- **Memory-Safe Binary Document Review**: Stream student verification files directly from PostgreSQL `bytea` in 64 KB chunks with proper caching and security headers (`Cache-Control: private, no-store`).
- **Statutory Refund Governance**: Enable full administrative refunds under Egyptian Consumer Protection Law 181/2018 within Django Admin, recording ledger adjustments with forward-compatible settlement tags.
- **Immutable Audit Logging**: Record all staff administrative create, update, delete, and refund actions in `AuditLogEntry`.
- **Catalog Pricing Controls**: Restrict catalog price editing to SuperAdmins and purge Redis catalog caches within 50 ms of database commit.

### Non-Goals
- **Zero Staff Code in Public SPA**: Public React SPA builds must not contain staff UI, routes, or administrative API endpoints.
- **No External Payment Gateway Integration in Feature 006**: External Paymob refund API integration is deferred to Feature 008; Feature 006 governs platform ledger adjustments only.
- **No Student-Facing Refund Actions**: Students cannot initiate refunds from the client portal; all refunds are staff-administered.
- **No SMS/Email OTP**: Two-factor authentication is strictly restricted to RFC 6238 TOTP authenticators (Google Authenticator, Microsoft Authenticator, 1Password).

---

## 4. Proposed Architecture & Component Boundaries

### 4.1 Edge-to-Backend Architecture Topology

```mermaid
flowchart TD
    subgraph ClientLayer ["Client & Network Perimeter"]
        SPA["Public React SPA\n(Dedicated Frontend Server)"]
        StaffClient["Staff Browser\n(Office LAN / VPN Gateway)"]
        Scanner["Internet Scanner / Attacker"]
    end

    subgraph EdgeProxy ["Nginx Reverse Proxy (docker/nginx/nginx.conf)"]
        TrapFilter{"URI Path Check"}
        CIDRFilter{"STAFF_IP_ALLOWLIST Check"}
        NginxDrop["Return HTTP 404 Not Found"]
        NginxForbidden["Return HTTP 403 Forbidden"]
        ProxyPass["Forward with Sanitized Headers\nX-Forwarded-For, X-Real-IP"]
    end

    subgraph DjangoBackend ["Django Application Server (Gunicorn WSGI)"]
        IPMiddleware["common.middleware.StaffIPAllowlistMiddleware\n(Defense-in-Depth CIDR Verification)"]
        SessionMiddleware["authentication.infrastructure.middleware.StaffSessionIdleTimeoutMiddleware\n(60-min Inactivity, 300s Write-Throttled)"]
        StaffAdminSite["authentication.infrastructure.admin_site.StaffOTPAdminSite\n(Mounted at ADMIN_URL_PATH)"]
        
        subgraph AdminViews ["Admin Subsystems"]
            TOTPView["TOTP Challenge & QR Enrollment\n(django-otp / qrcode)"]
            DossierView["Student Dossier & Bytea Streaming\n(FileResponse 64KB Chunks)"]
            OrderAdmin["Order Lifecycle & Refund Action\n(Status State Machine, Law 181/2018)"]
            CatalogAdmin["ProductAdmin Price Mutation Hook\n(SuperAdmin Permission Guard)"]
        end
    end

    subgraph InfrastructureLayer ["Data & Cache Storage"]
        RedisStore[("Redis 7+\n- Composite Rate Limiters\n- Catalog Cache Store")]
        PgDatabase[("PostgreSQL 16+ (via PgBouncer)\n- authentication_user\n- otp_totp_totpdevice\n- authentication_audit_log\n- orders_order & orders_refund_record\n- common_document_vault (bytea)")]
    end

    StaffClient -->|Access ADMIN_URL_PATH| TrapFilter
    Scanner -->|Probing /admin/, /wp-admin/| TrapFilter
    TrapFilter -->|Matches Trapped Path| NginxDrop
    TrapFilter -->|Matches ADMIN_URL_PATH| CIDRFilter
    CIDRFilter -->|IP Not in STAFF_IP_ALLOWLIST| NginxForbidden
    CIDRFilter -->|IP in Allowlist| ProxyPass

    ProxyPass --> IPMiddleware
    IPMiddleware --> SessionMiddleware
    SessionMiddleware --> StaffAdminSite

    StaffAdminSite --> TOTPView
    StaffAdminSite --> DossierView
    StaffAdminSite --> OrderAdmin
    StaffAdminSite --> CatalogAdmin

    TOTPView <-->|Check / Increment Attempts| RedisStore
    TOTPView <-->|Verify Device Credentials| PgDatabase
    DossierView <-->|Stream bytea Chunks| PgDatabase
    OrderAdmin <-->|Persist State & Audit Rows| PgDatabase
    CatalogAdmin -->|on_commit Invalidate| RedisStore
    CatalogAdmin -->|Persist Price Updates| PgDatabase
```

### 4.2 Component Workflows & Lifecycles

#### Multi-Step TOTP Enrollment & Authentication
1. **Primary Authentication**: User submits username and password to `StaffOTPAdminSite.login`. Credentials are authenticated against `CustomUser` via Argon2id.
2. **Device Status Evaluation**:
   - If staff account has `is_totp_enabled=False`, redirect to setup view (`TOTPSetupView`). An unconfirmed `TOTPDevice` is created or reused, and base32 QR code is rendered alongside manual entry keys. Unconfirmed devices support a rate-limited "Regenerate QR Code" action.
   - If staff account has `is_totp_enabled=True`, redirect to challenge view (`TOTPChallengeView`).
3. **Throttled Verification**:
   - User submits 6-digit TOTP token.
   - Redis evaluates composite counter `staff_totp_fail:account:<user_id>:ip:<client_ip>` and aggregate CIDR counter `staff_totp_fail:ip:<client_ip>`.
   - If threshold exceeded, HTTP 429 is returned with `Retry-After`.
   - On valid token within $\pm 1$ step (30s) drift tolerance, `is_totp_enabled` is set to `True` (if enrolling), Redis failure counters are reset, and a 60-minute staff session cookie is issued.

#### Memory-Safe PostgreSQL `bytea` Binary Document Streaming
1. Admissions advisor requests applicant document preview (`inline`) or download (`attachment`).
2. `DocumentVaultRecordAdmin` verifies staff permissions and retrieves metadata (`filename`, `mime_type`, `file_size_bytes`).
3. Query fetches binary `file_data` from PostgreSQL `bytea`. Gunicorn buffers the payload (up to 5 MB) in Python process heap memory.
4. Django wraps `io.BytesIO(file_data)` in a 64 KB chunk generator yielded to `FileResponse`.
5. Nginx buffers response chunks to client with headers:
   - `Content-Disposition: inline; filename="{filename}"` (preview) or `attachment; filename="{filename}"` (download)
   - `Content-Type: {mime_type}`
   - `Cache-Control: private, no-store`

#### Administrative Refund Governance & Law 181/2018 State Machine
1. Staff advisor selects order with status `Paid` in Django Admin and triggers "Issue Administrative Refund".
2. System asserts order is in `Paid` status. Partial refunds are rejected (only 100% full order total is eligible).
3. Database transaction transitions order status `Paid` → `Refunded`.
4. `OrderRefundRecord` is created recording `order_id`, `amount_egp`, `reason`, `refunded_by_id`, and `settlement_type = 'MANUAL_LEDGER'`.
5. `AuditLogEntry` is appended capturing user, client IP, timestamp in `Africa/Cairo`, and mutation details.

---

## 5. Alternatives Considered

| Dimension | Alternative Considered | Selected Architecture | Rejection Rationale & Technical Trade-offs |
| :--- | :--- | :--- | :--- |
| **Administrative UI** | Custom React SPA Staff Portal | Django Admin (`StaffOTPAdminSite`) | Building a custom React staff portal introduces massive duplicate frontend code, auth routing complexity, and violates Constitution Principle II (zero staff UI in public SPA). Django Admin provides production-ready form validation, permissions, and audit hooks natively. |
| **Two-Factor Engine** | SMS / Email OTP | RFC 6238 TOTP via `django-otp` | SMS/Email OTP depends on external telecom gateways, incurs per-message costs, has telecom latency, and is susceptible to SIM swapping. RFC 6238 TOTP is offline, zero-cost, standardized, and cryptographically secure. |
| **Document Storage** | Cloud Object Storage (AWS S3 / Cloudflare R2) | PostgreSQL `bytea` with Check Constraints | S3/R2 introduces third-party network latency, complex IAM credentials, and multi-system backup overhead. Storing files < 5 MB in PostgreSQL `bytea` satisfies Constitution Principle I (Single-ORM persistence), ACID consistency, and atomic database backups. |
| **Rate-Limiting Model** | Flat IP-Level Binary Lockout | Composite `(user, IP)` Throttling with Tarpitting | Flat IP lockout behind corporate NAT or VPN gateways causes collateral denial of service for all staff when one user fails. Composite keying with progressive backpressure stops attacks while preserving multi-user office egress. |
| **Session Inactivity** | Unthrottled Database Session Touch | 300-Second Write-Throttled Middleware | Updating `last_activity` in PostgreSQL `django_session` on every HTTP turn causes massive WAL churn and row locks. Throttling writes to 5-minute intervals reduces database write load by > 90% while enforcing 60-minute inactivity. |

---

## 6. Architectural Risks & Mitigations

| Risk ID | Threat & Failure Mode | Severity | Architectural Mitigation & Recovery Strategy |
| :--- | :--- | :---: | :--- |
| **TM-001** | **Unauthenticated Targeted Staff Lockout**: Attacker repeatedly submits bad TOTP tokens for known staff email to trip lockout. | High | Rate-limiting uses composite keying `(user_id, client_ip)` with progressive delays (1s, 2s, 4s) instead of immediate global account lockout. Emergency CLI command `python manage.py reset_totp_device <email>` provided for host operators. |
| **TM-002** | **Corporate NAT Collateral Lockout**: Multiple staff behind shared VPN/office IP locked out by single user's errors. | High | High aggregate IP threshold (50 failures/15 min) dedicated solely to high-frequency automated credential stuffing, combined with composite per-user counters. |
| **TM-005** | **Unattended Workstation Session Hijacking**: Advisor leaves administrative session open on shared or unmanaged office machine. | High | 60-minute rolling inactivity session timeout enforced by `StaffSessionIdleTimeoutMiddleware`. Inactive sessions flushed and purged. |
| **RSK-004** | **Stale Catalog Cache Inconsistency**: Price change committed in database while Redis retains stale pricing indefinitely. | Medium | Cache invalidation executed via `CatalogCacheService.invalidate_all()` bound strictly to `transaction.on_commit()` inside `ProductAdmin.save_model`. Upper-bound 1-hour TTL on Redis catalog keys. |
| **RSK-005** | **Gunicorn Heap Memory Exhaustion during Document Review**: Multiple advisors concurrently downloading 5 MB verification files. | Medium | Explicit memory budgeting allocating `(workers * 5 MB)` in container limits; documents streamed in 64 KB chunks via `FileResponse` to release wire buffers immediately. |

### Traceability Glossary
- `CMP-003`: Orders & Refund Management Subsystem.
- `CMP-005`: Administrative & Staff Operational Subsystem.
- `CMP-008`: Security, Two-Factor Authentication & Audit Subsystem.
- `RSK-004`: Distributed Cache Desynchronization Risk.
- `TM-001`: External Brute-Force & Credential Stuffing Threat.
- `TM-002`: Network Egress Denial of Service Threat.
- `TM-005`: Session Hijacking & Dormant Administrative Credential Threat.
- `Feature 006`: Current Staff Administration & Security Subsystem feature.
- `Feature 008`: Upcoming Paymob Payment Gateway Integration feature.

---

## 7. Technical Context

### 7.1 Runtime & Primary Dependencies
- **Language/Version**: Python 3.15.2, Django 6.1.3, TypeScript 5.8 / Node.js 26.13.1.
- **Dependencies**:
  - `django-otp>=1.5.0` (RFC 6238 TOTP two-factor authentication engine)
  - `qrcode>=7.4.2` (Base32 QR code generation for authenticator enrollment)
  - `argon2-cffi>=23.1.0` (Argon2id password hashing)
  - `psycopg[binary]>=3.2.3` (PostgreSQL 16+ database driver)
  - `redis>=6.1.0` (Cache store & rate-limiting counters)
- **Reused Codebase Utilities**:
  - Pure-Python magic-byte inspection via `backend/common/validators.py:validate_document_bytes` (no external `python-magic` C-library dependency).
  - Reverse proxy IP filtering via `backend/common/middleware.py:StaffIPAllowlistMiddleware`.
  - Redis catalog cache invalidation via `backend/catalog/infrastructure/cache.py:CatalogCacheService`.

### 7.2 Storage & Data Persistence
- **PostgreSQL 16+ via PgBouncer**:
  - `authentication_user`: UUID primary key, staff flags, Argon2 password hashes, `is_totp_enabled`.
  - `otp_totp_totpdevice`: RFC 6238 TOTP device keys, confirmed states, step tolerance.
  - `authentication_audit_log`: Immutable audit trail with timestamps in `Africa/Cairo`.
  - `orders_order` & `orders_order_item`: Order lifecycle tracking with monetary amounts in `NUMERIC(10, 2)`.
  - `orders_refund_record`: Administrative full refund records under Law 181/2018 with `settlement_type = 'MANUAL_LEDGER'`.
  - `common_document_vault`: Binary student verification files stored as `bytea` capped at 5 MB.
- **Redis 7+**:
  - Composite rate-limiting counters (`staff_totp_fail:account:<id>:ip:<ip>`, `staff_totp_fail:ip:<ip>`).
  - Catalog cache store (`catalog:products:*`, `catalog:categories:*`).

### 7.3 Performance Targets & Constraints
- **Performance Targets**:
  - Redis catalog cache invalidation latency < 50 ms (measured from SuperAdmin price save commit hook to Redis key deletion).
  - Throttling verification latency < 25 ms (measured for Redis counter lookup and increment during login evaluation).
  - Binary document streaming: 64 KB chunks delivered via `FileResponse` with process RAM budgeted for `(workers * 5 MB)`.
- **Constraints**:
  - 5 MB file size limit enforced at Nginx (`client_max_body_size 5M`) and PostgreSQL check constraint (`chk_doc_vault_size`).
  - 0 bytes of staff management UI, editing controls, or administrative paths in the compiled React SPA.
  - 60-minute staff administrative session inactivity timeout with 300-second write-throttling.
  - Failed TOTP verification throttling: composite lockout after 5 failed attempts per account/IP within 15 minutes.

---

## 8. Constitution Check

*GATE: Verified against [`.specify/memory/constitution.md`](file:///run/media/mahmoud-g-m/__Chaos__10011_11/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/.specify/memory/constitution.md).*

| Principle | Requirement / Rule | Status | Evaluation & Plan Details |
| :--- | :--- | :---: | :--- |
| **Principle I: Single-ORM PostgreSQL & Monetary Integrity** | All persistent data in PostgreSQL via Django ORM; EGP in `NUMERIC(10, 2)`; binary uploads in `bytea` capped at 5 MB (no S3/R2); Redis for cache/tasks only. | **PASS** | `Order`, `OrderItem`, `OrderRefundRecord`, `AuditLogEntry`, and `TOTPDevice` all use PostgreSQL via Django ORM. Monetary amounts stored as `NUMERIC(10, 2)`. Student documents stream from `bytea`. Redis used only for catalog cache and failed login rate limits. |
| **Principle II: Two-Server Architecture & Frontend Isolation** | Standalone React 19 SPA on dedicated frontend server; zero backend application logic or direct DB access on frontend; zero staff UI in public SPA. | **PASS** | The React SPA contains 0 bytes of staff admin UI or routes. All staff administration is hosted on the dedicated backend server inside Django Admin. |
| **Principle III: Security-First Auth, Staff Isolation & Transport Hardening** | Argon2 password hashing; database sessions; TOTP 2FA mandatory on unlinked, allowlisted admin path; login rate limiting; audit logging of staff mutations. | **PASS (Ratified)** | Staff accounts enforce Argon2 passwords and RFC 6238 TOTP 2FA. Nginx enforces IP allowlist (`STAFF_IP_ALLOWLIST`) and blocks probing paths. Composite throttling locks out after 5 failures in 15 min. Audit log records all create/update/delete/refund actions. 60-minute staff session idle timeout is ratified under Minor v2.1.0 amendment. |
| **Principle IV: Abstracted Payment Gateway & Refund Governance** | Refunds must be performed by staff in Django Admin; public SPA must not offer a refund action. | **PASS** | Order refund actions are restricted to Django Admin for full order amounts. Zero refund endpoints or controls exist in the client SPA. Refunds are platform ledger records with no external Paymob API calls in Feature 006. |
| **Principle V: Reproducible Topology & Observability** | Secrets from environment; `DEBUG=False` in staging/production; structured JSON logs; no passwords/secrets/session cookies in logs. | **PASS** | `ADMIN_URL_PATH` and `STAFF_IP_ALLOWLIST` injected via environment with Nginx `envsubst` templating. Structured JSON logs record failed attempts without TOTP secrets, passwords, or tokens. |
| **Principle VI: Bilingual RTL-Ready UX & Screen States** | English and Arabic RTL layouts in React SPA with 4 mandatory screen states. | **PASS** | Public SPA interfaces remain bilingual. Staff workflows use Django Admin with default operational locale. |
| **Principle VII: Modular Monolith & Clean Architecture** | Backend is single deployable modular monolith; modules use domain entities, application ports, infrastructure adapters; no cross-module private imports. | **PASS** | `authentication`, `catalog`, `common`, and `orders` maintain Clean Architecture boundaries with public service interfaces. |

> **Constitution Amendment Gate (Minor v2.1.0)**:  
> The 60-minute staff administrative session inactivity timeout exception to Principle III (which mandates 14 days for student sessions) is formally ratified in [`.specify/memory/constitution.md`](file:///run/media/mahmoud-g-m/__Chaos__10011_11/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/.specify/memory/constitution.md) under task T001 prior to middleware implementation.

---

## 9. Project Structure

### 9.1 Documentation Manifest
- [`specs/006-staff-admin-2fa/plan.md`](file:///run/media/mahmoud-g-m/__Chaos__10011_11/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/006-staff-admin-2fa/plan.md): This implementation plan
- [`specs/006-staff-admin-2fa/spec.md`](file:///run/media/mahmoud-g-m/__Chaos__10011_11/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/006-staff-admin-2fa/spec.md): Feature requirements and user stories
- [`specs/006-staff-admin-2fa/research.md`](file:///run/media/mahmoud-g-m/__Chaos__10011_11/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/006-staff-admin-2fa/research.md): Technical research & architectural decisions
- [`specs/006-staff-admin-2fa/data-model.md`](file:///run/media/mahmoud-g-m/__Chaos__10011_11/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/006-staff-admin-2fa/data-model.md): Schema, constraints, and state transitions
- [`specs/006-staff-admin-2fa/quickstart.md`](file:///run/media/mahmoud-g-m/__Chaos__10011_11/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/006-staff-admin-2fa/quickstart.md): Verification scenarios & test commands
- [`specs/006-staff-admin-2fa/contracts/staff-admin-security.json`](file:///run/media/mahmoud-g-m/__Chaos__10011_11/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/006-staff-admin-2fa/contracts/staff-admin-security.json): URL routing and administrative contracts
- [`specs/006-staff-admin-2fa/tasks.md`](file:///run/media/mahmoud-g-m/__Chaos__10011_11/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/specs/006-staff-admin-2fa/tasks.md): Implementation tasks breakdown

### 9.2 Source Code Layout

```text
backend/
├── authentication/
│   ├── application/
│   │   ├── totp_service.py                       # [CREATE] RFC 6238 TOTP enrollment, drift verification & QR generation
│   │   └── use_cases.py                          # [MODIFY] User authentication, session issuance
│   ├── infrastructure/
│   │   ├── admin.py                              # [MODIFY] UserAdmin, StudentDossierAdmin view, AuditLogEntryAdmin
│   │   ├── admin_site.py                         # [CREATE] StaffOTPAdminSite subclassing OTPAdminSite
│   │   ├── admin_views.py                        # [CREATE] TOTPSetupView (QR code, regeneration) & TOTPChallengeView
│   │   ├── audit.py                              # [CREATE] AuditLogMiddleware / ModelAdmin audit recording helpers
│   │   ├── middleware.py                         # [CREATE] StaffSessionIdleTimeoutMiddleware (300s write-throttled)
│   │   ├── models.py                             # [MODIFY] AuditLogEntry model, User.is_totp_enabled
│   │   ├── rate_limiters.py                      # [CREATE] Redis composite (user, IP) rate limiter & tarpitting
│   │   └── management/
│   │       └── commands/
│   │           └── reset_totp_device.py          # [CREATE] Host CLI recovery command to reset user TOTP device
│   ├── migrations/
│   │   └── 0003_audit_log_entry.py               # [CREATE] AuditLogEntry table migration
│   └── urls.py                                   # [MODIFY] Admin view routes
├── catalog/
│   ├── admin.py                                  # [MODIFY] ProductAdmin SuperAdmin price guard & on_commit cache purge
│   ├── infrastructure/
│   │   ├── cache.py                              # [REUSE] CatalogCacheService.invalidate_all()
│   │   └── models.py                             # [REUSE] Category, Product
│   └── models.py                                 # [REUSE] Root re-exports
├── common/
│   ├── admin.py                                  # [MODIFY] DocumentVaultRecordAdmin with 64KB chunked FileResponse streaming
│   ├── middleware.py                             # [REUSE] StaffIPAllowlistMiddleware (CIDR allowlist & probing traps)
│   ├── models.py                                 # [REUSE] DocumentVaultRecord, ApplicationErrorLog
│   ├── validators.py                             # [REUSE] Pure-Python validate_document_bytes (JPEG, PNG, PDF)
│   └── views.py                                  # [REUSE] HealthCheckView
├── orders/
│   ├── domain/
│   │   └── state_machine.py                      # [CREATE] Status transition invariants (Pending_Payment -> Cancelled, Paid -> Refunded)
│   ├── infrastructure/
│   │   ├── admin.py                              # [CREATE] OrderAdmin, OrderItemInline, OrderRefundRecordAdmin
│   │   └── models.py                             # [CREATE] Order, OrderItem, OrderRefundRecord (settlement_type)
│   ├── migrations/
│   │   └── 0001_initial.py                       # [CREATE] Orders and refund tables migration
│   ├── apps.py                                   # [CREATE] OrdersConfig
│   ├── models.py                                 # [CREATE] Root model re-exports for Django autodiscovery
│   └── __init__.py                               # [CREATE]
├── config/
│   ├── settings.py                               # [MODIFY] ADMIN_URL_PATH, STAFF_IP_ALLOWLIST, OTP config
│   └── urls.py                                   # [MODIFY] Mount StaffOTPAdminSite at settings.ADMIN_URL_PATH
├── tests/
│   ├── test_staff_admin_boundary.py              # [CREATE] Reverse proxy IP allowlist & probing path tests
│   ├── test_staff_totp_auth.py                   # [CREATE] TOTP enrollment, drift, composite lockout & CLI reset tests
│   ├── test_staff_dossier.py                     # [CREATE] Student dossier review & memory-safe bytea streaming tests
│   ├── test_staff_orders_refund.py               # [CREATE] Order status state transitions & Law 181/2018 refund tests
│   └── test_staff_audit_pricing.py               # [CREATE] Audit logging interception & cache invalidation tests
├── requirements.txt                              # [MODIFY] Pin django-otp>=1.5.0, qrcode>=7.4.2
└── pyproject.toml                                # [MODIFY] Pin dependencies
docker/
└── nginx/
    └── nginx.conf                                # [MODIFY] CIDR allowlist, probing traps (HTTP 404), header sanitization
frontend/
├── src/                                          # [REUSE] Public React SPA (verified 0 bytes of staff code)
└── tests/
    └── admin_isolation.test.ts                   # [CREATE] Static bundle scanner asserting 0 bytes of staff code
tests/
└── e2e/
    └── test_admin_totp.playwright.ts             # [CREATE] Playwright pre-release browser verification suite
```

---

## 10. Implementation Phases & Verification Checkpoints

### Phase 1: Environment Setup, Dependencies & Governance Ratification
- **Goal**: Ratify constitutional amendment, pin dependencies, scaffold orders module, and configure reverse proxy.
- **Tasks**:
  1. Record formal Constitution Amendment (Minor v2.1.0) in `.specify/memory/constitution.md` documenting the 60-minute staff administrative session idle timeout exception to Principle III (`T001`).
  2. Pin `django-otp>=1.5.0` and `qrcode>=7.4.2` in `requirements.txt` and `pyproject.toml` (`T002`).
  3. Configure `django_otp`, `ADMIN_URL_PATH`, and `STAFF_IP_ALLOWLIST` in `backend/config/settings.py` (`T003`).
  4. Scaffold `backend/orders/` app structure (`apps.py`, `models.py`, `__init__.py`) (`T004`).
  5. Update `docker/nginx/nginx.conf` with CIDR allowlist, header sanitization, and HTTP 404 probing traps (`T005`).
- **Exit Verification**: `pytest` passes existing test suites; Nginx config validates (`nginx -t`).

### Phase 2: Core Data Models & Database Migrations
- **Goal**: Implement ORM models and execute database migrations.
- **Tasks**:
  1. Implement `AuditLogEntry` model in `backend/authentication/infrastructure/models.py` (`T006`).
  2. Implement `Order`, `OrderItem`, and `OrderRefundRecord` with `settlement_type` in `backend/orders/infrastructure/models.py` (`T007`).
  3. Generate and apply migrations `0003_audit_log_entry.py` and `0001_initial.py` (`T008`).
  4. Implement Redis composite rate limiter in `backend/authentication/infrastructure/rate_limiters.py` (`T009`).
  5. Implement 300-second write-throttled `StaffSessionIdleTimeoutMiddleware` in `backend/authentication/infrastructure/middleware.py` (`T010`).
  6. Subclass and mount `StaffOTPAdminSite` in `backend/authentication/infrastructure/admin_site.py` (`T011`).
- **Exit Verification**: `python manage.py migrate --check` reports zero unapplied migrations; models instantiate in test harness.

### Phase 3: Route Protection & Boundary Defense (User Story 1 - MVP)
- **Goal**: Verify administrative isolation behind IP allowlist and honeypot traps.
- **Tasks**:
  1. Write integration tests in `backend/tests/test_staff_admin_boundary.py` (`T012`).
  2. Write bundle scanner test in `frontend/tests/admin_isolation.test.ts` (`T013`).
  3. Integrate defense-in-depth allowlist checks with `common.middleware.StaffIPAllowlistMiddleware` (`T014`).
  4. Verify HTTP 404 probing traps on `/admin/`, `/wp-admin/`, `/backend-admin/` (`T015`).
- **Exit Verification**: `pytest backend/tests/test_staff_admin_boundary.py` passes; `npm test admin_isolation` asserts 0 bytes of admin code in SPA.

### Phase 4: Mandatory TOTP Two-Factor Authentication (User Story 2)
- **Goal**: Implement RFC 6238 TOTP enrollment, verification, and rate-limited lockout.
- **Tasks**:
  1. Write unit and integration tests in `backend/tests/test_staff_totp_auth.py` (`T016`).
  2. Implement `TOTPService` in `backend/authentication/application/totp_service.py` (`T017`).
  3. Implement `TOTPSetupView` (with self-service QR regeneration) and `TOTPChallengeView` in `backend/authentication/infrastructure/admin_views.py` (`T018`).
  4. Implement emergency recovery CLI `backend/authentication/infrastructure/management/commands/reset_totp_device.py` (`T019`).
  5. Integrate composite rate limiting into `StaffOTPAdminSite.login` returning HTTP 429 (`T020`).
- **Exit Verification**: Full TOTP lifecycle passes with QR generation, drift tolerance ($\pm 1$), composite lockout, and CLI reset.

### Phase 5: Student Application Dossier & Memory-Safe Document Review (User Story 3)
- **Goal**: Enable staff to review applicant profiles and stream PostgreSQL `bytea` documents safely.
- **Tasks**:
  1. Write integration tests in `backend/tests/test_staff_dossier.py` (`T021`).
  2. Implement custom student dossier view in `backend/authentication/infrastructure/admin.py` (`T022`).
  3. Implement chunked 64 KB `FileResponse` preview/download handlers in `backend/common/admin.py` with `Cache-Control: private, no-store` (`T023`).
- **Exit Verification**: 5 MB file streams in 64 KB chunks without reverse-proxy buffering; dossier view does not pollute audit logs.

### Phase 6: Order Lifecycle State Machine & Statutory Refunds (User Story 4 & 5)
- **Goal**: Enforce order state transitions, full refunds under Law 181/2018, immutable audit logging, and SuperAdmin price controls.
- **Tasks**:
  1. Write tests for order state transitions and refunds in `backend/tests/test_staff_orders_refund.py` (`T024`).
  2. Implement order domain state transitions (`Pending_Payment` → `Cancelled`, `Paid` → `Refunded`) in `backend/orders/domain/state_machine.py` (`T025`).
  3. Implement `OrderAdmin` and full refund admin action in `backend/orders/infrastructure/admin.py` (`T026`).
  4. Write audit logging and price update tests in `backend/tests/test_staff_audit_pricing.py` (`T027`).
  5. Implement `AuditLogEntry` capture for mutations in `backend/authentication/infrastructure/audit.py` (`T028`).
  6. Restrict price edits to SuperAdmins and hook `CatalogCacheService.invalidate_all()` via `transaction.on_commit()` in `backend/catalog/admin.py` (`T029`, `T030`).
  7. Implement Playwright E2E verification suite in `tests/e2e/test_admin_totp.playwright.ts` (`T031`).
- **Exit Verification**: Full test suite (`pytest`) passes 100%; cache invalidates in < 50 ms; refunds append audit records.

---

## 11. Test Plan

### Test Suites & Scenarios

| Suite | File Path | Focus & Assertions |
| :--- | :--- | :--- |
| **Boundary & Reverse Proxy** | `backend/tests/test_staff_admin_boundary.py` | - Non-allowlisted IP returns HTTP 403 Forbidden.<br>- Allowlisted IP renders admin login view.<br>- Requests to `/admin/`, `/wp-admin/`, `/backend-admin/` return HTTP 404.<br>- Proxy header spoofing (`X-Forwarded-For` injection) rejected. |
| **Frontend Isolation** | `frontend/tests/admin_isolation.test.ts` | - Static scan of compiled React bundle verifies 0 matches for `ADMIN_URL_PATH`, `StaffOTPAdminSite`, or staff component names. |
| **TOTP 2FA Authentication** | `backend/tests/test_staff_totp_auth.py` | - Staff login redirects unconfirmed accounts to setup with valid QR code.<br>- Unconfirmed secret persists across page refresh; self-service regenerate generates new base32 key.<br>- Valid 6-digit code confirms device and sets `is_totp_enabled=True`.<br>- Clock drift accepted for steps $t-1, t, t+1$; rejected outside window.<br>- 5 failed attempts on composite `(user, IP)` triggers HTTP 429 with `Retry-After`.<br>- Host CLI `reset_totp_device <email>` resets credentials. |
| **Dossier & Document Streaming** | `backend/tests/test_staff_dossier.py` | - Advisor dossier inspection loads applicant orders and document list without audit logging.<br>- Preview endpoint returns `Content-Disposition: inline` and valid MIME type.<br>- Download endpoint returns `Content-Disposition: attachment; filename="{filename}"`.<br>- Chunked 64 KB delivery verified; response headers include `Cache-Control: private, no-store`. |
| **Order Lifecycle & Refunds** | `backend/tests/test_staff_orders_refund.py` | - `Pending_Payment` transitions to `Cancelled`; rejects refund.<br>- `Paid` transitions to `Refunded`; creates `OrderRefundRecord` with `settlement_type = 'MANUAL_LEDGER'`.<br>- Partial refunds rejected; only 100% total amount refunded under Law 181/2018.<br>- Invalid transitions (e.g. `Cancelled` → `Refunded`) raise validation error. |
| **Audit Logging & Pricing** | `backend/tests/test_staff_audit_pricing.py` | - Mutations (create, update, delete, refund) generate immutable `AuditLogEntry` with Cairo timestamps.<br>- Read queries generate zero audit rows.<br>- Non-SuperAdmin staff cannot edit product prices.<br>- SuperAdmin price save purges Redis catalog keys in < 50 ms via `transaction.on_commit()`. |
| **Playwright E2E Suite** | `tests/e2e/test_admin_totp.playwright.ts` | - Manual pre-release browser verification gate testing full browser login, QR scan simulation, TOTP token entry, and admin dashboard rendering. |

---

## 12. Complexity Tracking

| Deviation / Architectural Exception | Justification & Need | Simpler Alternative Rejected Because |
| :--- | :--- | :--- |
| **Staff Inactivity Timeout (60 min) Exception to Principle III** | Unattended staff workstations in remote or office environments pose an unauthorized data exposure risk for student passports and confidential records (`TM-005`). | Retaining a 14-day persistent session for administrative roles leaves unattended authenticated sessions vulnerable to physical or network hijacking. A formal Constitution Amendment ([Minor v2.1.0](file:///run/media/mahmoud-g-m/__Chaos__10011_11/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/.specify/memory/constitution.md)) ratifies a 60-minute rolling inactivity timeout for staff sessions while preserving 14 days for student sessions. |
| **Composite `(user, IP)` Throttling & Progressive Delays** | Attackers could distribute guessing across IP proxies, or multiple counselors could egress through a single corporate NAT/VPN IP (`TM-001`, `TM-002`). | Flat IP lockout causes collateral denial of service for all staff on shared office egress; flat account lockout enables unauthenticated DoS against known staff emails. Composite keying with tarpitting stops attacks without locking out innocent peers. |
| **Ledger-Only Administrative Refund with Forward-Compatible Tag** | Full refund recording compliance under Egyptian Consumer Protection Law 181/2018 must be functional in Django Admin before live payment gateway settlement is integrated in subsequent phases. | Delaying refund governance until payment gateway integration leaves staff order administration incomplete and prevents verification of immutable refund audit trails during Feature 006. Adding `settlement_type = 'MANUAL_LEDGER'` ensures clean automated migration in Feature 008. |
