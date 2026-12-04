# Student — Drawbacks

Observed on the local stack at `https://localhost` on 2–3 December 2026, checked against `Docs/analysis` SRS FR-011 and FR-013. A disposable account, `lifecycle.student@example.com`, was registered in the browser. `/en/login` includes “Forgot Password?”, and `/en/forgot-password` renders “Reset Your Password” with a “Send Reset Link” button, so the missing-recovery note in `Docs/project-overview/04-technical-and-ux-analysis.md` §2.6 does not apply to this stack.

## The verification email does not verify the account

Registration lands on `/en/profile` as **Unverified**, and the document vault correctly stays closed. The verification mail written by Celery points at `http://localhost:5173/verify-email`, which is not the site the student is using (`https://localhost`). The console mailer also folds the token across a line, so copying the printed URL produces “Verification link is invalid or has expired.”

Until that link works, a student cannot move from Unverified to Verified through the product. The verified checks below were done only after `is_email_verified` was set directly on this disposable account. After that, the profile showed **Verified** and saving a phone number succeeded.

## Verified checkout hits the same payment failure as a guest (SRS FR-008)

Paymob’s Intention API returns 401 because no authentication credentials are configured. A verified student can reach checkout, but “Proceed to Payment” does not open a payment page.
