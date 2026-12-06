# Student — Operations Reference

## 1. View Student Tracking Dashboard
- **Screen**: `frontend/src/pages/StudentDashboardPage.tsx` (`/:lang/dashboard`)
- **API**: `GET /api/v1/student/dashboard/` (`backend/authentication/infrastructure/views.py` → `StudentDashboardView`)
- **Behavior**: Returns Admissions Milestones (`Account Verified`, `Paid Order`, `Vault Complete`, `Advisor Review`), order list, and Document Vault completeness (`0 / 4`). Redirects to `/:lang/login?returnTo=...` on HTTP `401`.

## 2. Manage Profile, Password, Email & Account Deletion
- **Screen**: `frontend/src/pages/ProfilePage.tsx` (`/:lang/profile`)
- **Client API**: `frontend/src/services/authApi.ts`
- **Endpoints**:
  - `GET / PATCH /api/v1/profile/` (`ProfileView`)
  - `POST /api/v1/profile/change-password/` (`ChangePasswordView`)
  - `POST /api/v1/profile/change-email/` & `POST /api/v1/profile/confirm-email/`
  - `POST /api/v1/profile/delete/` (`DeleteAccountView` — preserves orders with `user=NULL`)

## 3. Document Vault CRUD (Verified Students)
- **Screen**: `ProfilePage.tsx` → `DocumentVaultView`
- **Client API**: `frontend/src/services/documentApi.ts`
- **Endpoints**:
  - `GET /api/v1/documents/` — List own documents & quota (`0 / 10`)
  - `POST /api/v1/documents/` — Upload multipart file (requires `is_email_verified=True`, <= 5 MB, PDF/JPEG/PNG validated by `python-magic` and DB check constraints)
  - `GET /api/v1/documents/:id/` — Download own document
  - `GET /api/v1/documents/:id/preview/` — Inline preview with `Content-Security-Policy: sandbox; default-src 'none'`
  - `DELETE /api/v1/documents/:id/` — Permanently delete own document

## 4. Authenticated Checkout & Order Self-Service
- **Screens**: `frontend/src/pages/CheckoutPage.tsx` (`/:lang/checkout`), `frontend/src/pages/OrderStatusPage.tsx` (`/:lang/orders/:orderNumber`)
- **Client API**: `frontend/src/services/orderService.ts`
- **Endpoints**:
  - `POST /api/v1/checkout/` (`CheckoutView`, `IsAuthenticated`, server-side price recalculation, Egypt only)
  - `GET /api/v1/orders/:orderNumber/` (`OrderDetailView`, owner or staff, uniform 404)
  - `POST /api/v1/orders/:orderNumber/pay/` (`OrderPaymentRetryView`, `Pending_Payment` only)
  - `POST /api/v1/orders/:orderNumber/cancel/` (`OrderCancelView`, `Pending_Payment` only)

## 5. Submit Contact Inquiry & Institutional Partnership Lead
- **Screens**: `frontend/src/pages/contact/ContactPage.tsx` (`/:lang/contact`), `frontend/src/pages/PartnershipsPage.tsx` (`/:lang/partnerships`)
- **Endpoints**:
  - `POST /api/v1/contact/` (`ContactView`, `SessionAuthentication` + `IsAuthenticated`, 3/10m IP rate limit, honeypot `companyWebsite`)
  - `POST /api/v1/leads/` (`LeadsView`, `SessionAuthentication` + `IsAuthenticated`, 3/10m IP rate limit)
