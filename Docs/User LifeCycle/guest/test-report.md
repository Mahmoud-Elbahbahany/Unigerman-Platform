# Guest test report — 6 Dec 2026

## Continued pass

After a real logout, `/en/contact` and `/en/checkout` both end on `/en/login?returnTo=` for those paths. The storefront is running again at `http://127.0.0.1:5173`.

## Browser-only pass

`/en/refund-policy` loads with the heading "Refund policy" and no login redirect. A later visit to `/en/contact` still showed the contact form because the browser was still signed in as the student. Log Out was visible in the menu, the click did not end the session, and no alert appeared. Guest contact was therefore not rechecked in a clean window during this pass.

# Guest test report — 6 Dec 2026 (second pass)

Local storefront `http://127.0.0.1:5173` and API `http://127.0.0.1:8000`. Docker nginx is still stopped, so the HTTPS checklist was not run. `unigerman_django` is still crash-looping on a stale mount. Redis rejects the API password (`AuthenticationError`), so `GET /api/health/` stays `503` with `redis_connected: false`.

## Passed

- `/` and `/fr/courses` end on `/en/courses`.
- `/ar/courses` renders RTL (`dir=rtl`, `lang=ar`) with Arabic chrome and the heading "الدراسة في ألمانيا - الخدمات التعليمية".
- Logged-out `/en/dashboard` ends on `/en/login?returnTo=%2Fen%2Fdashboard`.
- A wrong student password stays on `/en/login` and shows an alert: "Invalid email or password."
- Catalog, sitemap, and product image behave as in the first pass (`200`, `ETag`, `304`).
- Guest calls to account, checkout, contact, and leads return `401`. Documents return `403`.
- `/admin/`, `/administrator/`, `/wp-admin/`, and `/backend-admin/` return `404`.
- `POST /api/v1/auth/register/` with a short password returns `400` and says the password must be at least 12 characters.
- `POST /api/v1/auth/forgot-password/` for an unknown email returns `200` and the same message used for a registered email: "If this email is registered, a password reset link has been sent."

## Failed

- `POST /api/v1/auth/forgot-password/` for `test.student@unigerman.test` returns `500` (HTML error page). The unknown-email path does not.

## Not run

Cart undo, keyboard-only login, invalid verify and reset token pages, open-redirect sanitizing, and Docker TLS headers.
