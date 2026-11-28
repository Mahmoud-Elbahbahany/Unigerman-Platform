# Quickstart: Contact, Legal, and Search Discovery

Validation guide only. Implementation steps live in `tasks.md`.

## Prerequisites

- Backend stack from `specs/001-core-infrastructure` running, including the worker and Redis.
- Catalog from `specs/002-catalog-engine` loaded (100 active services and published categories).
- SPA shell from `specs/003-spa-foundation-i18n`.
- Transactional mail settings from `specs/008-paymob-celery-worker`.
- Branch mailbox settings present in the backend environment (one address for New Cairo, one for Maadi).

## Checks

1. **Contact, English and Arabic.** Open `/en/contact` and `/ar/contact` at 375px width. Confirm Capital Mall hours (Saturday–Thursday, 10:00–19:00), El Laselky hours, phones, and a map control that leaves the site. Submit a valid Maadi inquiry. Expect confirmation within one second and a staff row with status `new`. Submit the same form for New Cairo.
2. **Validation.** Submit an empty form, a short message, and a phone that is not an Egyptian mobile. Expect field guidance and no new row.
3. **Spam.** Fill the hidden company-website field and submit. Expect the same confirmation as a success, no new row, and no mail task. Send four requests from one address within ten minutes. The fourth is refused.
4. **Mail failure.** Stop the worker or the mail path, submit a valid inquiry, and confirm the row remains `new` and is visible in staff administration. Restore the worker and confirm a later valid inquiry notifies only the selected branch.
5. **Status.** In staff administration, move `new` to `contacted`, then to `closed`. Confirm `closed` cannot return to `contacted`, and that delete is unavailable.
6. **Legal.** Open the six legal routes. Confirm the 14-day window, four non-refundable milestones, sharing with universities, UniAssist, blocked-account banks, and the embassy, Egyptian law and Cairo courts, and the visa-date disclaimer, in both languages, right-to-left in Arabic.
7. **Search.** `GET /robots.txt` and `GET /sitemap.xml` on the public origin return 200. The site map includes 200 product URLs (100 slugs × 2 languages), `/en` and `/ar` for the catalog index, partnerships, contact, and the six legal URLs, each with `lastmod`. It does not list `/categories/<slug>`. A disallowed path is the API prefix, the profile routes, and the staff prefix. Open one product URL from the map and confirm the visible title and description match that service.
8. **Quality gate.** Run the project’s Python tests for inquiry validation and notification handoff, and the client tests for the form. Browser coverage of contact, the three legal pages, the site map, and crawl rules is the release check named in the spec.
