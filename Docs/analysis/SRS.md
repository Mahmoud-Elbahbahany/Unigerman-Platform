# Software Requirements Specification (SRS)
## System: UniGerman Platform
> Version: 2.0 · Date: 2026-11-23 · Author: AI Systems Analyst · Depth: Standard  
> Technical Stack Specification: React 19.3 (Vite SPA) · Tailwind CSS · Python 3.15.2 · Django 6.1.3 (DRF) · PostgreSQL 16+ · PgBouncer · Celery · Redis · Paymob  
> Inputs: Product Choices Technical Specification (2026-11-23), `Docs/analysis/BRD.md`, `Docs/analysis/adr/ADR-001` through `ADR-004`

---

## 1. Introduction

### 1.1 Purpose
This Software Requirements Specification (SRS) establishes the definitive technical requirements for the **UniGerman Platform** (`https://unigerman.education/`). It details the functional behaviors, operational constraints, integration protocols, and data models for a decoupled architecture consisting of a **React 19.3 + Vite Single Page Application (SPA)** and a separate **Django 6.1 REST Framework** backend service.

### 1.2 Scope
The software system encompasses:
- **Public Client SPA:** React 19.3.1 + Vite SPA in TypeScript strict mode, styled with Tailwind CSS (designed mobile-first at 375px), localized via `react-i18next` (English and Arabic RTL), routed via React Router, and cached using TanStack Query.
- **Backend API Service:** Python 3.15.2 running Django 6.1.3 and Django REST Framework (DRF), deployed via Gunicorn behind Nginx.
- **Data & Concurrency Layer:** PostgreSQL 16+ managed solely via Django ORM and migrations, fronted by PgBouncer connection pooling. Uploaded files stored as `bytea` in PostgreSQL.
- **Asynchronous Processing:** Celery workers backed by Redis for background email dispatch and payment reconciliation.
- **Payments:** Paymob Unified Checkout integrated behind a pluggable gateway abstraction, enforcing Paymob HMAC-SHA512 verification. All money stored as `NUMERIC(10, 2)` and transmitted as decimal strings.
- **Staff Administration:** Hardened Django admin with mandatory TOTP 2FA, accessible only via an unlinked, allowlisted URL path or IP.

### 1.3 Definitions & Acronyms
- **DRF:** Django REST Framework (JSON HTTP API layer).
- **HMAC:** Hash-based Message Authentication Code (SHA-512).
- **NUMERIC(10, 2):** Exact fixed-precision SQL decimal data type preserving piasters without floating-point error.
- **PgBouncer:** Lightweight connection pooler for PostgreSQL.
- **RTL:** Right-to-Left script orientation (Arabic).
- **SPA:** Single Page Application.
- **TOTP:** Time-based One-Time Password (RFC 6238).

---

## 2. Overall Description

### 2.1 Product Perspective — C4 Level 1 System Context

```mermaid
flowchart TD
    subgraph Users ["Human Actors"]
        Student["Egyptian Student / Applicant<br/>(Mobile / Desktop Browser)"]
        Parent["Parent / Sponsor<br/>(Payer)"]
        Dean["University Dean / Partner<br/>(Institutional)"]
        Staff["UniGerman Staff & Advisors<br/>(Django Admin + TOTP 2FA)"]
    end

    subgraph SystemBoundary ["UniGerman System Boundary (Docker Compose)"]
        Nginx["Nginx Reverse Proxy & TLS<br/>(Static SPA Host & API Proxy)"]
        ReactApp["React 19.3 Vite SPA<br/>(Tailwind, TanStack Query, i18next)"]
        DjangoAPI["Django 6.1 DRF API Service<br/>(Python 3.15.2, Argon2 Auth, Celery)"]
        PostgresDB[("PostgreSQL 16+ Database<br/>(PgBouncer, NUMERIC Money, bytea Files)")]
        RedisBroker[("Redis<br/>(Cache-Aside & Celery Broker)")]
    end

    subgraph ExternalSystems ["External Integration Services"]
        Paymob["Paymob Payment Rails<br/>(Cards, Meeza, Wallets, Fawry)"]
        SMTPMail["Transactional SMTP Server<br/>(TLS - Brevo / Resend)"]
        Sentry["Sentry Error Monitoring<br/>(Browser & Django Logging)"]
    end

    Student -->|"Accesses via HTTPS"| Nginx
    Parent -->|"Accesses via HTTPS"| Nginx
    Dean -->|"Submits partnership leads"| Nginx
    Staff -->|"Accesses /staff-admin/ via 2FA"| Nginx

    Nginx -->|"Serves SPA assets"| ReactApp
    Nginx -->|"Proxies /api/ and admin"| DjangoAPI
    ReactApp -->|"REST API (JSON + CSRF)"| DjangoAPI
    DjangoAPI -->|"Port 6432 (Pool)"| PostgresDB
    DjangoAPI -->|"Cache & Tasks"| RedisBroker
    DjangoAPI -->|"Initiates Checkout & Receives Webhooks"| Paymob
    DjangoAPI -->|"Dispatches Receipts via Celery"| SMTPMail
    ReactApp & DjangoAPI -.->|"Reports exceptions"| Sentry
```

