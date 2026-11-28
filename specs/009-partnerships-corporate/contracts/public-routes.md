# Public routes

Language prefix is `en` or `ar`.

| Address | Behavior |
|---------|----------|
| `/{lang}/partnerships` | Universities content first. Schools is an in-page switch. |
| `/{lang}/services` | Corporate page. No fragment leaves the visitor at the top. |
| `/{lang}/services#cars` | Cars heading in view after layout settles. |
| `/{lang}/services#agriculture` | Agriculture heading in view after layout settles. |
| `/{lang}/services#events` | Events heading in view after layout settles. |
| `/{lang}/services#{other}` | Top of the services page. No error screen. |

In-page sector links update the fragment and move to the same heading. When reduced motion is requested, that move is instant. Arabic uses RTL mirroring on both pages. Primary navigation still leads with study-in-Germany and partnerships.
