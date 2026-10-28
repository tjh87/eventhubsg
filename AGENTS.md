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

- Ingestion (Firecrawl scrape → AI classify → dedupe → upsert) lives in src/lib/ingest.server.ts, triggered only via the cron-authenticated route /api/public/hooks/ingest — keeps AI/scrape spend off public entry points.
- Calendar feed is /api/public/calendar/feed.ics, built by src/lib/ics.server.ts and always returns a valid calendar (falls back to last good/empty) — subscribed calendars must never break.
- MICE uses separate public event storage and private per-source import runs, with one authenticated scheduled callback per supplied URL staggered one minute apart from 07:00 SGT on Saturdays; this preserves the tech feed taxonomy, isolates failures and keeps Firecrawl under its per-minute rate limit. Date-only MICE entries never display invented clock times. Cross-source duplicates merge by detail URL or by same Singapore day and venue with equal or contained title keys (years stripped, shorter key needs 3+ tokens). Events starting within seven days get the shared miceWithinWeek green highlight. Each MICE event stores a keyword category (miceCategory; null = other industries); /mice opens filtered to AI/Tech/Finance with an All categories pill showing everything.
- Analytics panels each accept an optional Singapore-date range that filters only that panel's dataset; month and week buckets use Singapore calendar boundaries (weeks start Monday). The main feed defaults to the AI, Tech and Finance category filters, and the All pill clears them to show every category.
- Resizable panels keep their library-owned overflow hidden; scrollable content lives in a height-constrained inner region so detail panes scroll reliably.

- The interface uses separate mobile and desktop workspace compositions, with theme state applied via `data-theme`; this prevents resizable desktop panes from degrading the phone experience.
- Main and fresh feeds share chronological event ordering; all fresh-entry controls open the same unfiltered fresh workspace, with badges rather than separate category groups to preserve global chronology.
- Ingestion compares stored source fields before writing; unchanged scrapes retain timestamps and AI enrichment, and repeat merges are no-ops — freshness must describe real event or source-link changes.
- Analytics lives at /analytics with pure SVG charts, paginated archive reads and shared pure aggregation functions — avoids chart dependencies and keeps all historical records available without changing upcoming queries.
- Venue charts, filters and KPIs share pure canonical location, format and cluster helpers without changing raw records; specific address clues outrank brand defaults. Shares use announced physical locations; coverage excludes online-only events. Venue/cluster selections preserve panel category/source/date scope so all districts and unannounced events stay accessible.
- All analytics consumers share archive canonicalization, source-membership filters and reported-audience helpers; platform combinations are exclusive buckets and legacy zero RSVPs are unverified, preventing lost merged sources, double counting and fabricated averages.
- Apply the shared active-event predicate before all workspace consumers and when rendering standalone event details; analytics reads the unmodified archive so expiry hides events without deleting history.
- Paper is the default theme for first-time visitors; preserve any explicit theme saved on their device.
- Shared Button renders delayed Radix tooltips from explicit hints, existing titles or icon labels; HelpHint provides tappable metric explanations under the root provider — keeps hints consistent without extra layout wrappers or duplicate native tips.
- Event cards use a live Singapore-day predicate for today's highlight; shared EventImage resets per URL, retries once and tries source-CDN variants before a stable placeholder — daily rollover and transient image failures must not require reloads.

- Ingestion via pg_cron: Luma every 5h, Eventbrite+Meetup every 12h (01:30/13:30 UTC, offset from Luma) → /api/public/hooks/ingest, authenticated by a private scheduler_config token (or LOVABLE_CRON_SECRET); scrapes as SG — keeps listings fresh without exposing spend.
- ingestion_runs is service-role only; the UI reads sanitized status via getScrapeStatus — raw error text stays private.
- App is Singapore-only: queries, feed and ingestion are pinned to city = Singapore.
- Attendance is private user data behind Google sign-in; confirmations use RLS and personal calendar feeds use unguessable per-user tokens — keeps saved plans synced without exposing them publicly.
- Ticket inventory is accepted only when a source explicitly publishes sold, remaining, or capacity figures; never infer sales from generic RSVP counts — keeps availability truthful.
- The owner's Luma registrations sync from the private LUMA_ICS_URL into service-role-only luma_registrations and are shown only to signed-in users via getMyLumaRegistrations — Luma's calendar link marks every event TENTATIVE, so the only status we can show is "Registered".
