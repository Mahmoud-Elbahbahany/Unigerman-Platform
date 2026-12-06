# Guest / Visitor — Verification Checklist

Verify the **Guest** role (`AnonymousUser`) on the stack you are shipping. Use a private window. Repeat UI steps under `/en` and `/ar` unless a step names one language.

```bash
# Docker Compose (nginx TLS)
export FRONTEND_URL="https://localhost"
export API_BASE="https://localhost/api/v1"
export BACKEND_ORIGIN="https://localhost"

# Local dev (Vite + Django) — comment the block above and use this instead
# export FRONTEND_URL="http://127.0.0.1:5173"
# export API_BASE="http://127.0.0.1:5173/api/v1"
# export BACKEND_ORIGIN="http://127.0.0.1:8000"
```

## Browse

- [ ] `${FRONTEND_URL}/` redirects to `/en/courses` (`html[lang="en"]`, `html[dir="ltr"]`).
- [ ] Catalog search and category pills filter courses and update the URL query. At 375 px and 1280 px there is no horizontal page scroll. Primary controls are at least 44 px tall and show a visible focus ring on Tab.
- [ ] **العربية** switches to `/ar/courses` (`html[lang="ar"]`, `html[dir="rtl"]`). Switching back to EN keeps the current path. `/fr/courses` redirects to `/en`.
- [ ] **View Details** opens `/:lang/courses/:slug` with EGP price, syllabus, and cover image. A missing image does not blank the page.
- [ ] `/refund-policy`, `/privacy-policy`, `/privacy`, and `/terms` load in both languages with no login redirect.
- [ ] An unknown path renders `NotFoundPage` (`/:lang/not-found`) with a link back to the catalog.

## Cart

- [ ] Adding a course writes `localStorage['unigerman_cart']`. Quantity stays in 1–10. The line survives reload and matches across tabs.
- [ ] Remove offers a 5-second undo. Undo restores the line; after the buffer the line stays gone. Clearing site data clears the cart.
- [ ] No JWT or session token is stored in `localStorage` or `sessionStorage`.

## Boundary

While logged out, open each path under `/en` and `/ar`: `dashboard`, `checkout`, `create-order`, `orders/TEST-1`, `profile`, `contact`, `partnerships`, `services`, `about`.

- [ ] Each ends on `/:lang/login?returnTo=` with that path encoded. Dashboard, checkout, or form content is not the final screen.
- [ ] Login is keyboard-usable: labeled email and password, Enter submits, empty or wrong credentials show a visible error.
- [ ] After a real student login, an on-site `returnTo` is honored and the guest cart merges. `returnTo=https://evil.com` is not followed (you land on `/en/dashboard` or another on-site path).
- [ ] `/register` in both languages shows validation errors. A successful registration does not leave you on a protected page you did not request.
- [ ] `/verify-email?token=invalid` and `/reset-password?token=invalid` keep the query on the language route and say the link is invalid. Forgot-password does not reveal whether the email exists.

## API

```bash
curl -sk -o /dev/null -w "health: %{http_code}\n" "${BACKEND_ORIGIN}/api/health/"
curl -sk -D - -o /dev/null "${API_BASE}/categories/" | head -n 20
curl -sk -o /dev/null -w "products: %{http_code}\n" "${API_BASE}/products/"
curl -sk -o /dev/null -w "sitemap: %{http_code}\n" "${API_BASE}/sitemap.xml"
curl -sk -o /dev/null -w "me: %{http_code}\n" "${API_BASE}/auth/me/"
curl -sk -o /dev/null -w "dashboard: %{http_code}\n" "${API_BASE}/student/dashboard/"
curl -sk -o /dev/null -w "documents: %{http_code}\n" "${API_BASE}/documents/"
curl -sk -o /dev/null -w "order: %{http_code}\n" "${API_BASE}/orders/ANY/"
curl -sk -X POST -o /dev/null -w "checkout: %{http_code}\n" "${API_BASE}/checkout/"
curl -sk -X POST -o /dev/null -w "contact: %{http_code}\n" "${API_BASE}/contact/"
curl -sk -X POST -o /dev/null -w "leads: %{http_code}\n" "${API_BASE}/leads/"
```

- [ ] `/api/health/`, `/categories/`, `/products/`, and `/sitemap.xml` return `200` with no `Authorization` header. Responses include `X-Request-ID`.
- [ ] `/products/:slug/image/` returns `ETag` and `304` when `If-None-Match` matches.
- [ ] `/auth/me/`, `/student/dashboard/`, `/documents/`, `/orders/ANY/`, `/checkout/`, `/contact/`, and `/leads/` return `401` or `403`, and no order, inquiry, or document is created.

## Probes and transport

```bash
for p in /admin/ /administrator/ /wp-admin/ /backend-admin/; do
  curl -sk -o /dev/null -w "${p} -> %{http_code}\n" "${BACKEND_ORIGIN}${p}"
done
```

- [ ] Those four paths return `404`. A `404` is not the real staff URL.
- [ ] On Docker HTTPS, port 80 returns `301` to `https://...`, and `/` includes `Strict-Transport-Security`, `Content-Security-Policy`, and `X-Frame-Options: DENY`.
