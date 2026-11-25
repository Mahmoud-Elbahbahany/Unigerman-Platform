# ADR-004: Architecture Decision Record — Production & Staging Runtime Topology via Docker Compose
- **Status:** Accepted (Documented per Product Tech Stack Specification)
- **Date:** 2026-11-23
- **Deciders:** DevOps Architect, Lead Systems Analyst
- **Technical Domain:** Infrastructure, Containerization, Reverse Proxy & Reliability

---

## Context
The platform requires a dependable, reproducible, and secure operational deployment topology across local development, a staging VPS, and a production VPS. Staging must use the identical Compose layout as production with a separate database.

## Decision
**Deploy the entire platform using Docker Compose containing 6 coordinated services:**

```text
┌────────────────────────────────────────────────────────┐
│               Nginx (Reverse Proxy & TLS)              │
│       - Let's Encrypt TLS                              │
│       - Static SPA Build Host (/usr/share/nginx/html)  │
│       - Security Headers (HSTS, CSP, X-Frame-Options)  │
│       - Upload size caps                               │
└──────────────┬──────────────────────────┬──────────────┘
               │                          │
        /api/ & admin                    SPA
               │                          │
               ▼                          ▼
┌──────────────────────────────┐   ┌─────────────┐
│  Django (Gunicorn WSGI)      │   │ React 19    │
│  - Python 3.15.2             │   │ Vite Build  │
│  - Django 6.1.3 + DRF        │   │ (Client)    │
└──────┬───────────────┬───────┘   └─────────────┘
       │               │
       ▼               ▼
┌─────────────┐ ┌──────────────┐
│  PgBouncer  │ │    Redis     │
└──────┬──────┘ └──┬───────────┘
       │           │   (Broker)
       ▼           ▼
┌─────────────┐ ┌──────────────┐
│ PostgreSQL  │ │    Celery    │
│ 16+ Engine  │ │    Worker    │
└─────────────┘ └──────────────┘
```

### 1. Service Inventory
1. **Nginx:** Handles Let's Encrypt TLS termination, security headers (HSTS, CSP, X-Content-Type-Options, Referrer-Policy, X-Frame-Options: DENY), serves compiled React SPA static assets, enforces request upload caps, and proxies `/api/` and the allowlisted Django admin path.
2. **Django (Gunicorn):** Runs Django 6.1.3 + DRF on Python 3.15.2.
3. **Celery Worker:** Executes asynchronous background tasks (receipt emails, Paymob follow-up reconciliation).
4. **PgBouncer:** Connection pooler situated between Django and PostgreSQL.
5. **PostgreSQL 16+:** Relational database with automated daily backups stored off-volume with restore testing.
6. **Redis:** Cache-aside for catalog JSON and message broker for Celery.

### 2. Operational & Monitoring Standards
- **Logging:** Structured JSON logs emitted by Django and Nginx.
- **Error Tracking:** Sentry for Django (sanitizing passwords and card references) and browser Sentry for React.
- **Uptime Monitoring:** External uptime checks against the public production domain.
- **CI/CD:** GitHub Actions running Ruff (Python), pytest (Django tests), ESLint with TypeScript strict, and Vitest.

## Related Traceability
- Implements: `NFR-006`, `NFR-007`
- Components: `CMP-008` (Docker & Nginx Runtime)
