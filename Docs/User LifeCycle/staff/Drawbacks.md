# Staff Advisor — Drawbacks

Observed on the local stack at `https://localhost` on 2–3 December 2026, checked against `Docs/analysis` SRS FR-014. Staff dossier, catalog, order, refund, and audit screens were not reachable, so those operations were not exercised. The public menu does not link to Django admin, which matches the “unlinked” part of FR-014.

## The public admin URL is the marketing site

SRS §2 diagrams staff entry as `/staff-admin/`. `https://localhost/staff-admin/login/` returns the public homepage title, the same way the configured admin path does.

`ADMIN_URL_PATH` is `unigerman-secure-admin-portal/`. Opening `https://localhost/unigerman-secure-admin-portal/login/` returns the public homepage (`<title>UniGerman Platform | Study in Germany</title>`), and the browser then lands on `https://localhost/en`.

Nginx proxies a different prefix, `/secure-admin-portal/`. That URL returns HTTP 404. Inside the Django container, `http://127.0.0.1:8000/unigerman-secure-admin-portal/login/` returns HTTP 200. Staff cannot open the TOTP login from the site.

## This database has no staff account

The local user table contains only students (`is_staff=False`). There is no advisor to enroll in TOTP or to sign in, even if the proxy path matched Django.
