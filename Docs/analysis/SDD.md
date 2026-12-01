# System Design Document (SDD)
## System: UniGerman Platform
> Version: 2.0 · Date: 2026-11-23 · Author: AI Lead Software Architect · Depth: Standard  
> Technical Stack Specification: React 19.3 (Vite SPA) · Tailwind CSS · Python 3.15.2 · Django 6.1.3 (DRF) · PostgreSQL 16+ · PgBouncer · Celery · Redis · Paymob  
> Inputs: Product Choices Technical Specification (2026-11-23), `Docs/analysis/BRD.md`, `Docs/analysis/SRS.md`, `Docs/analysis/adr/ADR-001` through `ADR-004`

---

## 1. Introduction

### 1.1 Purpose
This System Design Document (SDD) defines the comprehensive software architecture, container layout, component structure, relational data models, security threat models (STRIDE), and operational deployment topology for the **UniGerman Platform** (`https://unigerman.education/`).

### 1.2 Core Architectural Principles
1. **Decoupled Architecture with Strict Separation:** The public web experience is a high-performance **React 19.3 + Vite SPA** served statically by Nginx. All business logic, transaction handling, and data persistence reside exclusively in a separate **Django 6.1 REST Framework** service. The SPA never communicates directly with the database.
2. **Fixed-Precision Monetary Accounting:** All monetary values are strictly modeled using **`PostgreSQL NUMERIC(10, 2)`** (never `float` or `double`). APIs serialize money as decimal strings; the SPA never performs floating-point arithmetic with native JavaScript numbers.
3. **Pluggable Payment Gateway Abstraction:** The e-commerce order engine integrates Paymob behind a standardized `PaymentGateway` interface, enabling future payment providers without altering order state transitions. Webhooks are accepted only after verifying Paymob HMAC-SHA512 signatures.
4. **Asynchronous Follow-up Processing:** Long-running post-payment actions (SMTP receipt generation, staff notifications) are offloaded to **Celery workers** via a **Redis** message broker, keeping API webhook response latency under 50ms.
5. **Hardened Staff Administration:** Content and order management are handled through the native Django admin, accessible only on an allowlisted URL path/IP and protected by mandatory **TOTP two-factor authentication (2FA)**. No staff UI is exposed inside the public React SPA in v1.

---

## 2. Architecture Overview

### 2.1 C4 Level 2 — Container Diagram

```mermaid
flowchart TD
    subgraph ClientLayer ["Client Browser"]
        SPA["React 19.3 + Vite SPA<br/>(Tailwind CSS, TanStack Query, react-i18next)"]
    end

    subgraph HostContainer ["Production Host (Docker Compose)"]
        Nginx["Nginx Reverse Proxy & TLS<br/>- Let's Encrypt TLS<br/>- Serves Compiled React SPA<br/>- Enforces HSTS, CSP, Frame Denial<br/>- Proxies /api/ and Allowlisted Admin"]

        DjangoApp["Django 6.1 Application Server<br/>(Python 3.15.2 + Gunicorn)<br/>- Django REST Framework (JSON)<br/>- Argon2 Session Auth & CSRF<br/>- Paymob Gateway Abstraction"]

        CeleryApp["Celery Worker Process<br/>- Async SMTP Receipt Delivery<br/>- Paymob Payment Reconciliation"]

        PgBouncer["PgBouncer Connection Pooler<br/>(Port 6432)"]

        PostgresDB[("PostgreSQL 16+ Database<br/>- Django ORM Models<br/>- NUMERIC(10, 2) Monetary Columns<br/>- bytea File Upload Storage")]

        RedisServer[("Redis Server<br/>- Catalog Cache-Aside<br/>- Celery Task Message Broker")]
    end

    subgraph ExternalServices ["External Systems"]
        Paymob["Paymob Payment Rails<br/>(Cards, Meeza, Mobile Wallets, Fawry)"]
        MailServer["Transactional SMTP Provider<br/>(TLS - Brevo / Resend)"]
        SentryMonitoring["Sentry Monitoring<br/>(Browser & Django Error Tracking)"]
    end

    SPA <-->|"HTTPS (JSON + CSRF)"| Nginx
    Nginx -->|"Static files"| SPA
    Nginx <-->|"Reverse Proxy (/api/ & /staff-admin/)"| DjangoApp
    DjangoApp <-->|"TCP Pool"| PgBouncer
    PgBouncer <--> PostgresDB
    DjangoApp <-->|"Cache / Queue"| RedisServer
    CeleryApp <-->|"Consumes tasks"| RedisServer
    CeleryApp -->|"Dispatches Emails via TLS"| MailServer
    DjangoApp -->|"Initiates Checkout Intention"| Paymob
    Paymob -->|"HMAC-Signed Webhooks"| Nginx
    SPA & DjangoApp -.->|"Error Reports"| SentryMonitoring
```

