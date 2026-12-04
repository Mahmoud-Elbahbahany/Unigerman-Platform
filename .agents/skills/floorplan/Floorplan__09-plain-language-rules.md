# Prompt fragment: Plain language for every floorplan sentence

Paste this under any other Floorplan prompt when the reader is the app's owner.

Write as if explaining the app over coffee. They know the business. They do not know the code. The file path and the method URL are already printed on the card, so the sentence is free to say only what the thing is for.

## Rules

1. Lead with the job, not the mechanism.
2. Everyday words. A technical word is fine when it is the clearest ("database", "login"). Product names they know stay: Stripe, Shopify, Postgres, SendGrid.
3. Specific. "Handles orders" is useless. "Holds an online order's stock while payment is checked, then releases or ships it" is the bar.
4. Name the outside services. "Sends new prices to Shopify and Amazon."
5. No framework or library names in descriptions or in part summaries (Flask, SQLAlchemy, React, Prisma, Express, Radix, Pydantic) unless the thing exists because of that tool.
6. No line counts, file names, or code identifiers in summaries.
7. Warnings in plain terms. "Run by hand against live data; double-check before using."
8. One sentence, present tense, verb first, ideally under 140 characters.
9. True today. Placeholders are news. Do not claim a caller, a schedule, or an example value you did not see.

## Swap these when they are not the business's own words

| Instead of | Say |
|---|---|
| API, endpoint, route | the main server; a request the app can receive |
| page or frontend route | a screen |
| webhook | a message another service sends when something happens |
| REST, HTTP, GET, POST | leave out; the card already shows them |
| frontend, client | the app people use; the screens |
| backend, server, service | the main server; the part behind the screens |
| monolith | one main server that does everything |
| blueprint, router, controller | a group of related requests |
| middleware | a check every request passes through |
| ORM, schema, entity | how a kind of record is stored |
| table, row | a list of records; a record |
| query | a lookup |
| database product names | the database, where the records are kept |
| migration | a change to how records are stored |
| seed, fixture | sample data for testing |
| worker, background job | a task that runs on its own |
| queue, outbox, Pub/Sub | a waiting line of tasks |
| cron, scheduler | runs on a timetable |
| cache | a saved copy so things load faster |
| SDK, API client | ready-made code for talking to a service |
| integration, sync | keeps X and Y in step |
| env var, config | settings |
| secret, API key, token | a password for a service |
| auth | sign-in |
| authorization, RBAC | who is allowed to do what |
| session | staying signed in |
| hook, context, provider | shared screen logic |
| component, UI kit | a building block of the screens |
| shell | the frame around the screens |
| toast, modal | a pop-up message; a pop-up window |
| state | what the screen currently remembers |
| deploy, CI | putting a new version live |
| Docker, serverless | where the server runs; how it is started |
| S3, bucket, blob | file storage for images and uploads |
| CDN | a fast delivery network for images and files |
| idempotent | safe to run twice |
| rate limit | a cap on how often something can be asked |
| reconcile | compares two records of the same thing and fixes differences |
| refactor, tech debt | leave out |
| unit tests | automatic checks that the code still works |

Labels stay short, like "Main server", "Staff app", "Gift cards". Not "Shop API (Flask)" and not "API client".

When I explicitly ask for a developer map, you may use the technical terms. Honesty rules still apply.
