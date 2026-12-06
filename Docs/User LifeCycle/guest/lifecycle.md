# Guest / Visitor — Full Lifecycle

## Stage 1: Arrival & Language Selection
1. **Trigger**: Visitor opens the website at `/` or a localized path (`/en/...`, `/ar/...`).
2. **Behavior**: `frontend/src/routes/index.tsx` redirects `/` to `/en/courses`, and `/:lang` index directly to `/:lang/courses` (`HomePage.tsx` is unrouted). Invalid `:lang` values redirect to `/en`.
3. **State**: `useLanguage()` (`frontend/src/hooks/useLanguage.ts`) synchronizes `i18next`, `document.documentElement.dir` (`ltr` or `rtl`), `document.documentElement.lang`, and `document.title`. `AuthProvider` fetches `GET /api/v1/auth/csrf/` and `GET /api/v1/auth/me/` (receiving `401` for Guests).

## Stage 2: Catalog Discovery & Legal Reading
1. Visitor browses:
   - **Catalog** (`CatalogPage.tsx` at `/:lang/courses` and `/:lang/products`): Searches via URL-synced `?search=`, filters by `CategoryPills` (`GET /api/v1/categories/`, `GET /api/v1/products/`), backed by Redis cache (`backend/catalog/infrastructure/cache.py`).
   - **Course Detail** (`ProductDetailPage.tsx` at `/:lang/courses/:slug`): Views syllabus, prerequisites, EGP price, and cover image (`GET /api/v1/products/:slug/`, `GET /api/v1/products/:slug/image/`).
   - **Legal Pages**: `RefundPage.tsx` (`/:lang/refund-policy`), `PrivacyPage.tsx` (`/:lang/privacy-policy`, `/:lang/privacy`), `TermsPage.tsx` (`/:lang/terms`).
2. **Dead-End / Unknown URL**: Any unmatched route renders `NotFoundPage.tsx` (`/:lang/not-found`).

## Stage 3: Local Cart Staging
1. Visitor adds courses/services to the client-side cart (`CartStore` in `frontend/src/store/cartStore.ts`, persisted to `localStorage` under `unigerman_cart`, quantity 1–10 per item, 5-second undo buffer).
2. No order is created on the server while unauthenticated.

## Stage 4: Guest Boundary Enforcement
1. If the Guest navigates to any protected route (`/:lang/dashboard`, `/:lang/checkout`, `/:lang/orders/:orderNumber`, `/:lang/profile`, `/:lang/contact`, `/:lang/partnerships`, `/:lang/services`, or `/:lang/about`), `GuestBoundaryGuard` in `frontend/src/routes/index.tsx` intercepts navigation and redirects to `/:lang/login?returnTo=<encoded_path>`.
2. Direct API calls to `POST /api/v1/checkout/`, `POST /api/v1/contact/`, `POST /api/v1/leads/`, or `/api/v1/orders/*` without a session cookie are rejected by DRF `IsAuthenticated`.

## Stage 5: Conversion to Student (Login or Registration)
1. **Registration** (`RegisterPage.tsx` / `RegisterModal.tsx`): Guest submits full name, email, and 12+ character password to `POST /api/v1/auth/register/`. Server creates the account, auto-logs in the session, and redirects to `returnTo` or `/:lang/profile`.
2. **Sign In** (`LoginPage.tsx` / `LoginModal.tsx`): Returning user signs in via `POST /api/v1/auth/login/`, merges any guest `localStorage` cart with the account cart, and redirects to `sanitizeReturnTo(returnTo, lang)` (default `/:lang/dashboard`).
3. **Recovery / Verification Links**: Guests arriving from email links at `/verify-email`, `/reset-password`, or `/confirm-email-change` are redirected to `/en/...` preserving `?token=...` and processed by the corresponding public auth page.

---

## Edge Cases & Failure Paths

| Scenario | System Behavior |
|---|---|
| **Guest visits protected route (`/en/checkout`, `/en/contact`, `/en/partnerships`, `/en/dashboard`)** | `GuestBoundaryGuard` redirects to `/en/login?returnTo=...`. |
| **Guest attempts direct API checkout/contact/leads** | Backend enforces `IsAuthenticated` and returns HTTP `401`/`403`. |
| **Invalid language prefix (e.g., `/fr/courses`)** | `LanguageLayout` redirects to `/en`. |
| **Open-redirect attempt via `?returnTo=https://evil.com`** | `sanitizeReturnTo()` (`frontend/src/utils/returnTo.ts`) rejects external URLs and auth-loop paths, falling back to `/:lang/dashboard`. |
| **Guest visits `/admin`, `/administrator`, `/wp-admin`, or `/backend-admin`** | `StaffIPDefenseMiddleware` / `generic_probe_trap` immediately returns HTTP `404` (`"Resource not found"`). |