### 2.2 Key Architecture Decision Records (ADRs)

| ADR ID | Title | Status | Core Impact |
| :---: | :--- | :---: | :--- |
| **[ADR-001](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/Docs/analysis/adr/ADR-001-database-migration-to-postgresql.md)** | PostgreSQL 16+ Migration with Django ORM & PgBouncer | **Accepted** | Enterprise ACID compliance, row locking, `NUMERIC(10, 2)` monetary precision, and `bytea` file storage. |
| **[ADR-002](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/Docs/analysis/adr/ADR-002-react-spa-and-django-drf-api-architecture.md)** | Decoupled React 19.3 SPA & Django 6.1 DRF Backend | **Accepted** | Clean separation of concerns, TanStack Query caching, Argon2 session auth, and hardened staff Django admin with TOTP 2FA. |
| **[ADR-003](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/Docs/analysis/adr/ADR-003-paymob-payment-gateway-integration.md)** | Paymob Gateway Abstraction & Celery Async Workers | **Accepted** | Native Egyptian payment rails (Meeza, Wallets, Fawry), HMAC webhook security, and asynchronous receipt delivery via Celery. |
| **[ADR-004](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/Docs/analysis/adr/ADR-004-docker-compose-production-topology.md)** | Production & Staging Topology via Docker Compose | **Accepted** | Reproducible multi-container stack: Nginx, Django Gunicorn, Celery, PostgreSQL 16, PgBouncer, Redis. |

---

## 3. Technology Stack Specification

| Tier | Component / Technology | Exact Pinned Version | Architectural Role | ADR |
| :--- | :--- | :---: | :--- | :---: |
| **Frontend Runtime** | Node.js (LTS "Lithium") | **26.13.1 LTS** | Tooling, build pipeline, and GitHub Actions CI. | `ADR-002` |
| **Frontend Framework**| React & React DOM | **19.3.1** | Component rendering and client interactivity in TypeScript strict mode. | `ADR-002` |
| **Frontend Build Tool**| Vite | Latest 5.x | High-speed ESM development and optimized production bundling. | `ADR-002` |
| **Frontend Routing** | React Router | Latest 6.x / 7.x | Declarative client-side routing. | `ADR-002` |
| **Data Fetching / Cache**| TanStack Query | Latest 5.x | Server state management, caching, prefetching, and loading/error states. | `ADR-002` |
| **Forms & Validation** | React Hook Form + Zod | Latest | Form state handling with strict client-side schema validation. | `ADR-002` |
| **Localization (i18n)**| `react-i18next` | Latest | Bilingual (EN/AR) string translation and dynamic RTL direction switching. | `ADR-002` |
| **Styling Engine** | Tailwind CSS | Latest 3.x / 4.x | Mobile-first utility styling designed at 375px with zero horizontal scroll. | `ADR-002` |
| **Backend Language** | Python | **3.15.2** | Core language runtime for Django API service. | `ADR-002` |
| **Web Framework** | Django | **6.1.3** | Web application framework (November 2026 official security release). | `ADR-002` |
| **API Framework** | Django REST Framework | Latest 3.15+ | Serializers, authentication classes, permissions, and JSON responses. | `ADR-002` |
| **Database** | PostgreSQL | **16+** | Relational ACID database engine with row-level locking. | `ADR-001` |
| **Connection Pooler** | PgBouncer | Latest | Connection pooling between Django Gunicorn workers and PostgreSQL. | `ADR-001` |
| **Data Layer / ORM** | Django ORM | Built-in | Single data access layer and migration tool. (No SQLAlchemy/Alembic). | `ADR-001` |
| **Cache & Broker** | Redis | 7+ | Cache-aside for catalog JSON and Celery task broker. | `ADR-001` |
| **Async Task Queue** | Celery | Latest 5.x | Background worker executing payment follow-ups and SMTP receipt emails. | `ADR-003` |
| **WSGI Server** | Gunicorn | Latest | Production WSGI server hosting Django behind Nginx. | `ADR-004` |
| **Reverse Proxy / TLS** | Nginx | Latest Alpine | Static SPA host, Let's Encrypt TLS termination, security headers, upload caps. | `ADR-004` |

