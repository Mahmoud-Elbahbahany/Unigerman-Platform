# Public routes

Language prefix is `en` or `ar`.

| Route | Behavior |
|---|---|
| `/:lang/contact` | Both branch profiles and the inquiry form |
| `/:lang/refund-policy` | Law 181/2018 refund text |
| `/:lang/privacy-policy` | Processing and cross-border sharing text |
| `/:lang/terms` | Egyptian law, Cairo courts, no promised visa date |

`GET /robots.txt` on the public site origin returns 200 text. It allows public pages and disallows `/api/` and both language profile/account routes. It explicitly omits the non-default staff administration prefix to avoid reconnaissance leakage; the staff portal is protected by edge Nginx IP allowlisting, exclusion from `sitemap.xml`, and `X-Robots-Tag: noindex, nofollow` response headers.

`GET /sitemap.xml` on the public site origin is proxied by edge Nginx to the backend, returning 200 XML cached in Redis via `CatalogCacheService`. It includes bilingual public static pages, partnerships, and published catalog products, but excludes `/categories/<slug>` (as category filtering is handled via client-side state).
