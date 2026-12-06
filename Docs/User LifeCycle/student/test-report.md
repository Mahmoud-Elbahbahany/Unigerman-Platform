# Student test report — 6 Dec 2026

## Browser loop, 6 Dec 2026, 17:04

`/en/not-found` shows "Service Not Found". Logging out of a storefront session that was actually `test.superuser@unigerman.test` (the admin login and the storefront share the `127.0.0.1` cookie) landed on `/en/login?returnTo=%2Fen%2Fprofile`. Signing in as `test.student@unigerman.test` returned to `/en/profile` with that email, Verified, and Document Vault. The admin home then said this student is authenticated and not authorized.

## Continued pass

Log Out on `/en/dashboard` now reaches `/en/login`. The dashboard lists order `UG-20261206-UA96KT27` as Cancelled, `650.00 EGP`. The first logout failure was CSRF: the API rejected `Origin: http://127.0.0.1:5173` until that origin was added on the test API process.

## Browser-only pass

The storefront session was still `test.student@unigerman.test`. The menu shows that email, Profile, and Log Out. Contact renders the inquiry form. Clicking Log Out left the same session in place and showed no alert. On the staff admin login, Django reports: authenticated as this student, not authorized to access the page.

# Student test report — 6 Dec 2026 (second pass)

Account `test.student@unigerman.test`. Password is in `credentials-used.txt`. Paymob was not used. Docker HTTPS was not available.

## Passed

- Browser login reaches `/en/dashboard` with the four admissions milestones, an empty order list, and vault `0 / 4`.
- A wrong password shows the alert "Invalid email or password." and does not sign in. The API returns `401`.
- `POST /api/v1/auth/login/` returns `200`. With the session cookie, dashboard and profile return `200`.
- Checkout created `UG-20261206-UA96KT27` (`201`, `650.00` EGP). `GET` of that order returned `200`. An unknown order number returned `404`.
- `POST /api/v1/orders/UG-20261206-UA96KT27/cancel/` with a fresh CSRF token returned `200` and status `Cancelled`.
- Logout returns `204`, then `/auth/me/` returns `401`.
- `/admin/` returns `404`.

## Failed

- Forgot-password for this real address returns `500`. The unknown-address response stays `200` and does not reveal that the address exists, but the registered path is broken.

## Not run

Arabic dashboard, unverified upload block, email change, vault upload, account deletion, contact and lead rate limits, five-failure lockout, and a second student's document id. The first cancel attempt in the earlier pass failed only because the test sent a stale CSRF token.
