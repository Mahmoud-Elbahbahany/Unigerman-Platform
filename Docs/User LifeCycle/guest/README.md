# Guest / Visitor Role

A **Guest (Visitor)** is an unauthenticated person browsing the public UniGerman website in English (`/en/*`) or Arabic (`/ar/*`). Currently, Guests can explore courses and services, submit contact inquiries or institutional partnership leads, place guest orders through Paymob, track or cancel their own unpaid orders using a 24-hour signed access pass, and register to become a Student.

> [!IMPORTANT]
> **Planned Policy Change (`Specify-11`)**: Per updated business requirements in [Specify-11-guest-boundary-and-role-dashboards.md](../../Specify-prompts/Features/Specify-11-guest-boundary-and-role-dashboards.md), Guests will be restricted **strictly to browsing courses/catalog** (and auth pages), with all other routes and actions redirecting to `/:lang/login`.

## Role Boundaries

- **Identity**: Unauthenticated (`AnonymousUser`); no session cookie required to browse.
- **Permissions**:
  - Public read access to catalog categories, active courses, course images, sitemap, and legal/marketing pages.
  - Public write access to contact inquiries (capped at **3 per 10 minutes per IP**), partnership leads, and guest checkout (capped at **5 per minute**).
  - Scoped access to a specific guest order via a **24-hour signed access token** (`backend/orders/infrastructure/tokens.py`).
- **Restrictions**:
  - Cannot access `/profile`, upload documents to the vault, or view other users' orders.
  - Cannot access the staff admin panel (`ADMIN_URL_PATH`).

## Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> Arrived: Opens website (EN or AR)
    Arrived --> Browsing: Views Home, Catalog, Services, About, Partnerships
    Browsing --> InquirySubmitted: Submits Contact or Partnership Lead
    Browsing --> CartActive: Adds courses/services to cart
    CartActive --> GuestOrderCreated: Submits Checkout (Paymob session started)
    GuestOrderCreated --> OrderPaid: Paymob webhook confirms payment
    GuestOrderCreated --> OrderCancelled: Guest cancels unpaid order (via 24h token)
    GuestOrderCreated --> OrderExpiredOrFailed: Payment fails or times out
    Browsing --> RegisteredStudent: Completes Registration
    OrderPaid --> RegisteredStudent: Registers later with same/new email
```

## Documents in This Folder

- [lifecycle.md](./lifecycle.md) — End-to-end Guest lifecycle stages, transitions, edge cases, and failure paths.
- [operations.md](./operations.md) — Every Guest operation with plain-language overview, Mermaid diagrams, technical traces, and Floorplan Answer Boards.
