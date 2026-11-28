# Data Model: Institutional Partnerships and Corporate Sectors

No database tables are introduced. These are client content and form shapes.

## Partnership audience

| Field | Rule |
|-------|------|
| id | `universities` or `schools` |
| initial | `universities` whenever the partnerships page opens |
| address | Unchanged by a switch |

Schools content covers language integration, teacher training, and a university pipeline for IGCSE, American, and Thanaweya Amma. Universities content is the blueprint below.

## Blueprint step

Eight ordered steps, ids `1` through `8`, matching FR-004 titles from feasibility through alumni pathways.

| Field | Rule |
|-------|------|
| order | 1–8, unique, shown in that order |
| title, summary, milestone, deliverables | Required in English and Arabic |
| planningWindow | One non-empty guidance string per language. Not a contractual duration. |
| expanded | Collapsed by default. Pointer and keyboard toggle it. Focus stays visible. |

## Corporate sector

| id | fragment | Offer |
|----|----------|--------|
| cars | `#cars` | Fleet leasing and luxury rental |
| agriculture | `#agriculture` | Desert land reclamation and investment in Egypt |
| events | `#events` | International educational fairs and exhibitions |

Each sector has a bilingual heading, summary, and image that fits a 375px width without horizontal scroll. These sections stay secondary in navigation.

## Institutional inquiry

| Field | Rule |
|-------|------|
| institution | Required, trimmed, non-empty |
| role | Required, trimmed, non-empty |
| audience | `schools` or `universities`, matching the active presentation |
| intent | Required, trimmed, non-empty |
| locale | `en` or `ar` from the address |

**States**: editing → pending (submit disabled) → accepted, or editing → pending → retry. Accepted copy says the inquiry was received and does not say a memorandum is signed. Retry keeps the entered values and offers another attempt. No local persistence.
