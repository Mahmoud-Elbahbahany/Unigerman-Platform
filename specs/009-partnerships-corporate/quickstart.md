# Quickstart: Institutional Partnerships and Corporate Sectors

## Prerequisites

- Frontend app from `specs/003-spa-foundation-i18n` running locally.
- This feature's pages registered on `/{lang}/partnerships` and `/{lang}/services`.

## Automated checks

From `frontend/`:

```bash
npm test -- partnerships-audience partnerships-blueprint services-fragments
```

Expected:

- Opening partnerships selects Universities and a Schools switch does not change the path.
- Eight blueprint steps exist in order, each with English and Arabic summary, milestone, deliverables, and a planning window.
- Fragment helpers resolve `cars`, `agriculture`, and `events`, and treat any other fragment as the top of the page.

## Browser pass

1. Open `/en/partnerships` and `/ar/partnerships`. Universities is showing. Arabic reads right to left with no clipped labels.
2. Switch to Schools and back. The page does not reload. School copy covers language integration, teacher training, and a university pipeline.
3. Expand and collapse a blueprint step with the keyboard. Focus stays visible.
4. Submit an inquiry with institution, role, and intent. If the lead path is absent, the form shows retry and keeps the values. If it accepts the payload in `contracts/partnership-inquiry.json`, the page says the inquiry was received.
5. Open `/en/services#agriculture` and `/ar/services#cars` in a fresh load. The matching heading is in view after images settle. Repeat for `#events`.
6. Open `/en/services#missing`. The services page stays at the top with no error screen.
7. With reduced motion enabled, a sector link jumps instead of animating.
8. At 375px width, neither page scrolls sideways, and tab and inquiry controls are at least 44px.
