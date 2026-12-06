# Guest / Visitor — Drawbacks

Observed in live browser testing on `http://127.0.0.1:5173` and code audit on 6 December 2026 (post `013-guest-boundary-role-dashboards` and `014-paymob-refunds-totp-recovery`).

**Verified Working**:
- `/` redirects to `/en/courses` and renders 112 catalog services and 11 category pills.
- Direct course detail URL `/en/courses/german-proficiency-assessment` renders price (`650.00 EGP`), syllabus, and `Enroll Now`.
- `GuestBoundaryGuard` redirects `/en/dashboard`, `/en/checkout`, `/en/contact`, and `/en/partnerships` to `/en/login?returnTo=...`.
- `/en/refund-policy` is publicly accessible.
- `/admin/` probe trap returns HTTP `404` (`"Resource not found"`).

## 1. Arabic Catalog Cards Still Leak English Descriptions
Switching to `/ar/courses` sets `html[dir="rtl"]` and `html[lang="ar"]` and translates UI chrome, but multiple seeded catalog products display untranslated English descriptions alongside Arabic titles (e.g., `german-proficiency-assessment`, `german-interview-training`, `german-learning-roadmap`, `complete-language-support-program`, `german-language-a1-b2`, `quick-online-consultation`).

## 2. Raw Category Slug Shown on Course Detail Badge
On `/en/courses/german-proficiency-assessment`, the category badge renders the raw slug `german-language` instead of the localized category name (`German Language`).

## 3. Navigation Links Expose Protected Routes to Guests
`Header.tsx` and `Footer.tsx` display `About`, `Services`, `Partnerships`, and `Contact` links to unauthenticated Guests, even though all four routes are wrapped in `GuestBoundaryGuard` and immediately bounce Guests to `/:lang/login?returnTo=...`.

## 4. Card Heading Link Does Not Navigate
On `/en/courses`, clicking a course card's `<h2>` title link focuses/scrolls the card without navigating; the visitor must click the `View Details` button to open `/en/courses/:slug`.

## 5. Hardcoded English Strings on Auth Token Pages
`VerifyEmailPage.tsx` and `ResetPasswordPage.tsx` contain hardcoded English UI copy (`"Email Verification"`, `"Continue to Catalog"`, `"Back to Home"`, token-missing/success messages) that does not translate in `/ar/*`.

## 6. Unrouted `HomePage.tsx` Dead Code
`frontend/src/pages/HomePage.tsx` and its section components remain in the repository, but `/:lang` index redirects directly to `/:lang/courses`, making the marketing homepage unreachable.
