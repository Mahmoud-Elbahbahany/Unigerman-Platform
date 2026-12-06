# Superuser / System Admin — Verification Checklist

Verify an active superuser (`is_staff=true`, `is_superuser=true`) with a confirmed TOTP device. Keep a staff advisor and a student so the extra powers stay exclusive. Probe paths `/admin`, `/administrator`, `/wp-admin`, and `/backend-admin` return `404` on local dev and on Docker. The real admin URL is `ADMIN_URL_PATH`.

```bash
# Docker Compose
export ADMIN_BASE="https://localhost/${ADMIN_URL_PATH:-unigerman-secure-admin-portal/}"

# Local dev — comment the line above and use this instead
# export ADMIN_BASE="http://127.0.0.1:8000/unigerman-secure-admin-portal/"

cd backend && .venv/bin/python manage.py shell -c "
from authentication.infrastructure.models import User
from django_otp.plugins.otp_totp.models import TOTPDevice
from django_otp.oath import totp
u = User.objects.get(email='test.superuser@unigerman.test')
dev = TOTPDevice.objects.filter(user=u, confirmed=True).first()
print('SUPER_OTP:', f'{totp(dev.bin_key, t0=dev.t0, step=dev.step, digits=dev.digits):06d}')
"
```

## Gate

`createsuperuser` sets `is_staff` and `is_superuser` and requires a 12+ character password. Superusers are not exempt from TOTP, the IP allowlist, the 60-minute idle timeout, or the 5-attempt lockout.

- [ ] With no confirmed device, only `totp/setup/` and logout are reachable.
- [ ] A valid code enrolls the device. Recovery codes are shown once and must be stored outside the repo. A wrong code does not confirm the device.
- [ ] Login works with a current TOTP code and, separately, with one recovery code. That recovery code fails the second time.
- [ ] Five bad codes lock the account. HTML and JSON logs contain no password, TOTP secret, session id, or recovery code.
- [x] `${ADMIN_BASE}logout/` ends the session.

## Index

The home page includes the advisor blocks and the governance blocks.

- [x] Advisor blocks match the database: pending dossiers, order queue (Pending, Paid, Refunded), unanswered inquiries, partnership pipeline.
- [x] Operational health shows live PostgreSQL, Redis, Celery worker, and order reconciliation status.
- [x] Staff roster lists staff and superusers with superuser flag, TOTP, and lockout. Students are absent. Quick links open the user changelist and the audit-log changelist.
- [x] Recent audit events list the latest `AuditLogEntry` rows and omit secrets.
- [x] App index lists: Authentication (`Audit Log Entries` view, `Users` add/change), Catalog (`Categories`, `Products`), Common (`Application error logs` view, `Document vault records`), Inquiries (`Inquiries` change, `Institutional leads`), Orders (`Order Refund Records` view, `Orders` add/change, `Payment Transactions` view).

## Exclusive powers and immutability

- [ ] This user can edit `is_staff`, `is_superuser`, `is_totp_enabled`, `groups`, and `user_permissions`, including on other superusers. The same fields stay read-only for the advisor, who also cannot see governance widgets.
- [ ] Creating a staff user (`is_staff` set, `is_superuser` unset) lets that user into admin only after their own TOTP enrollment, without governance widgets.
- [ ] Promoting a test user shows governance on the next request. Demotion hides it on the next request. Deactivating a staff user blocks the admin gate. A storefront session is not a substitute.
- [ ] A privilege change, a dossier edit, and an allowed order change each append an `AuditLogEntry`.
- [ ] `AuditLogEntry`, `OrderRefundRecord`, and `PaymentTransaction` still have no Add, Change, or Delete buttons.
- [ ] `OrderAdmin` still blocks setting an order to `Paid` by hand and blocks edits to terminal orders.
- [ ] The same governance URL as the advisor, as the student, or with no cookie does not return the roster or health payload (forbidden, or the admin login).

## CLI

```bash
DJANGO_DEBUG=False BACKEND_URL=http://insecure.local .venv/bin/python manage.py check --deploy
.venv/bin/python manage.py reset_totp_device --help
.venv/bin/python manage.py seed_catalog --help
.venv/bin/python manage.py seed_demo_courses --help
.venv/bin/python manage.py check
```

- [x] `DEBUG=False` with a default `SECRET_KEY`, or with `BACKEND_URL` not using `https://`, raises `ImproperlyConfigured`.
- [x] `reset_totp_device` clears that user's TOTP device and Redis lockout.
- [x] `seed_catalog` and `seed_demo_courses` are idempotent.
- [x] `manage.py check` reports `0 issues`.
