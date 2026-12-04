# Floorplan prompt manuals

These prompts recreate what the Floorplan skill asks an agent to write, so you can illustrate any project: a map of code that already exists, or a blueprint of an app that does not exist yet.

[Floorplan](https://github.com/haydenschmitty/floorplan) draws a zoomable map of an app. Scripts find files, imports, screens and web requests. An agent decides what the parts are and names them in plain language. The result is `floorplan/index.html` at the project root: subsystems, files and HTTP routes, each with a human name and one sentence, connected by imports and matched web calls.

## What you paste into another project

Copy the prompt that matches the job. Fill the bracketed slots. Attach or point the agent at the project root (one repo, a monorepo, or a folder that holds frontend and backend side by side).

| Prompt | Use it when you want to |
|---|---|
| [Floorplan__01-first-map.md](Floorplan__01-first-map.md) | Illustrate a codebase that already exists |
| [Floorplan__02-architecture.md](Floorplan__02-architecture.md) | Write only the structure file |
| [Floorplan__03-describe-files.md](Floorplan__03-describe-files.md) | Name every file and route on one part |
| [Floorplan__04-blueprint-from-prd.md](Floorplan__04-blueprint-from-prd.md) | Illustrate an app that is not built yet |
| [Floorplan__05-refresh-map.md](Floorplan__05-refresh-map.md) | Update a map after more work |
| [Floorplan__06-recent-work.md](Floorplan__06-recent-work.md) | Highlight what just changed and why |
| [Floorplan__07-ask-the-map.md](Floorplan__07-ask-the-map.md) | Answer a question as cards plus a walkthrough |
| [Floorplan__08-request-a-flow.md](Floorplan__08-request-a-flow.md) | Trace one job from trigger to effect |
| [Floorplan__09-plain-language-rules.md](Floorplan__09-plain-language-rules.md) | Keep every sentence readable by the app owner |

## What the agent must produce

| File | Contents |
|---|---|
| `floorplan/architecture.json` | Parts, outside services, extra edges, flows, tour |
| `floorplan/descriptions/*.json` | Name and description for every file and route |
| `floorplan/recent-work.json` | Optional highlights of the latest change |
| `floorplan/plan.json` | Only for a blueprint (no code yet) |

Do not hand-edit `floorplan/graph.json` or `floorplan/index.html`. Those are generated.

If the Floorplan skill is installed (Claude Code `/floorplan` or Codex `$floorplan`), prefer that: the scripts scan, match requests to endpoints, lay out the map and open it. Use these manuals when you want the same writing standard in Cursor or any other agent, or when you are illustrating the system in prose and diagrams without the scripts.

## Audience

Default reader: the person who owns the app, often a non-engineer who built it with AI. Everyday words. Product names they already know (Stripe, Postgres, Shopify) stay. Framework names stay off the cards.

Set audience to `developers` only when they ask, or the project is a library, SDK or infrastructure meant for engineers.