---

## 4. Component Design

### 4.1 Component Inventory

```mermaid
flowchart TD
    subgraph FrontendComponents ["React 19.3 SPA Modules (CMP-001)"]
        CatalogView["Catalog & Filter View (TanStack Query)"]
        CartStore["Cart Store & Stepper Controls"]
        CheckoutView["Checkout View (React Hook Form + Zod)"]
        PartnershipView["Partnerships View (Schools / Universities Tabs)"]
        AuthView["Auth & Profile Views"]
    end

    subgraph BackendComponents ["Django 6.1 Backend Modules"]
        CMP002["CMP-002: DRF API Layer<br/>(Serializers, Views, Permissions)"]
        CMP003["CMP-003: Order & Payment Engine<br/>(Gateway Abstraction, Paymob Integration)"]
        CMP004["CMP-004: Persistence Layer<br/>(Django ORM, NUMERIC Money, bytea Files)"]
        CMP005["CMP-005: Security & Admin Subsystem<br/>(Argon2, CSRF, Django Admin + TOTP 2FA)"]
        CMP006["CMP-006: Lead & Inquiry Engine<br/>(Contact Routing, Partnership Leads)"]
        CMP007["CMP-007: Celery Async Task Worker<br/>(Receipt Emails via SMTP, Reconciliation)"]
    end

    subgraph RuntimeComponents ["Nginx & Operations"]
        CMP008["CMP-008: Nginx & Docker Runtime<br/>(Static Host, Proxy, Headers, Let's Encrypt)"]
    end

    FrontendComponents <-->|"JSON API + CSRF"| CMP008
    CMP008 <--> CMP002
    CMP002 --> CMP003
    CMP002 --> CMP005
    CMP002 --> CMP006
    CMP003 --> CMP004
    CMP003 --> CMP007
    CMP005 --> CMP004
    CMP006 --> CMP004
```

### 4.2 Component Details

- **`CMP-001` (React 19 Client SPA):** Client application bundle compiled via Vite. Houses the dynamic shopping cart store, React Router tree, Tailwind CSS styles, and `react-i18next` dictionaries. Every view loading data implements *loading*, *empty*, *error*, and *success* states.
- **`CMP-002` (Django REST Framework API):** Exposes clean JSON endpoints with rate limiting, serializers, and permission classes.
- **`CMP-003` (Order & Payment Engine):** Encapsulates the `PaymentGateway` abstraction interface. Validates incoming orders, recalculates totals against PostgreSQL, initiates Paymob intentions, and validates incoming HMAC signatures.
- **`CMP-004` (Persistence Layer):** Django ORM models managing PostgreSQL tables, strict `NUMERIC(10, 2)` monetary columns, foreign key constraints, and binary `bytea` file storage for student documents.
- **`CMP-005` (Security & Admin Subsystem):** Enforces Argon2 password hashing, Django session cookies (`HttpOnly`, `Secure`, `SameSite=Lax`), CSRF token verification, and TOTP 2FA on Django admin.
- **`CMP-006` (Lead & Inquiry Engine):** Captures customer inquiries from `/contact` and partnership lead forms, persisting them to PostgreSQL and notifying staff.
- **`CMP-007` (Celery Background Worker):** Consumes tasks from Redis; executes transactional email dispatch over TLS via external SMTP providers (Brevo / Resend).
- **`CMP-008` (Nginx & Docker Runtime):** Docker Compose configuration managing reverse proxying, TLS termination, static asset serving, and security headers.

