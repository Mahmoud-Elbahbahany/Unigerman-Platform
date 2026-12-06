# Guest / Visitor Role

A **Guest (Visitor)** is an unauthenticated person (`AnonymousUser`) browsing the public UniGerman website in English (`/en/*`) or Arabic (`/ar/*`). Following the implementation of **Guest Browse-Only Boundary (`013-guest-boundary-role-dashboards`)**, Guests are restricted to browsing the course/service catalog, viewing legal pages, managing a local browser cart, and authenticating (register, sign in, password reset, email verification).

## Role Boundaries

- **Identity**: Unauthenticated (`AnonymousUser`); no session cookie required to browse.
- **Permissions**:
  - Public read access to catalog categories (`GET /api/v1/categories/`), active courses (`GET /api/v1/products/`), course details (`GET /api/v1/products/:slug/`), course images (`GET /api/v1/products/:slug/image/`), `/api/v1/sitemap.xml`, `/api/health/`, and legal pages (`/refund-policy`, `/privacy-policy`, `/terms`).
  - Client-side cart management in `localStorage` (`unigerman_cart`, quantity 1–10, 5-second undo buffer) which merges into the user's cart upon login.
  - Public auth endpoints: `GET /api/v1/auth/csrf/`, `POST /api/v1/auth/register/`, `POST /api/v1/auth/login/`, `POST /api/v1/auth/verify-email/`, `POST /api/v1/auth/forgot-password/`, `POST /api/v1/auth/reset-password/`, `POST /api/v1/profile/confirm-email/`.
- **Restrictions**:
  - **Cannot** access `/:lang/dashboard`, `/:lang/checkout`, `/:lang/create-order`, `/:lang/orders/:orderNumber`, `/:lang/profile`, `/:lang/contact`, `/:lang/partnerships`, `/:lang/services`, or `/:lang/about` — `GuestBoundaryGuard` redirects all of these to `/:lang/login?returnTo=...`.
  - **Cannot** call `POST /api/v1/checkout/`, `GET/POST /api/v1/orders/*`, `POST /api/v1/contact/`, `POST /api/v1/leads/`, `GET /api/v1/student/dashboard/`, or `/api/v1/documents/*` (all enforce `IsAuthenticated` and return HTTP `401`/`403`).
  - **Cannot** access the Staff Admin Panel (`ADMIN_URL_PATH`); probing `/admin`, `/administrator`, `/wp-admin`, or `/backend-admin` immediately returns HTTP `404`.

## Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> Arrived: Opens website (/ redirects to /en/courses)
    Arrived --> BrowsingCatalog: Views Catalog, Course Details, Legal pages (EN or AR)
    BrowsingCatalog --> CartActive: Adds courses/services to localStorage cart
    BrowsingCatalog --> LoginRedirect: Clicks protected route (Dashboard, Checkout, Contact, Partnerships, Services, About)
    CartActive --> LoginRedirect: Proceeds to Checkout
    LoginRedirect --> AuthenticatedStudent: Signs in (merges cart, redirects to returnTo or /:lang/dashboard)
    BrowsingCatalog --> RegisteredStudent: Completes Registration (redirects to returnTo or /:lang/profile)
```

## Documents in This Folder

- [lifecycle.md](./lifecycle.md) — End-to-end Guest lifecycle stages, transitions, edge cases, and failure paths.
- [operations.md](./operations.md) — Every Guest operation with plain-language overview, technical traces, and Floorplan Answer Boards.
- [Drawbacks.md](./Drawbacks.md) — Verified browser and code-level drawbacks for the Guest role.