### 2.2 User Classes & Permissions Matrix

| User Class | Description | Authentication Method | Permitted System Actions |
| :--- | :--- | :--- | :--- |
| **Anonymous Visitor** | Prospective students and parents browsing options. | None (Session cookie only) | Browse 100 products, filter categories, add items to cart, submit `/contact` leads, view legal policies. |
| **Registered Student** | Authenticated student applicant. | Django session (Email + Password, Argon2) | Manage cart, submit checkout, pay via Paymob, view `/profile` and order history. |
| **Staff Member / Advisor** | UniGerman internal counselors and intake managers. | Django session + TOTP 2FA (Allowlisted path) | Access Django admin, view student dossiers, manage order statuses, review inquiries. |
| **SuperAdmin** | Technical administrators and platform owners. | Django session + TOTP 2FA (Allowlisted path) | Manage catalog items, update EGP pricing, configure staff accounts, inspect audit logs. |

### 2.3 Operating Environment & Stack Pinning
- **Python:** 3.15.2 (Latest stable release).
- **Django:** 6.1.3 (Official release with November 2026 security patch).
- **Node.js:** 26.13.1 LTS ("Lithium") for SPA build and CI pipelines.
- **React:** 19.3.1 and `react-dom` 19.3.1.
- **PostgreSQL:** 16+ in Docker, connection-pooled via PgBouncer.
- **Cache & Message Broker:** Redis 7+.
- **Process Supervisor:** Docker Compose running Nginx, Django (Gunicorn), Celery worker, PostgreSQL, PgBouncer, and Redis.

### 2.4 Explicit Technology Exclusions
The platform explicitly **does not** utilize: SvelteKit, Next.js, Prisma, Drizzle, SQLAlchemy, Alembic, PocketBase, SQLite as primary DB, Cloudflare R2, AWS S3, MinIO (file bytes reside in PostgreSQL), Stripe as first provider, GraphQL, float/double columns for money, or staff interfaces inside the public React SPA.

---

## 3. System Features & Functional Requirements

### 3.1 Course & Service Catalog (`BR-001`, `BR-009`)

#### Functional Requirements

| FR ID | Requirement Statement | Priority | MoSCoW | Acceptance Criteria | Traces To |
| :---: | :--- | :---: | :---: | :--- | :---: |
| **FR-001** | The Django REST API shall serve all 100 educational service products across 11 standardized categories via `GET /api/v1/products/` with Redis cache-aside caching. | Critical | Must | JSON payload returns all products; updates to catalog invalidate Redis cache immediately. | `BR-001`, `CMP-002` |
| **FR-002** | The React SPA shall render the catalog using TanStack Query, providing explicit *loading*, *empty*, *error*, and *success* states for every screen. | Critical | Must | Direct navigation to `/products/:slug` loads product details via TanStack Query without 404 race conditions. | `BR-001`, `BR-009`, `CMP-001` |
| **FR-003** | The catalog UI shall provide single-select category filtering across 11 category pills, resetting to all products when the active pill is toggled. | High | Must | Category pills filter products in client memory instantly (< 20ms). | `BR-001`, `CMP-001` |
| **FR-004** | The interface shall provide comprehensive dual-language localization (English and Arabic RTL) using `react-i18next` and Tailwind CSS, designing mobile-first at 375px with zero horizontal scroll. | Critical | Must | Toggling language updates layout direction dynamically; no horizontal scroll on 375px viewports. | `BR-001`, `CMP-001` |

