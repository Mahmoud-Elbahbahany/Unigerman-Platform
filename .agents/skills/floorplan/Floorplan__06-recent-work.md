# Prompt: Mark what just changed on the floorplan

Write `floorplan/recent-work.json`. This replaces the previous highlights.

## What counts

Work done for the request in this conversation is the source of truth. If you changed nothing here, use uncommitted work and the latest commits that are clearly in flight. If there is nothing, write `{ "tasks": [] }` so old highlights clear.

## Shape

```json
{
  "updatedAt": "[ISO-8601 time]",
  "tasks": [
    {
      "title": "2 to 5 words",
      "request": "what I asked, shortened, in my words. Empty string if nobody asked in this chat.",
      "summary": "1–2 sentences: what was done and where it stands. Mention deletions here; deleted files cannot be highlighted.",
      "items": [
        {
          "ref": "a file path, a node id, or \"METHOD /path\" exactly as on the map",
          "change": "new or changed",
          "note": "1–2 plain sentences: what changed on this card, and why the request needed it."
        }
      ]
    }
  ]
}
```

One task per thing I asked for. Highlight the cards whose behaviour changed, usually 3–15. Skip tests and drive-by edits unless they are the point. A file and its new route may both be listed.

Every note answers "how does this relate to what they asked?"

- Good: "Now catches web requests whose address is built in a variable first, which is why the orders screen was showing no server calls."
- Weak: "Added flattenTemplates and variableUse helpers."

Audience is everyone unless the map says developers. No secrets. No invented example values. Say only what the code shows.

Then tell me which cards will light up and the one-line reason for each.
