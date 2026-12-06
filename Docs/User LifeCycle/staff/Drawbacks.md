# Staff Advisor — Drawbacks

Observed in post-remediation live browser testing on `http://127.0.0.1:8000/unigerman-secure-admin-portal/` on 6 December 2026 (using `test.staff@unigerman.test`).

**Verified Working**:
- `/admin/` probe trap returns HTTP `404` (`"Resource not found"`).
- TOTP login at `/unigerman-secure-admin-portal/login/` succeeds and renders the **Staff Advisor Operations & University CRM Dashboard** (Pending Admissions, Orders Queue, Recent Orders, Unanswered Contact Inquiries, Institutional University CRM Pipeline).
- **Superuser Governance & System Health Dashboard** is strictly hidden from Staff Advisors.
- Clean logout at `/unigerman-secure-admin-portal/logout/`.
- Nginx `nginx.conf.template` + `entrypoint.sh` now substitute `${ADMIN_URL_PATH}` dynamically from `.env` and serve `/static/` via shared `static_data` volume.

## 1. Newly Provisioned Staff Without Explicit Groups See Empty Model List
A newly created Staff account (`is_staff=True`, `is_superuser=False`) with no Django groups/permissions assigned can view the Operations Dashboard summary cards, but the admin model list below displays `"You don’t have permission to view or edit anything."` There is no default "Staff Advisor" Django Group seeded automatically by migrations or management commands.

## 2. No Seeded Staff Account in Local Database
No management command or fixture seeds a development Staff Advisor account; operators must manually create one via Django shell or Superuser admin.
