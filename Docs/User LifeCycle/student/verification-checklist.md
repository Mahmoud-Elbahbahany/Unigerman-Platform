# Student — Verification Checklist

Verify a normal student (`is_staff=false`, `is_superuser=false`). Use a second student to prove orders and documents stay private. Repeat UI steps under `/en` and `/ar`.

```bash
# Docker Compose
export FRONTEND_URL="https://localhost"
export API_BASE="https://localhost/api/v1"

# Local dev — comment the block above and use this instead
# export FRONTEND_URL="http://127.0.0.1:5173"
# export API_BASE="http://127.0.0.1:5173/api/v1"
```

## Register, verify, session

- [x] `/register` rejects passwords under 12 characters in the browser and on `POST /api/v1/auth/register/`.
- [x] A successful registration sets an `HttpOnly` session cookie, stores no token in `localStorage`, and lands on `/profile` with **Unverified** and `VerificationBanner` in the header.
- [x] Unverified `POST /api/v1/documents/` returns `403` (`email_not_verified`).
- [x] The 24-hour link `/verify-email?token=...` sets `is_email_verified=true`. The profile shows **Verified** and the banner is gone. On local console mail, read the token from the log, or mark the test user verified in the shell only when mail is not configured.
- [x] Valid login on `/:lang/login` returns that student from `GET /api/v1/auth/me/` and lands on `returnTo` or `/:lang/dashboard`. A wrong password shows `role="alert"` and does not sign in.
- [x] Five consecutive failed logins return `429` and lock the account for 15 minutes.
- [ ] A guest cart in `unigerman_cart` merges on login and the header badge updates in that tab without a reload. *(Not exercised)*
- [x] **Log Out** calls `POST /api/v1/auth/logout/` (`204`). The next `/auth/me/` is unauthenticated. Protected routes, including a reload in another tab, go to login. A failed logout shows `role="alert"` and keeps the session.
- [ ] `POST /api/v1/auth/reset-password/` invalidates active sessions on other devices. The response does not reveal whether the email exists. *(Not exercised)*

## Dashboard and profile

- [x] `GET /api/v1/student/dashboard/` returns `200`. While it is in flight the page shows `aria-busy` or `role="status"`. If the request fails, the page states what failed and offers a retry.
- [x] **Admissions Milestones** lists Account Verified, Paid Order, Vault Complete, and Advisor Review.
- [x] **My Orders** lists orders, or an empty state with **Browse Courses**.
- [x] **Document Vault** shows `X / 4` for Passport, High School Transcript, Language Certificate, and University Admission.
- [x] Profile name and email match `/auth/me/`. `PATCH /api/v1/profile/` (phone) survives reload.
- [ ] Change password: a wrong current password shows an error; a valid one means the old password no longer logs in. *(Not exercised)*
- [ ] `POST /api/v1/profile/change-email/` does nothing until `POST /api/v1/profile/confirm-email/` with a valid token. A bad token does not change the address. *(Not exercised)*
- [x] Vault accepts PDF, JPEG, or PNG at or under 5 MB. Preview (`GET /api/v1/documents/:id/preview/`) sends `Content-Security-Policy: sandbox; default-src 'none'`. Download and delete work for the owner.
- [x] A file over 5 MB or a disallowed MIME type returns `400`.
- [x] Another student's document id or order number returns a uniform `404` (no id enumeration) and the UI shows none of their payment data.
- [x] `POST /api/v1/profile/delete/` on a disposable account ends the session, removes the user and vault files, and leaves `Order` rows with `user=NULL`.

## Checkout, orders, inquiries

- [x] `/:lang/checkout` and `/:lang/create-order` explain an empty cart. With lines, totals and a single pay control render; the control stays disabled while `POST /api/v1/checkout/` runs and creates one order. You can open `/:lang/orders/:orderNumber`.
- [ ] The server recomputes totals from Postgres. A tampered client total is ignored. *(Not exercised)*
- [ ] With Paymob configured, payment redirects to Paymob and `POST /api/v1/webhooks/paymob/` moves the order to `Paid`. The student never sees the webhook secret. Without Paymob, the order stays `Pending_Payment` and this box stays unchecked.
- [ ] The student can cancel their own `Pending_Payment` order and can retry pay while it is payable. A second cancel, pay on a finished order, or cancel of a `Paid` order is rejected in the UI (Law 181/2018). *(Not exercised)*
- [x] Signed-in `/contact`, `/partnerships`, `/services`, and `/about` load. Valid contact and lead posts create one record each. Missing required fields stay on the form. A fourth submission inside 10 minutes from the same IP returns `429` with `Retry-After: 600`.

## Admin denial

- [x] `/admin` returns `404`. `${ADMIN_URL_PATH}` with this session does not show the staff index (`302` to admin login or `403`).
