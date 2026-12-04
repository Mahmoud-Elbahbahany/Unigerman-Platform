# Prompt: Draw a floorplan of this codebase

You are illustrating how this app actually fits together, the way Floorplan does. Someone new should be able to read your result like a system diagram.

- **Project root:** `[PATH]`
- **Audience:** everyone (switch to `developers` only if I say this map is for engineers)

## Goal

Produce `floorplan/architecture.json` and, if you can see the files, a name and a one-sentence description for every important file and HTTP route. Then describe the shape of the system in 3–5 lines, including anything surprising (cycles, one file everything depends on, dead areas, frontend importing backend, tests imported by production code).

If a `floorplan/` folder with `architecture.json` already exists, do not start over. Follow [Floorplan__05-refresh-map.md](Floorplan__05-refresh-map.md) instead.

## How to look

1. Read the README, manifests (`package.json`, `pyproject.toml`, `go.mod`, `Cargo.toml`, `composer.json`, `*.csproj`, docker-compose, `serverless.yml`, firebase config) and the real entrypoints.
2. Skim one or two files per candidate part until you can say, in one sentence, what that part is responsible for. You want the shape, not a code review.
3. If this folder holds several git repos, treat them as one system. Paths start with the repo folder (`shop-web/src/**`, `shop-api/app/**`).

## What to write: `floorplan/architecture.json`

Schema marker: `floorplan/architecture@1`.

### `project`

- **name** — short product name
- **summary** — 1–3 sentences: what the app does today, who uses it, what it talks to
- **entrypoints** — real file paths that start the apps

### `nodes`

3–9 chips on the top board. 3–12 children under any big one. No deeper than three levels. Each node:

- **id** — unique, dotted by parent (`api.orders`). Letters, digits, `_` `-` `.`
- **label** — 2–5 words a person would say on a whiteboard
- **kind** — one of: `ui`, `service`, `worker`, `library`, `feature`, `data`, `config`, `test`, `script`, `infra`, `external`
- **parent** — id of the enclosing node, omitted on top-level chips
- **summary** — one sentence of responsibility. Required on every node.
- **paths** — globs that claim this node's files. Broad on the parent, narrow on the child. Deepest match wins. Cover more than 90% of code files.
- **exclude** — optional globs carved back out (inherited by descendants). Use this so tests can live on their own chip: `**/*.test.tsx` on the UI parent.
- **packages** and **hosts** — only on kind `external`. Package names and hostnames the code really calls (`stripe`, `api.stripe.com`, `pypi:sqlalchemy`). Skip utility libraries (`react`, `lodash`, `pytest`).

Carve by responsibility, not by mirroring every folder.

- **Several repos:** one chip per deployable (website, main server, worker, admin, mobile), plus shared libraries, plus outside services. A backend repo that also holds a worker gets two chips.
- **Monorepo:** apps and services are top-level. Group small packages as one "Shared code" chip unless one package is central.
- **One server:** either the layers the code actually uses, or the 4–8 biggest product areas. Do not invent a domain split the folders do not follow.
- **Tests, one-off scripts and database-change files** get their own top-level chips (`test`, `script`, `data`). Mixing them into the server hides the real links.
- A child is worth making when it has a clear job and roughly 3+ files, or it is small but central (the one module every screen uses to talk to the server).
- Do not make one bucket of 30 screen parts. Split by feature folder. Keep one chip for the shared buttons, tables and dialogs.
- A part with no children and more than about 24 files of its own is too coarse. Split along the folders that hold 3 or more files.

### `edges`

Only links a file scan cannot see:

- service to database (`data`)
- publisher to a waiting line of tasks to a worker (`queue` or `event`)
- a message another company sends in, such as Stripe telling us a payment landed (`http`, from the external node to the handler)
- a timetable that starts a job (`call`)
- calls whose base address lives only in settings

Each edge: `from`, `to` (node id or file path), `kind` (`import`, `call`, `http`, `rpc`, `event`, `queue`, `data`, `config`), `label`, optional `description`.

Do not redraw ordinary imports or web requests the code already shows.

### `flows`

1–3 jobs the system exists to do. 3–7 steps each, from the person or the trigger to the final effect. Consecutive steps must actually connect.

```json
{ "id": "", "title": "", "description": "", "steps": [ { "node": "<id or file>", "note": "" } ] }
```

Notes are narration, not code commentary.

### `tour`

3–8 stops, in the order a newcomer should see them: what the app is, the apps people use, the main server, outside services, then one important screen's file.

```json
{ "node": "<id or file path>", "title": "", "note": "" }
```

Titles and notes in plain words.

### `annotations`

Sparingly. `{ "path", "note", "tags": ["hotspot"] }` for a file that everything goes through, a tricky rule, or old code still in use.

### `ignore`

Globs for generated clients, vendored copies, snapshot fixtures. Not for tests or scripts.

### `audience`

`"everyone"` unless I asked for developers.

## Language

Follow [Floorplan__09-plain-language-rules.md](Floorplan__09-plain-language-rules.md) for every `project.summary`, label, summary, flow note and tour note.

Say what the code does today. If a part is mostly placeholders, the summary says so ("for now it only replies OK and keeps nothing").

## Then name the pieces

For each code file that matters and each HTTP route, write:

- **name** — 2–5 words, sentence case, not a restatement of the filename
- **description** — one sentence, present tense, verb first, ideally under 140 characters. Effect for a person, not "POST endpoint for…".

Group them as `floorplan/descriptions/<part>.json`:

```json
{
  "files": {
    "api/app/orders.py": {
      "name": "Order records",
      "description": "Creates an order and keeps its status while payment is checked."
    }
  },
  "routes": {
    "POST /api/orders": {
      "name": "Place an order",
      "description": "Saves a new order from the checkout page and asks Stripe to take the card payment."
    }
  }
}
```

Do not invent callers, schedules, or example status values the code does not show. If nothing uses a file, say that, or leave the users out.

## Report

Give me:

- the 3–5 line picture of the system
- the top-level parts and what each is for
- the 1–3 flows
- anything surprising
- high-severity risks you actually saw: passwords or keys written into code or a committed `.env`, secret values shipped to the browser (`NEXT_PUBLIC_`, `VITE_`), database rules that let anyone read or change records, webhooks that act without checking the sender, endpoints that change data with no sign-in. Name the file. Never repeat a secret's value.
- which files you left off the map (docs, config) if the picture would otherwise look smaller than the repo
