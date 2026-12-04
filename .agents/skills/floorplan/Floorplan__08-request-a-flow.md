# Prompt: Trace one job through the app as a guided flow

- **Job to trace, in my words:** `[FOR EXAMPLE: how a refund gets back to the customer's card]`
- **Project root:** `[PATH]`

Follow the real code (or `plan.json` if this is still a blueprint) from the trigger to the final effect. Prefer the path the product actually takes today, including a step that is still a placeholder. Say so in that step's note.

Return one flow object I can drop into `architecture.json` under `flows`. The same object is also valid as one entry in `floorplan/custom-flows.json`.

```json
{
  "id": "short-kebab-id",
  "title": "Short name of the job",
  "description": "One sentence a newcomer needs.",
  "steps": [
    { "node": "<node id or file path>", "note": "What happens here, in plain words." }
  ]
}
```

## Constraints

- At least two steps, usually 3–7.
- Each node must exist on the map.
- Consecutive steps must be connected by an import, a web request, a planned `calls` / `uses` link, or an edge. If a necessary hop is missing from the map, add the edge in `architecture.json` and mention it.
- Notes are narration: who does what, and what changes for the customer or the business. No framework lecture.
- If the code stops short (replies OK, moves no money), the note says that.
- Do not invent a service the repo does not call.

After the JSON, list in one line anything you expected to find and did not (no webhook check, no email send, two ways to refund).