---

### 3.2 Dynamic Cart, Checkout & Paymob Gateway (`BR-002`, `BR-003`, `BR-004`)

#### Functional Requirements

| FR ID | Requirement Statement | Priority | MoSCoW | Acceptance Criteria | Traces To |
| :---: | :--- | :---: | :---: | :--- | :---: |
| **FR-005** | The React SPA shall maintain client cart state that initializes completely empty (`[]`) for new sessions, providing `- 1 +` quantity stepping on product pages and inline item removal on `/create-order`. | Critical | Must | Fresh browser session shows 0 items; items can be added, stepped, or deleted directly in checkout order summary. | `BR-002`, `BR-003`, `CMP-001` |
| **FR-006** | The checkout form shall be managed via React Hook Form with Zod client validation, requiring explicit, affirmative (unchecked by default) consent to terms and refund policies. | High | Must | Form prevents submission if required fields are missing or terms box is unchecked. | `BR-003`, `BR-007`, `CMP-001` |
| **FR-007** | The Django API shall validate every checkout request, independently recalculating line-item prices and totals against PostgreSQL `NUMERIC(10, 2)` columns, rejecting any client-tampered totals. | Critical | Must | Order totals computed on server; API transmits amounts as decimal strings; SPA does no JS float math. | `BR-003`, `BR-004`, `CMP-003` |
| **FR-008** | The payment engine shall implement a pluggable `PaymentGateway` abstraction interface, utilizing Paymob as the primary gateway to generate unified checkout sessions. | Critical | Must | Calling `/api/v1/checkout/` creates an order in `Pending_Payment` and returns a Paymob checkout URL/token. | `BR-004`, `CMP-003` |
| **FR-009** | The Django backend shall process Paymob webhook notifications at `/api/v1/webhooks/paymob/`, accepting them **only after verifying the Paymob HMAC-SHA512 signature**. | Critical | Must | Invalid HMAC returns HTTP 401; valid HMAC updates order to `Paid` idempotently inside a DB transaction. | `BR-004`, `CMP-003` |
| **FR-010** | Post-payment workflows (sending customer receipt emails via SMTP and notifying staff) shall be dispatched to background **Celery workers** using Redis as the message broker. | High | Must | Webhook responds with HTTP 200 in < 50ms; receipt emails are dispatched asynchronously by Celery. | `BR-004`, `CMP-007` |

---

### 3.3 Authentication, Student Profile & Staff Admin (`BR-005`, `BR-007`)

#### Functional Requirements

| FR ID | Requirement Statement | Priority | MoSCoW | Acceptance Criteria | Traces To |
| :---: | :--- | :---: | :---: | :--- | :---: |
| **FR-011** | The system shall enforce Django session authentication (Email + Password) with **Argon2 password hashing**, issuing `Secure`, `HttpOnly`, `SameSite=Lax` cookies with CSRF token verification on state-changing requests. | Critical | Must | Passwords hashed with Argon2; no long-lived JWTs stored in `localStorage`; CSRF header validated on all POST/PUT/DELETE. | `BR-005`, `CMP-005` |
| **FR-012** | The backend shall enforce login rate limits to mitigate brute-force credential stuffing attacks. | High | Must | Exceeding 5 failed login attempts in 5 minutes locks IP/account temporarily with HTTP 429 Too Many Requests. | `BR-005`, `CMP-005` |
| **FR-013** | The system shall provide a `/forgot-password` flow generating single-use, time-limited password reset tokens dispatched via Celery SMTP workers. | High | Must | Reset tokens expire in 60 minutes; reset link allows setting new Argon2-hashed password. | `BR-005`, `CMP-005` |
| **FR-014** | Staff administrative editing shall be provided exclusively via Django admin, accessible only on an unlinked, allowlisted URL path or IP, with mandatory **TOTP two-factor authentication (2FA)** on all staff accounts. | Critical | Must | Django admin is not linked in public SPA menu; staff login requires valid TOTP token; non-allowlisted IPs are blocked by Nginx. | `BR-005`, `CMP-005` |
| **FR-015** | Student uploaded documents (passports, academic certificates) shall be stored as binary data (`bytea`) directly in PostgreSQL, with upload size caps enforced at Nginx (max 5MB) and Django. | High | Must | Files validated for MIME type and size; stored securely in PostgreSQL without external S3/R2 dependencies. | `BR-007`, `CMP-004` |

