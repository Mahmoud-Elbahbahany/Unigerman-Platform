---
name: floorplan
description: >-
  Draw or update a Floorplan of this codebase: architecture.json, file and
  route descriptions, a PRD blueprint, a refresh, recent-work highlights, an
  answer from the map, or one traced flow. Use when the user asks to map,
  illustrate, diagram, document, blueprint, or refresh how this app fits
  together, even if they do not say "floorplan".
---

# Floorplan manuals

All prompts live in this folder. Read the one file the request needs, then follow it. Also read `Floorplan__09-plain-language-rules.md` for any writing the app owner will read.

Project root is this repository. Write the map under `floorplan/` at that root. Leave `[PATH]` as this repo. Do not write the map into any other project.

| Request | Read |
|---|---|
| First picture of existing code, and `floorplan/architecture.json` is absent | `Floorplan__01-first-map.md` |
| Structure file only | `Floorplan__02-architecture.md` |
| Names and one-line descriptions for one part | `Floorplan__03-describe-files.md` |
| No code yet; plan from a PRD or a description | `Floorplan__04-blueprint-from-prd.md` |
| A map already exists and the code changed | `Floorplan__05-refresh-map.md` |
| Highlights of what just changed | `Floorplan__06-recent-work.md` |
| A question about how the app works | `Floorplan__07-ask-the-map.md` |
| One job traced from trigger to effect | `Floorplan__08-request-a-flow.md` |
| Which prompt to use | `Floorplan__00-how-to-use.md` |

Do not run the first-map prompt and the blueprint prompt in the same turn. Do not hand-edit `floorplan/graph.json` or `floorplan/index.html`.
