# Superuser test report — 6 Dec 2026

## Continued pass

After the staff logout, `test.superuser@unigerman.test` signed in with TOTP and landed on the admin home. The page includes Staff Roster, System Health, Governance, and Pending Admissions.

## Browser-only pass

The superuser login was not reached. The admin site kept the student session, so a second account could not be entered in this browser. The earlier API pass remains the evidence that this account's index includes Staff Roster, System Health, and Governance.

# Superuser test report — 6 Dec 2026 (second pass)

Account `test.superuser@unigerman.test`. Password is in `credentials-used.txt`. Sign-in used a current TOTP code.

## Passed

- Login returned `200` on `/unigerman-secure-admin-portal/`.
- The index includes the advisor blocks (Pending, Orders, Institutional) and the governance blocks (Staff Roster, System Health, Governance).
- `/admin/` returns `404`.

## Not run

Promote and demote, deactivation, immutable audit and payment screens, `reset_totp_device`, catalog seed commands, and `manage.py check --deploy`. Those were left unrun because Redis auth is already failing and the Compose nginx stack is down. The word "error" appears in the superuser HTML; that match is the Application error logs label, not a failed request.