---

## 5. Database Schema & Data Modeling (PostgreSQL 16+)

### 5.1 Relational Schema Diagram

```mermaid
erDiagram
    AUTH_USER ||--o{ ORDERS : places
    AUTH_USER ||--o{ STUDENT_DOCUMENTS : owns
    CATEGORIES ||--o{ PRODUCTS : categorizes
    PRODUCTS ||--o{ ORDER_ITEMS : contains
    ORDERS ||--|{ ORDER_ITEMS : comprises
    ORDERS ||--o{ PAYMENT_TRANSACTIONS : records
    INQUIRIES }o--|| BRANCHES : targets

    AUTH_USER {
        uuid id PK
        varchar email UK
        varchar password "Argon2 Hash"
        boolean is_staff
        boolean is_totp_enabled
        timestamptz date_joined
    }

    CATEGORIES {
        varchar id PK
        varchar name_en
        varchar name_ar
        integer sort_order
    }

    PRODUCTS {
        uuid id PK
        varchar slug UK
        varchar category_id FK
        varchar title_en
        varchar title_ar
        text description_en
        text description_ar
        numeric price_egp "NUMERIC(10, 2)"
        bytea image_data "Nullable binary"
        varchar image_mime_type
        boolean is_active
        timestamptz created_at
    }

    ORDERS {
        uuid id PK
        uuid user_id FK "Nullable"
        varchar order_number UK
        varchar status "Draft | Pending_Payment | Paid | Cancelled | Failed | Refunded"
        numeric total_amount_egp "NUMERIC(10, 2)"
        varchar customer_first_name
        varchar customer_last_name
        varchar customer_email
        varchar customer_phone
        text billing_address
        varchar billing_country
        boolean terms_agreed
        timestamptz created_at
        timestamptz paid_at
    }

    ORDER_ITEMS {
        uuid id PK
        uuid order_id FK
        uuid product_id FK
        integer quantity
        numeric unit_price_egp "NUMERIC(10, 2)"
        numeric line_total_egp "NUMERIC(10, 2)"
    }

    PAYMENT_TRANSACTIONS {
        uuid id PK
        uuid order_id FK
        varchar gateway "paymob"
        varchar gateway_transaction_id UK
        varchar payment_method
        integer amount_cents
        varchar currency "EGP"
        varchar status "pending | success | failed"
        jsonb raw_webhook_payload
        timestamptz created_at
    }

    STUDENT_DOCUMENTS {
        uuid id PK
        uuid user_id FK
        varchar document_type
        varchar file_name
        bytea file_data "Binary file storage"
        integer file_size_bytes
        varchar mime_type
        timestamptz uploaded_at
    }

    INQUIRIES {
        uuid id PK
        varchar branch_id FK
        varchar name
        varchar email
        varchar phone
        text message
        varchar status "new | contacted | closed"
        timestamptz created_at
    }

    BRANCHES {
        varchar id PK "new-cairo | maadi"
        varchar name_en
        varchar name_ar
        text address_en
        text address_ar
    }
```

### 5.2 Django ORM Data Access Implementation (`models.py`)

All database queries and transactions are mediated exclusively through the **Django ORM** using parameterized `QuerySet` APIs. Direct SQL string concatenation, SQLAlchemy, and TypeScript ORMs are explicitly forbidden.

