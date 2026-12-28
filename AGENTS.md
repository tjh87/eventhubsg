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
- MICE keeps separate public events/private imports, staggered callbacks, keyword categories and venue/day/title dedupe; browsing helpers stay separate from EventRow so date-only listings never acquire invented times. Details use desktop panes and a narrow-screen Sheet, preserving feed/calendar state.
- MICE calendar uses Singapore Monday weeks and shared venue clusters. A workspace-only FeedEvent adapter combines main/MICE rows, preserving date-only semantics and main IDs on overlaps; only AI/Tech/Finance listings join the main feed. This unifies browsing without changing stored records.
- Analytics panels take optional per-panel Singapore-date ranges; month/week buckets use Singapore boundaries (Monday weeks). Main feed defaults to AI/Tech/Finance; All clears it.
- Resizable panels keep their library-owned overflow hidden; scrollable content lives in a height-constrained inner region so detail panes scroll reliably.
- The interface uses separate mobile and desktop workspace compositions, with theme state applied via `data-theme`; this prevents resizable desktop panes from degrading the phone experience.
- Main and fresh feeds share chronological event ordering; all fresh-entry controls open the same unfiltered fresh workspace, with badges rather than separate category groups to preserve global chronology.
- Ingestion compares stored source fields before writing; unchanged scrapes retain timestamps and AI enrichment, and repeat merges are no-ops — freshness must describe real event or source-link changes.
- Analytics uses SVG charts and paginated main/MICE archives through analytics-archive, not the active workspace adapter; preserve date-only semantics, main overlap IDs and source links — keeps history complete and counts truthful.
- Venue charts, filters and KPIs share pure canonical location, format and cluster helpers without changing raw records; address clues outrank brand defaults, shares use announced physical locations, coverage excludes online-only events, and selections keep panel scope.
- All analytics consumers share archive canonicalization, source-membership filters and reported-audience helpers; platform combinations are exclusive buckets and legacy zero RSVPs are unverified — no double counting or fabricated averages.
- Apply the shared active-event predicate before all workspace consumers and when rendering standalone event details; analytics reads the unmodified archive so expiry hides events without deleting history.
- Paper is the default theme for first-time visitors; preserve any explicit theme saved on their device.
- Shared Button renders delayed Radix tooltips from explicit hints, existing titles or icon labels; HelpHint provides tappable metric explanations under the root provider — keeps hints consistent without extra layout wrappers or duplicate native tips.
- Event cards use a live Singapore-day predicate for today's highlight; shared EventImage resets per URL, retries once and tries source-CDN variants before a stable placeholder — daily rollover and transient image failures must not require reloads.
- Ingestion via pg_cron: main sources daily 23:00 UTC, MICE Fridays 23:00–23:15 UTC (Saturday SGT); preserve scheduler authentication — verified active timings keep countdowns truthful.
- Import run tables are service-role only; public status functions classify failures through import-failure.ts into fixed explanations — raw error text stays private.
- Import API calls use fetchImport with manual redirect rejection, not redirect:error — supports Workers without forwarding service credentials.
- Firecrawl monitor notifications queue private jobs. Keep cron-only extraction, duplicate protection, bounded Map/Interact/Batch requests and the four-minute stale lease. Keep schedule documentation synchronized with both Firecrawl and pg_cron.
- App is Singapore-only: queries, feed and ingestion are pinned to city = Singapore.
- RSVP ingestion uses exact public Luma guest counts and requested-event Meetup going counts, never AI estimates, capacity, followers or ticket sales; unknown legacy zeros are not displayed as attendance.
- Ticket inventory is accepted only when a source explicitly publishes sold, remaining, or capacity figures; never infer sales from generic RSVP counts — keeps availability truthful.
- Section marks (src/components/Marks.tsx) draw in currentColor and appear wherever a pill/header names that section — consistent branding.
- Share CalendarDensityDots across calendars for consistent colours; confine Skyline to headers.
- MICE end-date displays use miceEndDay to translate exclusive date-only ends into inclusive Singapore dates; never invent missing ends.
- Organiser insights share the canonical paginated analytics archive and conservative host/venue/title series matching; RSVP averages and event-recurrence rates never imply verified turnout or repeat attendees, and history links use official sources rather than expired detail routes.

- Retired personal ICS URLs return an empty, non-cached calendar without reading user records. Luma discovery stays public; only the verified site administrator can connect the private ICS after a successful first sync. Require matching administrator and owner for reads and scheduled sync, preserve owner-scoped RLS, clear private data on account changes and require explicit approval evidence for green.

- Before every push, review README.md against the changes and update it whenever needed to keep features, setup and operational behavior accurate. Include the README update in the same push when applicable.
- Unless the user says otherwise, finish each EventHubSG change by testing it, committing the intended files with the README update, and pushing to GitHub main. Confirm Lovable has synced that commit before publishing to production. Check the live deployment and report any unverified steps.
