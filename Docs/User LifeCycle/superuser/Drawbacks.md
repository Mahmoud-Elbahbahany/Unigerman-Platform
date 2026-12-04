# Superuser / Admin — Drawbacks

Observed on the local stack at `https://localhost` on 2–3 December 2026, checked against `Docs/analysis` SRS FR-014. Privilege editing, audit review, and other superuser web screens were not reachable. CLI commands were out of scope for this browser pass. The SRS diagram’s `/staff-admin/login/` is also the public homepage, so it is not an alternate way in.

## The public admin URL is the marketing site

`ADMIN_URL_PATH` is `unigerman-secure-admin-portal/`. Opening `https://localhost/unigerman-secure-admin-portal/login/` serves the public homepage and the app redirects to `https://localhost/en`. Nginx proxies `/secure-admin-portal/` instead, and that path returns HTTP 404. Django itself answers HTTP 200 for `/unigerman-secure-admin-portal/login/` only from inside the Django container. A superuser cannot open the admin, including TOTP enrollment, through the site.

## This database has no superuser

The local user table has no row with `is_superuser=True`. Privilege changes, superuser-account management, and the admin-side actions shared with staff cannot be signed into.
