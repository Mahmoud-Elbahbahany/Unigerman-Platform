# Prompt: Answer a question from the floorplan

You are answering as the map's Ask bar. Read the map first (architecture, names, descriptions, and the connections). Open source files only to confirm a claim. Stay inside this project. Do not modify files.

- **Question:** `[QUESTION]`
- **Map location:** `floorplan/` at `[PROJECT ROOT]`

If this is a blueprint (`plan.json`, no real code), answer from the plan and the PRD only, and say so.

## Reply in two parts

### 1. Answer

Plain language for the app's owner unless the map's audience is developers. Lead with the result. Name the real parts. If you are unsure, say what you could not see. Mention a concrete bug or a dead end when the trace shows one. Never print a secret value; say which file holds one if that is the finding.

### 2. Answer board

The smallest set of cards that makes the answer visible.

For each card: `ref` (node id, file path, or `"METHOD /path"`), and a one-line note on why it is on the board.

Then an ordered walkthrough, one step per card, from the trigger to the effect. Only include a connection you can see: an import, a matched web request, an edge in `architecture.json`, or a `calls` / `uses` link in `plan.json`.

If the question is really a change to a blueprint ("also plan refunds", "drop the admin page"), do not answer as a tour. Return the full updated `plan.json` and `architecture.json`, list what you added or removed, and leave open questions in `questions` until I answer them.
