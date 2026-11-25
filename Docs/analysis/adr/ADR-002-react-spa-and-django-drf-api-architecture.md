# ADR-002: Architecture Decision Record — Decoupled React 19.3 SPA & Django 6.1 REST Framework Backend
- **Status:** Accepted (Updated per Product Tech Stack Specification)
- **Date:** 2026-11-23
- **Deciders:** Product Owner, Lead Software Architect, Frontend Lead
- **Technical Domain:** Application Architecture, Frontend Framework & API Design

---

## Context
The legacy website was built with SvelteKit and UnoCSS. Product requirements require a strict separation between a standalone React 19 SPA browser client and a robust, secure Django REST Framework API service. The SPA must never communicate directly with PostgreSQL, and all staff editing must occur exclusively through Django admin on an allowlisted staff-only path with TOTP 2FA.

## Options Considered

| Option | Pros | Cons |
| :--- | :--- | :--- |
| **Option A: SvelteKit SSR Monolith** | Single framework. | Excluded by product specification. |
| **Option B: Next.js + Node API** | Fullstack JS/TS. | Excluded by product specification. |
| **Option C: React 19.3 + Vite SPA & Django 6.1 + DRF Service** | Industry-standard separation of concerns; Vite fast build; React Router + TanStack Query caching; React Hook Form + Zod client validation; Django REST Framework smallest complete API layer with standard pagination, authentication, and consistent JSON errors; Django Admin out-of-the-box for staff. | Requires CORS management and CSRF token handling on state-changing requests. |

## Decision
**Adopt Option C: Decoupled React 19.3 + Vite SPA frontend and Django 6.1.3 + Django REST Framework API service.**

### 1. Browser Application (Frontend)
- **Core:** React 19.3.1 + `react-dom` built with **Vite** in TypeScript strict mode. Node.js 26.13.1 LTS ("Lithium") for builds.
- **Routing & Data Fetching:** **React Router** for declarative routing; **TanStack Query** for server state caching, prefetching, and query invalidation. (Eliminates direct product slug loading race conditions).
- **Forms & Validation:** **React Hook Form** with **Zod** schema validation. The API still independently validates every payload.
- **Localization:** **react-i18next** supporting English and Arabic with bidirectional RTL layout mirroring.
- **Styling:** **Tailwind CSS**, designed mobile-first at 375px with zero horizontal scrollbars.
- **Screen States:** Every data-fetching screen explicitly implements: *loading*, *empty*, *error*, and *success* states.
- **Error Tracking & Testing:** Browser **Sentry** integration. Unit testing with **Vitest**; browser E2E and checkout testing via **Playwright** (including full keyboard navigation).

### 2. Backend API Service
- **Runtime & Framework:** Python 3.15.2 and Django 6.1.3.
- **HTTP API Layer:** **Django REST Framework (DRF)** returning clean JSON with standard pagination, serializers, and permission classes. (GraphQL is excluded).
- **Web Server:** **Gunicorn** WSGI application server deployed behind **Nginx** reverse proxy.
- **Authentication & Security:** Django session authentication (Email + Password) using **Argon2** password hashing. Session cookies: `Secure`, `HttpOnly`, `SameSite=Lax`. **CSRF tokens** enforced on every state-changing request. No long-lived tokens in `localStorage`. Login rate limiting.
- **Staff Administration:** Django admin enabled exclusively for staff on an unlinked, allowlisted URL path/IP, enforced with **TOTP two-factor authentication (2FA)**. No staff UI inside the public React SPA in v1.

## Consequences
### Positive
- Crisp boundary between client presentation and business/financial logic.
- Zero hydration mismatch issues because the React app is a clean client-side SPA with TanStack Query managing async product state.
- Highly secure: no direct DB access, no tokens in localStorage, CSRF protection, and Argon2 password hashing.
- Staff editing ready out of the box via hardened Django admin with TOTP 2FA.

### Negative / Follow-ups
- Nginx must be configured to route `/api/` and the allowlisted admin path to Gunicorn, while serving SPA static files at root `/`.
- CORS must strictly allowlist the SPA origin only (separate configurations for staging and production).

## Related Traceability
- Implements: `BR-001`, `BR-005`, `BR-006`, `BR-009`
- Satisfies: `KPI-003`, `KPI-005`
- Components: `CMP-001` (React 19 SPA), `CMP-002` (Django 6.1 DRF API), `CMP-005` (Auth & Django Admin)
