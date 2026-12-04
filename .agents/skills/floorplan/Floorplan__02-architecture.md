# Prompt: Write only `floorplan/architecture.json`

- **Project root:** `[PATH]`
- **Audience:** everyone
- **Scan notes I will paste, if any:** `[PASTE SCAN SUMMARY OR "explore the repo yourself"]`

Write one JSON file and nothing else. Do not describe individual files here.

## Contract

```json
{
  "$schema": "floorplan/architecture@1",
  "audience": "everyone",
  "project": {
    "name": "",
    "summary": "",
    "entrypoints": []
  },
  "ignore": [],
  "nodes": [],
  "edges": [],
  "annotations": [],
  "flows": [],
  "tour": []
}
```

A node has `id`, `label`, `kind`, `summary`, optional `parent`, `paths`, optional `exclude`, and for kind `external` only: `packages` and/or `hosts`.

| `kind` | Meaning |
|---|---|
| `ui` | The app people use |
| `service` | A program that answers requests |
| `worker` | Tasks that run on their own or on a timetable |
| `library` | Shared code |
| `feature` | One product area inside a service or a UI |
| `data` | How records are stored, including changes to that storage |
| `config` | Settings and wiring |
| `test` | Automatic checks |
| `script` | Run by hand or by release tooling |
| `infra` | How a new version is put live |
| `external` | A database or another company's service. Owns no files. |

## Boundaries

Top board: 3–9 chips. Ask what is deployable or ownable, and what it talks to.

Children: 3–12 under a big chip, by responsibility. If the code is truly layered (routes, then the work, then stored records), mirror the layers.

Globs: parent broad (`backend/app`), child narrow (`backend/app/orders`). A file belongs to the deepest node whose paths match and whose exclude does not.

Cover more than 90% of code files. Paths use forward slashes and are relative to the project root.

A pattern with no wildcard also matches the directory (`backend/app` means `backend/app/**`). Next-style folders `[id]` and `[...slug]` match that folder literally when the whole segment is in brackets.

Do not go deeper than three levels. The map already zooms into folders and files.

## Edges

Leave out imports and web calls that are written in the code. Add only: database reads and writes, queues, scheduled jobs, incoming webhooks, and service-to-service calls whose address is only in settings.

`from` and `to` are a node id or a file path. `kind` is `import`, `call`, `http`, `rpc`, `event`, `queue`, `data`, or `config`.

## Flows and tour

1–3 flows, at least 2 steps each. 3–7 is the useful range. Notes narrate the job. If two steps are not actually connected, add the missing edge.

Tour: 3–8 stops. Order: what the app is, the apps people use, the main server, outside services, one important screen file. Plain words.

## Checks before you return the JSON

- Every node has a one-sentence summary in everyday words.
- No framework names in labels or summaries (React, Flask, Prisma, Express) unless audience is developers. Stripe, Postgres, Shopify, SendGrid may stay.
- Tests and scripts are not buried inside the server chip.
- External nodes exist for each database and third-party service the code really talks to, with packages and hosts filled in.
- `ignore` is only for generated or vendored files.
- Read left to right, the top board tells the story: screens, server, data and outside services.
