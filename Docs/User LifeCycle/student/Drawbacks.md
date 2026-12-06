# Student — Drawbacks

Observed in post-remediation live browser testing on `http://127.0.0.1:5173` on 6 December 2026 (using `test.student@unigerman.test`).

**Verified Working**:
- Login (`POST /api/v1/auth/login/`) succeeds and lands on `/en/dashboard` (**Student Tracking Dashboard**) showing all 4 Admissions Milestones, Orders, and Document Vault (`0 / 4`) with zero console errors.
- `/en/profile` renders Account Information, Document Vault (`0 / 10` quota, `GET /api/v1/documents/` HTTP 200), and Security Settings.
- `/en/contact` and `/en/partnerships` render cleanly once authenticated.
- Clean `Log Out` (`POST /api/v1/auth/logout/` → HTTP `204`) invalidates the server session and returns the user to Guest state; `Header.tsx` now handles logout errors with an accessible `role="alert"` banner.
- `studentDashboard.ts` and `LoginPage.tsx` now route through `apiClient` (no double `/api/v1` prefix) and trigger an in-tab `CartStore` refresh after login cart merge.

## 1. Paymob Checkout Requires Live Credentials in `.env`
In local environments without valid Paymob API credentials configured, `POST /api/v1/checkout/` creates the order but Paymob's Intention API returns HTTP `401`, preventing end-to-end payment completion.