```python
# unigerman/apps/core/models.py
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
        db_table = 'categories'

class Product(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    slug = models.SlugField(max_length=255, unique=True)
    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name='products')
    title_en = models.CharField(max_length=255)
    title_ar = models.CharField(max_length=255)
    description_en = models.TextField()
    description_ar = models.TextField()
    price_egp = models.DecimalField(max_digits=10, decimal_places=2)  # Strict NUMERIC(10, 2)
    image_data = models.BinaryField(null=True, blank=True)  # bytea file storage
    image_mime_type = models.CharField(max_length=64, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'products'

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
    total_amount_egp = models.DecimalField(max_digits=10, decimal_places=2)  # Exact scale 2
    customer_first_name = models.CharField(max_length=128)
    customer_last_name = models.CharField(max_length=128)
    customer_email = models.EmailField()
    customer_phone = models.CharField(max_length=32)
    billing_address = models.TextField()
    billing_country = models.CharField(max_length=64, default='Egypt')
    terms_agreed = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    paid_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'orders'

class OrderItem(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='items')
    product = models.ForeignKey(Product, on_delete=models.PROTECT)
    quantity = models.PositiveIntegerField(default=1)
    unit_price_egp = models.DecimalField(max_digits=10, decimal_places=2)
    line_total_egp = models.DecimalField(max_digits=10, decimal_places=2)

    class Meta:
        db_table = 'order_items'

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

    class Meta:
        db_table = 'payment_transactions'

class StudentDocument(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='documents')
    document_type = models.CharField(max_length=64)
    file_name = models.CharField(max_length=255)
    file_data = models.BinaryField()  # Stored in PostgreSQL bytea
    file_size_bytes = models.PositiveIntegerField()
    mime_type = models.CharField(max_length=64)
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'student_documents'
```

---

## 6. API Design & Security Contracts

All public and authenticated endpoints are exposed via Django REST Framework under the `/api/v1/` prefix.

### 6.1 Endpoint Specification

| Method | Endpoint | Description | Auth / Security |
| :---: | :--- | :--- | :---: |
| `GET` | `/api/v1/products/` | Lists all 100 products (cached in Redis). | Public |
| `GET` | `/api/v1/products/{slug}/` | Retrieves single product details by slug. | Public |
| `GET` | `/api/v1/categories/` | Lists 11 service categories with localized titles. | Public |
| `POST`| `/api/v1/checkout/` | Validates cart, recalculates totals, creates order, returns Paymob intention. | Session + CSRF (Rate Limited) |
| `GET` | `/api/v1/orders/{orderNumber}/` | Returns order status and line items. | Session / Order Token |
| `POST`| `/api/v1/webhooks/paymob/` | Receives Paymob transaction callback; validates HMAC signature. | Paymob HMAC-SHA512 |
| `POST`| `/api/v1/auth/register/` | Registers new student account. | Public + CSRF (Argon2) |
| `POST`| `/api/v1/auth/login/` | Logs in user, issues session cookie. | Public + CSRF (Rate Limited) |
| `POST`| `/api/v1/auth/logout/` | Invalidates user session. | Session + CSRF |
| `POST`| `/api/v1/auth/forgot-password/` | Requests password reset email via Celery worker. | Public + CSRF |
| `POST`| `/api/v1/contact/` | Submits inquiry / partnership lead. | Public + CSRF (Anti-Spam) |

---

## 7. Security Design & STRIDE Threat Model

