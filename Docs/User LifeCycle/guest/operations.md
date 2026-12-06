# Guest / Visitor — Operations Reference

Each operation below reflects the implemented Guest Browse-Only Boundary (`013-guest-boundary-role-dashboards`) with a **plain-language summary**, **technical trace**, and **Floorplan Answer Board**.

---

## 1. Browse Catalog & View Course Details

### Plain-Language Summary
A visitor opens `/` (which redirects to `/en/courses`), switches between English (LTR) and Arabic (RTL), searches or filters active services by category, and inspects individual course details and EGP pricing.

### Technical Trace
- **Screens**: `frontend/src/pages/CatalogPage.tsx`, `frontend/src/pages/ProductDetailPage.tsx`
- **Client API**: `frontend/src/api/catalog.ts` (`GET /api/v1/categories/`, `GET /api/v1/products/`, `GET /api/v1/products/:slug/`, `GET /api/v1/products/:slug/image/`) with 5-minute TanStack Query `staleTime`
- **Backend**: `backend/catalog/infrastructure/views.py` → `backend/catalog/infrastructure/cache.py` (Redis) → `backend/catalog/infrastructure/repositories.py` (Postgres)

### Floorplan Answer Board
| Card `ref` | Why it is on the board |
|---|---|
| `web.pages` | Renders `CatalogPage` and `ProductDetailPage`. |
| `web.server_calls` | Fetches categories, paginated products, detail payload, and cover images. |
| `api.catalog` | Serves active categories, filtered courses, details, and bytea cover images with ETag/304. |
| `redis` | Caches catalog listings to minimize database reads. |
| `postgres` | Stores authoritative categories, products, and cover image binaries. |

---

## 2. Stage Courses in Local Cart

### Plain-Language Summary
A visitor adds courses to their cart while browsing. Cart items are stored in browser `localStorage` (`unigerman_cart`, quantity 1–10, 5-second undo buffer) and synced across tabs. Proceeding to checkout requires signing in.

### Technical Trace
- **Store**: `frontend/src/store/cartStore.ts` (`useSyncExternalStore` singleton)
- **Boundary**: Navigating to `/:lang/checkout` triggers `GuestBoundaryGuard` → `/:lang/login?returnTo=%2Fen%2Fcheckout`.

---

## 3. Read Public Legal & Compliance Pages

### Plain-Language Summary
Visitors can read the Refund Policy (Egyptian Consumer Protection Law No. 181 of 2018), Privacy Policy, and Terms of Service without signing in.

### Technical Trace
- **Screens**: `frontend/src/pages/legal/RefundPage.tsx` (`/:lang/refund-policy`), `PrivacyPage.tsx` (`/:lang/privacy-policy`, `/:lang/privacy`), `TermsPage.tsx` (`/:lang/terms`)

---

## 4. Register, Sign In, or Complete Email-Token Flows

### Plain-Language Summary
A guest registers a new Student account (12+ char password), signs into an existing account, requests a password reset, or follows an email token link (`/verify-email`, `/reset-password`, `/confirm-email-change`).

### Technical Trace
- **Screens**: `LoginPage.tsx`, `RegisterPage.tsx`, `ForgotPasswordPage.tsx`, `ResetPasswordPage.tsx`, `VerifyEmailPage.tsx`, `ConfirmEmailChangePage.tsx` (plus `LoginModal`, `RegisterModal`, `ForgotPasswordModal`)
- **Backend**: `POST /api/v1/auth/register/`, `POST /api/v1/auth/login/`, `POST /api/v1/auth/forgot-password/`, `POST /api/v1/auth/reset-password/`, `POST /api/v1/auth/verify-email/`, `POST /api/v1/profile/confirm-email/`

---

> [!NOTE]
> **Retired Guest Operations (Moved to Student Role)**: Contact inquiries (`POST /api/v1/contact/`), institutional partnership leads (`POST /api/v1/leads/`), and checkout/order tracking (`POST /api/v1/checkout/`, `/api/v1/orders/*`) are no longer available to unauthenticated Guests. See [student/operations.md](../student/operations.md).
