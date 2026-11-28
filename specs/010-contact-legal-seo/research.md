# Research: Contact, Legal Compliance, and Search Discovery

## 1. Where the site map and crawl rules are served

- **Decision**: `robots.txt` is a static file on the frontend server. `sitemap.xml` is built on the backend from the catalog’s public application interface, stored in Redis as a prepared document, and the frontend web server proxies only `/sitemap.xml` to that backend route.
- **Rationale**: Crawlers request the public site origin. The frontend server must not open PostgreSQL. A prepared Redis copy keeps crawler traffic off the catalog tables. The catalog module remains the only reader of product and category rows.
- **Alternatives considered**: Generating the site map inside the frontend build (stale until the next build). Serving the site map only on the API host (crawlers would index the wrong origin). Querying the database on every crawler hit (rejected by the spec).

## 2. Last-modified dates

- **Decision**: Each product URL uses that record’s `created_at` as `lastmod`. The catalog index (`/en`, `/ar`) and other static pages (contact, legal, partnerships) use the frontend release date supplied when the prepared copy is built. There is no per-category public page to list.
- **Rationale**: The catalog model already has `created_at`. Adding an update timestamp is a catalog change this feature does not require.
- **Alternatives considered**: Omitting `lastmod` (the spec requires it). Inventing `updated_at` in the inquiry module (crosses the catalog boundary).

## 3. Service interest values

- **Decision**: The dropdown lists the catalog’s published category slugs (the public advisory groupings). The stored value is that slug. The backend checks the slug through the catalog application interface before saving.
- **Rationale**: One hundred products do not fit a usable dropdown. Categories are the published advisory services and stay in one language-neutral set, with labels translated in the client.
- **Alternatives considered**: Free text (not testable against the catalog). One option per product (unusable on a phone).

## 4. Silent spam discard and rate limit

- **Decision**: A non-empty honeypot field returns the same success response as a real inquiry and writes nothing. Every `POST` from a network address counts toward three requests in ten minutes, including invalid and honeypot requests. The fourth returns “too many requests” with a wait hint. The counter lives in Redis.
- **Rationale**: A different error for bots teaches them which field to leave empty. Counting every request stops probing. Redis already exists for cache and workers; the counter is not a new data store.
- **Alternatives considered**: HTTP 400 on honeypot (reveals the trap). Counting only saved inquiries (lets invalid traffic through). A database counter (extra writes on abuse).

## 5. Phone storage and mail failure

- **Decision**: Phones are stored as 11 digits beginning with `01`. A `+20` prefix is accepted and normalized before save. After the inquiry row commits, a Celery task sends one message to the branch mailbox from environment settings. The task retries up to three times. Failure leaves status `new`. The visitor’s success response does not wait for mail.
- **Rationale**: Matches the clarified phone rule and the existing payment-mail pattern (commit, then background mail, free-tier SMTP, three retries).
- **Alternatives considered**: Sending mail inside the request (visitor waits; mail outage fails a saved lead). Storing `+20` and `01` as different strings (duplicate matching later).

## 6. Legal pages and maps

- **Decision**: Refund, privacy, and terms copy ships in the English and Arabic dictionaries and renders on the language-prefixed routes. Each branch has an `https` map link opened by the visitor. No map iframe or third-party script is added, so the content-security policy stays unchanged.
- **Rationale**: The clarification forbids an embedded map. Legal text changes rarely and must not depend on staff screens in the public site.
- **Alternatives considered**: Google Maps embed (rejected by the spec and by the locked content-security policy). Legal HTML stored in PostgreSQL (staff editing path this version does not include).

## 7. Search titles without a second rendering stack

- **Decision**: The existing single-page app sets the document title and description from the product’s active-language fields after the page is ready. This feature does not add server-rendered HTML.
- **Rationale**: The constitution fixes the React client and the Django API. A browser check after load can prove the title and description. A second renderer would be a new architecture.
- **Alternatives considered**: Prerendering or a separate HTML service (rejected by Principles II and VII).