```mermaid
sequenceDiagram
    autonumber
    actor Customer as Student / Customer
    participant SPA as React 19 SPA
    participant Nginx as Nginx Proxy
    participant Django as Django DRF API
    participant DB as PostgreSQL (PgBouncer)
    participant Redis as Redis Queue
    participant Celery as Celery Worker
    participant Paymob as Paymob Gateway

    Customer->>SPA: Completes /create-order Form
    SPA->>Nginx: POST /api/v1/checkout/ (with X-CSRFToken header)
    Nginx->>Django: Proxy Request
    Note over Django: Recalculates line-item prices against DB<br/>Rejects tampered client totals
    Django->>DB: INSERT into orders (status: 'Pending_Payment')
    Django->>Paymob: POST /v1/intention/ (Amount in EGP Cents, Order Reference)
    Paymob-->>Django: Return Intention Token & Checkout URL
    Django-->>SPA: Return Paymob URL
    SPA->>Customer: Redirect to Paymob Unified Checkout
    Customer->>Paymob: Pays via Card / Meeza / Wallet / Fawry
    Paymob->>Nginx: POST /api/v1/webhooks/paymob/?hmac=...
    Nginx->>Django: Proxy Webhook Callback
    Note over Django: Verifies Paymob HMAC-SHA512 Signature<br/>Checks Transaction Idempotency
    Django->>DB: UPDATE orders SET status = 'Paid'<br/>INSERT into payment_transactions
    Django->>Redis: Enqueue 'send_payment_receipt' task
    Django-->>Paymob: HTTP 200 OK (< 50ms)
    Redis->>Celery: Dequeue 'send_payment_receipt'
    Celery->>Customer: Dispatches Confirmation Email via SMTP (TLS)
```

### STRIDE Threat Model

| TM ID | Component / Boundary | STRIDE | Threat Description | Mitigation Strategy | Status |
| :---: | :--- | :---: | :--- | :--- | :---: |
| **TM-001** | `/api/v1/checkout/` | **Tampering** | User alters cart JSON to submit an item for EGP 1.00 instead of EGP 32,800.00. | Django recalculates line-item amounts strictly from PostgreSQL `Product.price_egp`; client prices are discarded. | **Mitigated** |
| **TM-002** | `/api/v1/webhooks/paymob/` | **Spoofing** | Attacker calls webhook URL to falsely mark an order as `Paid`. | Django verifies the Paymob HMAC-SHA512 signature against the secret key; invalid HMAC returns HTTP 401. | **Mitigated** |
| **TM-003** | Order Fulfillment | **Repudiation** | Network retry triggers duplicate webhook delivery. | `gateway_transaction_id` is unique in PostgreSQL; duplicate deliveries are detected and handled idempotently. | **Mitigated** |
| **TM-004** | Document Uploads | **Elevation of Privilege** | Attacker uploads malicious PHP/executable disguised as a PDF. | Size caps enforced at Nginx (max 5MB); Django validates file magic bytes; files stored as `bytea` in DB and never executed by server. | **Mitigated** |
| **TM-005** | Staff Django Admin | **Information Disclosure** | Attacker brute-forces admin portal to view student passports. | Admin is not linked on public site; routed to unlinked URL path; protected by Nginx IP allowlist and mandatory TOTP 2FA. | **Mitigated** |
| **TM-006** | Student Auth | **Spoofing & Hijacking** | XSS attack steals session credentials from browser storage. | Session cookies configured as `HttpOnly`, `Secure`, `SameSite=Lax`; no tokens in `localStorage`; CSRF enforced. | **Mitigated** |

---

## 8. Deployment Topology, Operations & Cost

### 8.1 Docker Compose Layout

```yaml
version: '3.8'

services:
  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./spa/dist:/usr/share/nginx/html:ro
      - ./nginx/nginx.conf:/etc/nginx/nginx.conf:ro
      - ./certbot/conf:/etc/letsencrypt:ro
    depends_on:
      - django

  django:
    build: ./backend
    command: gunicorn unigerman.wsgi:application --bind 0.0.0.0:8000 --workers 3
    env_file: .env.production
    depends_on:
      - pgbouncer
      - redis

  celery_worker:
    build: ./backend
    command: celery -A unigerman worker -l info
    env_file: .env.production
    depends_on:
      - redis
      - pgbouncer

  pgbouncer:
    image: edoburu/pgbouncer:latest
    env_file: .env.production
    depends_on:
      - postgres

  postgres:
    image: postgres:16-alpine
    volumes:
      - pgdata:/var/lib/postgresql/data
    env_file: .env.production

  redis:
    image: redis:7-alpine
    volumes:
      - redisdata:/data

volumes:
  pgdata:
  redisdata:
```