---

### 3.4 Institutional Partnerships & Lead Inquiries (`BR-006`, `BR-008`, `BR-010`)

#### Functional Requirements

| FR ID | Requirement Statement | Priority | MoSCoW | Acceptance Criteria | Traces To |
| :---: | :--- | :---: | :---: | :--- | :---: |
| **FR-016** | The React SPA shall render the Institutional Partnerships portal (`/partnerships`) with interactive tabs for Schools and Universities, showcasing the 8-step German Faculty blueprint in English and Arabic. | High | Must | Tab switching is instant in client; 8-step roadmap renders all phases clearly in both languages. | `BR-006`, `CMP-001` |
| **FR-017** | The system shall provide corporate service promotional sections on `/services` for Car Trading (`#cars`), Agricultural Investment (`#agriculture`), and Exhibition Management (`#events`). | Medium | Should | Direct fragment navigation to `#cars` or `#agriculture` scrolls cleanly into view without hydration errors. | `BR-008`, `CMP-001` |
| **FR-018** | Inquiries submitted via `/contact` shall be validated by Zod and DRF, stored in PostgreSQL, and queued for administrative notification via Celery. | Medium | Should | Contact submissions return success feedback to user and dispatch notification to staff inboxes. | `BR-010`, `CMP-006` |

---

## 4. Non-Functional Requirements (NFRs)

| NFR ID | Category | Requirement Statement | Target Metric | Verification Method | Traces To |
| :---: | :--- | :--- | :---: | :--- | :---: |
| **NFR-001** | Performance | React SPA First Contentful Paint (FCP) and initial bundle size. | **FCP < 1.2s; Gzipped JS < 250 KB** | Lighthouse audit on 4G throttle; Vite bundle analyzer. | `BR-001`, `BR-009` |
| **NFR-002** | Mobile-First UX | Responsive layout without horizontal overflow on small devices. | **Zero horizontal scroll at 375px width** | Playwright viewport tests across 375px, 768px, and 1280px. | `BR-001`, `BR-003` |
| **NFR-003** | Reliability | Data persistence and monetary rounding integrity. | **PostgreSQL NUMERIC(10, 2); Zero piaster rounding loss** | pytest unit and regression test suite covering monetary calculations. | `BR-003`, `BR-004` |
| **NFR-004** | Security | Cryptographic standards and security headers. | **Argon2 password hashing; Paymob HMAC-SHA512; Nginx HSTS, CSP, X-Frame-Options: DENY** | Django security check (`manage.py check --deploy`); Mozilla Observatory A rating. | `BR-004`, `BR-005` |
| **NFR-005** | Test Coverage | Automated test suites for backend, frontend, and critical flows. | **pytest (API/payments), Vitest (React units), Playwright (E2E checkout)** | GitHub Actions CI pipeline executing on every pull request. | All BRs |
| **NFR-006** | Error Observability| Real-time exception capture and error boundary reporting. | **Sentry browser & Django SDKs with PII/card data scrubbing** | Sentry dashboard verification under simulated error conditions. | All BRs |
| **NFR-007** | Backup & Recovery | PostgreSQL database backup schedule and restore validation. | **Daily off-volume backups; RPO < 24h; RTO < 2h** | Automated backup cron script and documented restore drills. | `NFR-003` |

---

## 5. PostgreSQL Relational Data Requirements (Django ORM)

### 5.1 Django Model Definitions

