# Technical Summary — UniGerman Platform
## System Modernization & Technology Stack Specification
> Version: 2.0 · Date: 2026-11-23 · Author: AI Lead Software Architect · Depth: Standard  
> Technical Stack: React 19.3 (Vite SPA) · Tailwind CSS · Python 3.15.2 · Django 6.1.3 (DRF) · PostgreSQL 16+ · PgBouncer · Celery · Redis · Paymob

---

## 1. Executive Technical Overview

The **UniGerman Platform** (`https://unigerman.education/`) is architected as a decoupled, high-performance web system designed for commercial educational e-commerce and institutional partnership acquisition in Egypt:
- **Client Application:** **React 19.3.1 + Vite SPA** written in TypeScript strict mode, styled mobile-first with **Tailwind CSS** (tested at 375px with zero horizontal scroll), cached with **TanStack Query**, and localized with **`react-i18next`** (English & Arabic RTL).
- **Backend Service:** **Python 3.15.2** running **Django 6.1.3** and **Django REST Framework (DRF)**. Single data layer: the Django ORM and migrations.
- **Relational Data & Caching:** **PostgreSQL 16+** in Docker, fronted by **PgBouncer** connection pooling. Uploaded student documents stored directly in PostgreSQL as `bytea`. **Redis** provides cache-aside for catalog queries and acts as the message broker for **Celery workers**.
- **Payment & Accounting:** **Paymob** Unified Checkout integrated behind a pluggable gateway boundary. Strict **`NUMERIC(10, 2)`** storage for Egyptian Pounds; API serializes money as decimal strings.

---

## 2. Architecture Diagram (C4 Level 2 Container)

```mermaid
flowchart LR
    Browser["React 19.3 Vite SPA<br/>Tailwind CSS · TanStack Query · react-i18next"]
    Nginx["Nginx Reverse Proxy & TLS<br/>Static SPA Host · Rate Limits · Let's Encrypt"]
    DjangoAPI["Django 6.1 DRF API (Gunicorn)<br/>Python 3.15.2 · Argon2 Auth · CSRF"]
    PgBouncer["PgBouncer Pooler"]
    PostgresDB[("PostgreSQL 16+ DB<br/>NUMERIC(10, 2) Money · bytea Uploads")]
    Redis["Redis Broker & Cache"]
    Celery["Celery Async Worker<br/>SMTP Receipt Emails · Reconciler"]
    Paymob["Paymob Payment Rails<br/>Cards · Meeza · Wallets · Fawry"]

    Browser <-->|"HTTPS (JSON + CSRF)"| Nginx
    Nginx -->|"Serves SPA"| Browser
    Nginx <-->|"Proxies /api/ and admin"| DjangoAPI
    DjangoAPI <--> PgBouncer <--> PostgresDB
    DjangoAPI <--> Redis
    Celery <--> Redis
    DjangoAPI <-->|"Intention & Webhooks"| Paymob
```

---

## 3. Key Architectural Decisions (ADRs)

1. **PostgreSQL 16+ Migration ([ADR-001](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/Docs/analysis/adr/ADR-001-database-migration-to-postgresql.md)):** Replaces legacy SQLite/PocketBase with PostgreSQL 16 and PgBouncer, managed exclusively via Django ORM and migrations. Storing uploaded files as `bytea` with Nginx/Django size caps.
2. **Decoupled React 19 SPA & Django DRF API ([ADR-002](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/Docs/analysis/adr/ADR-002-react-spa-and-django-drf-api-architecture.md)):** React 19.3 + Vite for client-side agility with TanStack Query caching; Django 6.1 DRF for robust JSON APIs and session authentication with Argon2 hashing and CSRF tokens. Hardened Django admin with TOTP 2FA.
3. **Paymob Gateway Abstraction & Celery Workers ([ADR-003](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/Docs/analysis/adr/ADR-003-paymob-payment-gateway-integration.md)):** Pluggable payment interface, mandatory HMAC-SHA512 webhook verification, `NUMERIC(10, 2)` monetary handling, and asynchronous Celery workers for receipt emails.
4. **Docker Compose Production & Staging Topology ([ADR-004](file:///run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance%20Projects/unigerman-Platform/Docs/analysis/adr/ADR-004-docker-compose-production-topology.md)):** Multi-container deployment: Nginx, Django Gunicorn, Celery, PostgreSQL 16, PgBouncer, and Redis.

---

## 4. Security Posture & Staff Administration

- **Staff Editing:** Exclusively through Django admin, unlinked from public menus, restricted by Nginx IP/path allowlist, and protected by mandatory **TOTP 2FA** on every staff account.
- **Student Auth:** Django session auth, passwords hashed with **Argon2**, `HttpOnly; Secure; SameSite=Lax` cookies, and `X-CSRFToken` validation on every state-changing call. Zero tokens in `localStorage`.
- **Payment Integrity:** Paymob HMAC-SHA512 verification prevents callback spoofing. Server recalculates prices against PostgreSQL, ignoring client price modifications.
- **Monetary Security:** Storing Egyptian Pounds as `NUMERIC(10, 2)` guarantees that piasters survive sums and refunds without floating-point drift.

---

## 5. Estimated Hosting Cost

- **Production VPS:** Hetzner Cloud (CPX21: 3 vCPU, 4GB RAM, 80GB NVMe) or DigitalOcean.
- **Monthly Cost Range:** **$14.00 – $40.00 / month** (~**EGP 700 – EGP 2,000 / month**), including automated off-site database backups, Let's Encrypt TLS, and transactional email.

---

## 6. Sprint 1 Implementation Scope

1. Initialize Docker Compose stack (Nginx, Django 6.1, Celery, PostgreSQL 16, PgBouncer, Redis).
2. Establish Django ORM schema and seed all 100 products and 11 categories.
3. Configure Django REST Framework `/api/v1/products/` with Redis cache-aside.
4. Scaffold React 19.3 + Vite SPA with Tailwind CSS, React Router, TanStack Query, and `react-i18next`.
5. Implement the shopping cart store with empty initial state, stepper controls, and checkout line-item removal.
