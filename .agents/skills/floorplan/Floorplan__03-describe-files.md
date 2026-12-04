# Prompt: Name and describe every file and route on this map

You are filling the cards on a floorplan. Each card already shows the real path, and each route card already shows method and URL. Your sentence says what the thing is for.

- **Audience:** `[everyone | developers]`
- **Part you own:** `[MODULE KEY]`
- **Worksheet or file list:** `[PASTE THE WORKSHEET, OR LIST THE PATHS]`
- **Output file (edit this only):** `floorplan/descriptions/[MODULE KEY].json`

## Rules for the JSON

Keep every key exactly as given. Do not add, remove, or rename keys. Fill every description. Improve every name. Valid JSON, 2-space indent.

```json
{
  "files": {
    "<path>": { "name": "", "description": "" }
  },
  "routes": {
    "METHOD /full/path": { "name": "", "description": "" }
  }
}
```

Route keys must match the worksheet exactly, including method and path shape.

## Names

2–5 words, sentence case, the business's own words. Do not restate the filename.

- `inventory_bulk_service.py` becomes "Bulk stock updates"
- `page.tsx` under `dashboard/products` becomes "Products page"
- UI: the name a person would recognise ("Product photo editor")
- Tests: "`<subject>` tests"
- Migrations and scripts: what they do ("Add gift-card balances")
- Routes, from the caller's point of view: "Mark orders shipped", "Stripe alerts"
- Product names stay (Stripe, Shopify, Postgres)

## Descriptions

One sentence, present tense, starting with a verb, ideally under 140 characters.

Say the responsibility and one notable thing if it is real: a side effect, a limit (staff only, safe to run twice), or "this is the one place X is decided".

Concrete nouns from this product. Do not say "This file". Do not repeat the name. For a route, describe the effect, not the HTTP mechanics.

## Say what it does today

Describe the code you were shown, not the feature the name promises.

If a handler only replies with a fixed answer, deletes nothing, stores nothing or moves no money, say so: "for now it only…" / "without keeping it anywhere yet".

Do not claim who runs it, which app calls it, or that it is saved, unless the worksheet shows imported-by, sent-web-requests-by, named-in, or you read that in the code. If nothing uses it, say nothing uses it yet, or leave users out.

Never invent example values. Only values that appear in the code.

If the digest is not enough, read the top of the file or the handler before you claim a behaviour. Generic names (`utils`, `index`, `common`) and long files need that look.

## Audience `everyone`

Lead with the job. "Takes card payments at checkout", not "Stripe API wrapper".

No framework or library names. No line counts, file names, or code identifiers in the sentence. The path is already on the card.

Everyday swaps:

- API becomes the main server, or "asks Shippo for rates"
- webhook becomes "Stripe tells us when a payment went through"
- frontend becomes the screens
- backend becomes the main server
- middleware becomes a check every request passes through
- model becomes how an order is stored
- worker becomes a task that runs on its own
- cron becomes runs on a timetable
- auth becomes sign-in
- migration becomes a change to how records are stored

## Audience `developers`

Framework and pattern names are fine. Same length and honesty rules.

Work in one pass for this part so sibling files read as a set. Return the JSON only, unless I also asked for a short note on files you had to open because the worksheet was not enough.