```python
# models.py (Django 6.1 ORM Schema)
import uuid
from django.db import models
from django.contrib.auth.models import AbstractUser

class User(AbstractUser):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email = models.EmailField(unique=True)
    phone = models.CharField(max_length=32, blank=True)
    is_totp_enabled = models.BooleanField(default=False)
    
    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['username']

class Category(models.Model):
    id = models.CharField(max_length=64, primary_key=True)
    name_en = models.CharField(max_length=128)
    name_ar = models.CharField(max_length=128)
    sort_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ['sort_order']

class Product(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    slug = models.SlugField(max_length=255, unique=True)
    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name='products')
    title_en = models.CharField(max_length=255)
    title_ar = models.CharField(max_length=255)
    description_en = models.TextField()
    description_ar = models.TextField()
    price_egp = models.DecimalField(max_digits=10, decimal_places=2)  # Strict NUMERIC(10, 2)
    image_data = models.BinaryField(null=True, blank=True)  # bytea storage in PostgreSQL
    image_mime_type = models.CharField(max_length=64, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

class Order(models.Model):
    class Status(models.TextChoices):
        DRAFT = 'Draft', 'Draft'
        PENDING_PAYMENT = 'Pending_Payment', 'Pending Payment'
        PAID = 'Paid', 'Paid'
        CANCELLED = 'Cancelled', 'Cancelled'
        FAILED = 'Failed', 'Failed'
        REFUNDED = 'Refunded', 'Refunded'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='orders')
    order_number = models.CharField(max_length=64, unique=True)
    status = models.CharField(max_length=32, choices=Status.choices, default=Status.PENDING_PAYMENT)
    total_amount_egp = models.DecimalField(max_digits=10, decimal_places=2)  # Fixed scale 2
    customer_first_name = models.CharField(max_length=128)
    customer_last_name = models.CharField(max_length=128)
    customer_email = models.EmailField()
    customer_phone = models.CharField(max_length=32)
    billing_address = models.TextField()
    billing_country = models.CharField(max_length=64, default='Egypt')
    terms_agreed = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    paid_at = models.DateTimeField(null=True, blank=True)

class OrderItem(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='items')
    product = models.ForeignKey(Product, on_delete=models.PROTECT)
    quantity = models.PositiveIntegerField(default=1)
    unit_price_egp = models.DecimalField(max_digits=10, decimal_places=2)
    line_total_egp = models.DecimalField(max_digits=10, decimal_places=2)

class PaymentTransaction(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='transactions')
    gateway = models.CharField(max_length=32, default='paymob')
    gateway_transaction_id = models.CharField(max_length=128, unique=True, null=True, blank=True)
    payment_method = models.CharField(max_length=64, blank=True)
    amount_cents = models.PositiveIntegerField()
    currency = models.CharField(max_length=8, default='EGP')
    status = models.CharField(max_length=32)
    raw_webhook_payload = models.JSONField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

class StudentDocument(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='documents')
    document_type = models.CharField(max_length=64)
    file_name = models.CharField(max_length=255)
    file_data = models.BinaryField()  # Stored in PostgreSQL bytea
    file_size_bytes = models.PositiveIntegerField()
    mime_type = models.CharField(max_length=64)
    uploaded_at = models.DateTimeField(auto_now_add=True)
```

---

## 6. External Interfaces & Deployment

- **Client-to-Backend Protocol:** HTTPS REST API returning JSON with session cookies (`HttpOnly; Secure; SameSite=Lax`) and `X-CSRFToken` request headers.
- **Paymob Integration:** HTTPS REST API for intention creation; incoming HTTPS POST for HMAC-SHA512 webhook notifications.
- **Deployment Topology:** Single Docker Compose stack containing Nginx, Django Gunicorn, Celery, PostgreSQL 16+, PgBouncer, and Redis.

---

## Revision History

| Version | Date | Author | Description of Changes |
| :---: | :---: | :--- | :--- |
| **1.0** | 2026-11-23 | AI Systems Analyst | Initial SRS generated. |
| **2.0** | 2026-11-23 | AI Systems Analyst | Major update aligning with authoritative Tech Stack: React 19.3 + Vite SPA, Tailwind CSS, Django 6.1 DRF, PostgreSQL 16 with PgBouncer, Celery workers, Redis, NUMERIC(10, 2) money, bytea uploads, and TOTP 2FA. |
