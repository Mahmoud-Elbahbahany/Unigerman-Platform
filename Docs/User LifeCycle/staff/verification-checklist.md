# Staff Advisor — Verification Checklist

Verify an active advisor (`is_staff=true`, `is_superuser=false`) with a confirmed TOTP device, plus a student account. The storefront is bilingual. The staff UI is Django admin, in whatever language it renders. `/admin`, `/administrator`, `/wp-admin`, and `/backend-admin` stay `404` on local dev and on Docker.

```bash
# Docker Compose
export ADMIN_BASE="https://localhost/${ADMIN_URL_PATH:-unigerman-secure-admin-portal/}"

# Local dev — comment the line above and use this instead
# export ADMIN_BASE="http://127.0.0.1:8000/unigerman-secure-admin-portal/"

# Current 6-digit code for the seeded advisor (local shell)
cd backend && .venv/bin/python manage.py shell -c "
from authentication.infrastructure.models import User
from django_otp.plugins.otp_totp.models import TOTPDevice
from django_otp.oath import totp
u = User.objects.get(email='test.staff@unigerman.test')
dev = TOTPDevice.objects.filter(user=u, confirmed=True).first()
print('STAFF_OTP:', f'{totp(dev.bin_key, t0=dev.t0, step=dev.step, digits=dev.digits):06d}')
"
```

## Gate

- [x] A staff user with no confirmed device can open only `totp/setup/` and logout. Any other admin URL redirects to `totp/setup/`.
- [ ] A valid code confirms the device. Recovery codes (`StaffTOTPRecoveryCode`) are shown once. The next login needs a current code or a single-use backup code. A used backup code fails the second time. A wrong confirm code does not enroll the device. *(Confirmed TOTP login verified; recovery code flow not exercised)*
- [ ] Five failed login or OTP attempts lock the account and the IP for 15 minutes (`429` and `Retry-After`). The page does not say whether the password was correct. *(Not exercised)*
- [ ] An IP outside `STAFF_IP_ALLOWLIST` is blocked by `StaffIPDefenseMiddleware`. *(Not exercised)*
- [ ] Idle time past 60 minutes ends the session (`StaffSessionIdleTimeoutMiddleware`). *(Not exercised)*
- [x] After logout, an admin changelist with no session is the login page, with no student or order data.

## Advisor index

Signed in and confirmed, `${ADMIN_BASE}` shows advisor operations and hides governance.

- [x] Pending admissions (7 days): new non-staff signups and recent uploads match the database. **Open Dossiers** lists those students.
- [x] Orders queue shows Pending, Paid, and Refunded counts plus recent orders. An order page shows items and payment state.
- [x] Unanswered contact inquiries (newest 20) match `POST /api/v1/contact/`. Marking one handled removes it after refresh.
- [x] Institutional pipeline lists New, Contacted, Feasibility, MoU Signed, and Closed. With `inquiries.change_institutionallead`, `POST ${ADMIN_BASE}crm/lead/<uuid>/update/` saves status and notes under CSRF and survives reload.
- [x] Staff roster, TOTP/lockout column, and system health are absent. `is_staff`, `is_superuser`, `is_totp_enabled`, `groups`, and `user_permissions` are read-only. Staff cannot edit or delete a superuser.

## Dossiers, catalog, orders

Assign the advisor the model permissions you expect them to have before these steps.

- [ ] On a student, order and document inlines are readable. Preview and download stream the uploaded file. That URL is not a public catalog link. `dossier_reviewed_at` and `dossier_reviewed_by` can be set.
- [ ] Editing a course description invalidates the Redis catalog cache.
- [ ] Staff can cancel a `Pending_Payment` order and cannot set `Paid` by hand or edit a terminal order (`Cancelled`, `Refunded`, `Failed`).
- [ ] A full refund of a `Paid` order requires a reason of at least 5 characters. Shorter reasons are rejected. Live Paymob uses `settlement_type="paymob"` (`Pending` then `Confirmed` or `Failed`). Without Paymob, `settlement_type="ledger"` records the refund and the order becomes `Refunded`.
- [ ] The student's `/:lang/orders/:orderNumber` page shows the new status after refresh.
- [ ] `AuditLogEntry`, `OrderRefundRecord`, and `PaymentTransaction` have no Add, Change, or Delete controls. Each staff create, update, delete, or refund writes an `AuditLogEntry` with actor email, IP, and change message.

## Storefront isolation

- [ ] Signing in on `/en/login` with the staff account does not open another person's student data, and it does not replace admin TOTP.
- [ ] A guest `GET /api/v1/student/dashboard/` is `401` or `403`, and `/:lang/dashboard` redirects to login. The React app has no staff route or admin link (`admin_isolation` test passes).
