# Data Model: Contact Inquiries

## Inquiry

Stored in PostgreSQL through the Django ORM in the inquiries module. No monetary fields. No file uploads.

| Field | Rule |
|---|---|
| id | UUID, primary key, generated on create |
| branch_id | `new-cairo` or `maadi` only |
| name | Required, 2 to 120 characters, trimmed |
| email | Required, valid email, stored lowercase, max 254 characters |
| phone | Egyptian mobile matching ^(?:\+20|0)?1[0125]\d{8}$, normalized to 11 digits starting with `01` |
| service_interest | Required slug of a published catalog category |
| message | Required, 20 to 2000 characters, trimmed |
| status | `new`, `contacted`, or `closed`. Default `new` |
| created_at | Set once at insert, `Africa/Cairo` display in staff administration |
| updated_at | Updated on every status change |
| honeypot | Not stored. Non-empty submissions (`companyWebsite`) are discarded before insert |

Indexes:
- Primary key: `id` (UUID)
- Composite index: `(status, -created_at)` for staff administration status queue filtering
- Composite index: `(branch_id, status, -created_at)` for branch-specific triage

Relationships: `service_interest` refers to a catalog category slug through the catalog application interface. The inquiries module does not import catalog models.

Retention: rows are not deleted in this version. Visitors have no delete action. Staff administration does not offer delete.

### Status transitions

```text
new → contacted → closed
```

Any other change is rejected, including `closed` back to `contacted` or `new`, and `new` directly to `closed`.

## Branch profile (editorial, not a table)

Held in the client dictionaries for both languages.

| Key | Content |
|---|---|
| new-cairo | New Cairo Headquarters, Capital Mall. Saturday–Thursday 10:00–19:00. Approved address, phones, and map URL |
| maadi | Maadi, El Laselky. Approved consultation hours, address, phones, and map URL |

Mailbox for each branch is an environment value on the backend, not a column and not a published phone number.

## Legal document (editorial, not a table)

| Slug | Routes |
|---|---|
| refund-policy | `/en/refund-policy`, `/ar/refund-policy` |
| privacy-policy | `/en/privacy-policy`, `/ar/privacy-policy` |
| terms | `/en/terms`, `/ar/terms` |

Required statements are those in spec FR-007, FR-008, and FR-009.

## Search listing (prepared document, not a table)

Redis holds one XML document. Entries:

- `/en/products/<slug>` and `/ar/products/<slug>` for every active catalog product (100)
- `/en` and `/ar` (the catalog index). The SPA has no separate public address per category, so the site map does not invent `/categories/<slug>`
- `/en/partnerships`, `/ar/partnerships`
- `/en/contact`, `/ar/contact`
- the six legal routes above

Each entry has `lastmod` as decided in research.md.
