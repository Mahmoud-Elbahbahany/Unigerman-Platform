# Prompt: Draw a blueprint of an app that is not built yet

There is no code for this system yet. Illustrate the plan at the level of files and requests, the same map Floorplan draws from a PRD.

- **Source:** `[PATH TO PRD, OR THE DESCRIPTION BELOW]`
- **Project folder:** `[PATH]`
- **Audience:** everyone

If something fundamental is missing, ask me at most three questions before you design: who uses it, website or phone app, does anyone sign in, does money change hands. Otherwise decide, and record the decision as an assumption.

Write two files.

## 1. `floorplan/plan.json`

Schema: `floorplan/plan@1`.

- **source** — the PRD path, or "a description in chat". If the PRD was only in chat, also save it as `docs/prd.md` and point `source` at that.
- **stack** — plain words. Prefer a common solo-builder stack unless the PRD names one: a Next.js or React website, a Node or Python server, Postgres, Stripe, a hosted email service. Real conventional paths.
- **assumptions** — choices you made where the source was silent.
- **questions** — decisions that would change what gets built and you cannot reasonably choose. `{ "question", "about": [node id, file path, or "METHOD /path"] }`. Carry open questions from the PRD unless another part of the PRD already settles them.
- **files** — every planned file. A small product is about 15–60 files. One file per page, per group of requests, per outside service, and per kind of saved data. Do not plan every helper. Where the stack uses one handler file per URL, plan it that way.
  - **path** — unique, relative, forward slashes
  - **name**, **description** — same standard as a description of real code
  - **screen** — URL if people open it (`/checkout`, `/orders/:id`)
  - **uses** — other planned files it is built from
  - **calls** — `"METHOD /path"` exactly as in `endpoints`
  - **services** — ids of external nodes it talks to
  - **data** — ids of data-store nodes, only on files that touch the database directly
- **endpoints** — about 10–40 for a small product.
  - **method** — `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, or `CALL` for a named callable
  - **path** — starts with `/`. Use `:name` for a changing part.
  - **file** — the planned file that handles it
  - **name**, **description**
  - **access** — `public`, `signed-in`, `team`, `webhook`, or `internal`
  - **who** — with `signed-in`, which people, if not every signed-in user
  - **publicBecause** — with `public`, why it must be open and what limits abuse. Sign-up, sign-in codes and guest checkout need this if they change data. If the source is silent and it matters, leave `access` off or add a question. Do not invent a policy.

Do not invent product requirements. A choice goes in `assumptions`. An open decision goes in `questions`.

## 2. `floorplan/architecture.json`

Same contract as a code map ([Floorplan__02-architecture.md](Floorplan__02-architecture.md)).

- Globs must cover every planned path. No unassigned files.
- External nodes for every service and data store named in `plan.json`.
- A worker node for scheduled mail, nightly jobs, or a waiting line of tasks.
- 1–3 flows for the main user stories in the source.
- A tour of 3–8 stops.

Language: everyday words. Dashed cards in the real Floorplan viewer mean "this is a plan"; say that in your report so nobody treats it as a picture of code.

## Report

- 3–5 lines on the shape
- the stack you chose
- the main assumptions
- the open questions, and any warning: a request that changes data and is open to anyone, a request with no decision on who may use it, a request nothing calls, a file connected to nothing
- that each part can be built on its own from its file list, the requests it owns, and what it relies on
- that `plan.json` and `architecture.json` are the source of truth; later edits redraw the picture
