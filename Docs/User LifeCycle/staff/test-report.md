# Staff advisor test report — 6 Dec 2026

## Continued pass

A clean browser login reached `/unigerman-secure-admin-portal/` as `test.staff@unigerman.test`. The page shows Pending Admissions (3 sign-ups), Orders Queue, one unanswered inquiry, the cancelled student order, and the CRM pipeline. It does not show Staff Roster or System Health. The Log out button ends on "Logged out".

## Browser-only pass

`/unigerman-secure-admin-portal/login/` shows the email, password, and OTP fields. The login button has no accessible name. Submitting the staff email, password, and a current OTP did not replace the existing student session. The page then asked to select an OTP device and still said the browser is authenticated as `test.student@unigerman.test`. Opening `/logout/` returned to the login page with that same student session. The staff index was not reached in the browser.

# Staff advisor test report — 6 Dec 2026 (second pass)

Account `test.staff@unigerman.test`. Password is in `credentials-used.txt`. Sign-in used a current TOTP code against `http://127.0.0.1:8000/unigerman-secure-admin-portal/login/`.

## Passed

- Login returned `200` and the final URL was the admin index.
- The index HTML includes Pending, Orders, and Institutional.
- The same HTML does not include Staff Roster, System Health, or Governance.
- `/admin/` returns `404`. The real login URL returns `200` before authentication.

## Not run

Recovery-code reuse, lockout, IP allowlist, idle timeout, dossier edit, catalog cache, refund, and audit-row checks. Redis authentication is failing, so lockout cannot be judged on this API process.
