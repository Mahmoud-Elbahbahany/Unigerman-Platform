# Guest / Visitor — Drawbacks

Observed on the local stack at `https://localhost` on 3 December 2026, checked against `Docs/analysis` (SRS FR-001–FR-018) and `Docs/project-overview/04-technical-and-ux-analysis.md`. English and Arabic public pages, a direct course URL, catalog, cart, contact, partnerships, login, and guest checkout were exercised in the browser.

These analysis notes are already fixed on this stack and are not drawbacks: a direct open of `/en/courses/german-proficiency-assessment` renders the course (SRS FR-002); `/sitemap.xml` and `/robots.txt` return 200; `/en/login` links to `/en/forgot-password`; checkout shows a remove control and the terms box starts unchecked (SRS FR-005, FR-006).

## Arabic pages still leak English (SRS FR-004)

`/ar` is `dir=rtl`, but the homepage still shows `Max 10`, the German vocabulary card in English, and `Cairo • Germany Academic Bridge`. Branch street addresses stay in English. `Docs/project-overview/04-technical-and-ux-analysis.md` §2.5 records the same class of leakage.

## Checkout never reaches Paymob (SRS FR-008)

Placing a guest order for “German Proficiency Assessment & Placement” (650.00 EGP) creates the order, then “Proceed to Payment” returns the browser to `https://localhost/en`. Django logs:

`Paymob Intention API returned status 401: {"detail":"Authentication credentials were not provided."}`

The guest cannot pay, retry payment, or open the 24-hour order link that follows a Paymob redirect. Opening `/en/orders/UG-20261202-8NH5YY68` without that pass shows only “Something went wrong. Please try again.” There is no invoice, retry, or cancel control.

## Partnership leads fail (SRS FR-016 page loads; the save does not)

Submitting the institutional form on `/en/partnerships` shows “The inquiry could not be sent. Your entries are kept. Try again.” The same payload the form sends (`kind`, `institution`, `role`, `audience`, `intent`, `locale`) returns HTTP 500. Postgres raises `relation "institutional_leads" does not exist` on `POST /api/v1/leads/`.

## Contact form can show a raw validation string

The first click on “Send inquiry” with a complete form displayed `Too small: expected string to have >=1 characters` above the message field. A second submit with the same values succeeded (“Your inquiry was received.”). The message is an untranslated schema error, so a visitor can see it instead of a field label.