### 8.2 Estimated Monthly Infrastructure Cost

| Service / Resource | Provider / Specification | Est. Monthly Cost (USD) | Est. Monthly Cost (EGP @ 50:1) |
| :--- | :--- | :---: | :---: |
| **Host VPS** (Ubuntu 24.04) | Hetzner Cloud (CPX21: 3 vCPU, 4GB RAM, 80GB NVMe) | $12.00 – $15.00 | EGP 600 – EGP 750 |
| **Daily DB Backups** | Automated compressed dump to off-site storage | $2.00 – $5.00 | EGP 100 – EGP 250 |
| **TLS Certificates** | Let's Encrypt (Certbot) | $0.00 | EGP 0.00 |
| **Transactional SMTP** | Brevo / Resend (Free / Starter) | $0.00 – $20.00 | EGP 0 – EGP 1,000 |
| **Error Monitoring** | Sentry (Developer Tier) | $0.00 | EGP 0.00 |
| **TOTAL ESTIMATED HOSTING** | — | **$14.00 – $40.00 / mo** | **EGP 700 – EGP 2,000 / mo** |

---

## 9. Technical Risks (`TRK-NNN`)

| TRK ID | Technical Risk Description | Likelihood | Impact | Score | Mitigation Strategy |
| :---: | :--- | :---: | :---: | :---: | :--- |
| **TRK-001** | Data migration cutover delays when moving from PocketBase to PostgreSQL. | Low | High | **9** | Automated Python ETL script with data validation checks; dry-run executed on staging environment. |
| **TRK-002** | Paymob webhook callback dropped due to internet route failure. | Medium | High | **12** | Celery beat scheduled periodic reconciliation task checking status of orders remaining in `Pending_Payment` > 30 mins. |
| **TRK-003** | Database storage bloat from high volume of student document uploads (`bytea`). | Low | Medium | **6** | Nginx and Django strict 5MB upload caps per file; image compression pipeline prior to DB insertion. |

---

## Revision History

| Version | Date | Author | Description of Changes |
| :---: | :---: | :--- | :--- |
| **1.0** | 2026-11-23 | AI Lead Software Architect | Initial SDD draft. |
| **2.0** | 2026-11-23 | AI Lead Software Architect | Architectural overhaul adhering to Product Tech Stack Specification: React 19.3 + Vite SPA (Tailwind CSS, TanStack Query), Django 6.1 DRF, PostgreSQL 16 with PgBouncer, Celery workers, Redis, NUMERIC(10, 2) money, bytea file uploads, and TOTP 2FA. |

---

## Remediation Convergence Addendum (2026-12-01 — `011-audit-remediation-convergence`)

- **Backend Topology (7 Services)**: `celery_beat` is isolated into a dedicated 7th backend Docker Compose container alongside `nginx`, `django`, `celery_worker`, `pgbouncer` (`scram-sha-256`, `DISABLE_SERVER_SIDE_CURSORS: True`, `prepare_threshold: None`), `postgres`, and `redis` (`--requirepass`, `--maxmemory 256mb`).
- **Governance (`Constitution v2.2.0`)**: Guest checkout & payment are permitted without an account using a tab-scoped `sessionStorage` `X-Guest-Order-Token` header and uniform `404` masking; accounts, document uploads, and post-purchase actions remain sign-in only.
- **Dedicated Institutional Leads**: `POST /api/v1/leads/` backed by `InstitutionalLeadEntity` (`inquiries/domain/entities.py`), `SubmitInstitutionalLeadUseCase` (`inquiries/application/submit_lead.py`), and `InstitutionalLead` ORM model (`inquiries/migrations/0003_institutionallead.py`).
- **Observability & DR**: Unified `ContextVar` correlation middleware (`request_id`, `client_ip`, `actor_id` in `common/middleware.py`), root JSON + DB error logging, and `age`-encrypted SSH/rsync DR backup/restore scripts.
