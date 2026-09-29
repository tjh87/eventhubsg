<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Ingestion (Firecrawl scrape → AI classify → dedupe → upsert) lives in src/lib/ingest.server.ts, triggered only via the cron-authenticated route /api/public/hooks/ingest — keeps AI/scrape spend off public entry points while TinyFish is unavailable.
- Calendar feed is /api/public/calendar/feed.ics, built by src/lib/ics.server.ts and always returns a valid calendar (falls back to last good/empty) — subscribed calendars must never break.

- The interface uses separate mobile and desktop workspace compositions, with theme state applied via `data-theme`; this prevents resizable desktop panes from degrading the phone experience.
