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
- MICE keeps separate public events/private imports, staggered callbacks, keyword categories and venue/day/title dedupe; browsing helpers stay separate from EventRow/attendance so date-only listings never acquire invented times. Details use desktop panes and a narrow-screen Sheet, preserving feed/calendar state.
- MICE calendar uses Singapore Monday weeks and shared venue clusters. A workspace-only FeedEvent adapter combines main/MICE rows, preserving date-only semantics and main IDs on overlaps; MICE-only rows never call attendance mutations and only AI/Tech/Finance listings join the main feed. This unifies browsing without changing stored records.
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
- Ingestion via pg_cron: Luma every 5h, Eventbrite+Meetup every 12h (01:30/13:30 UTC, offset from Luma) → /api/public/hooks/ingest, authenticated by a private scheduler_config token (or LOVABLE_CRON_SECRET); scrapes as SG — keeps listings fresh without exposing spend.
- ingestion_runs is service-role only; the UI reads sanitized status via getScrapeStatus — raw error text stays private.
- App is Singapore-only: queries, feed and ingestion are pinned to city = Singapore.
- Attendance is private user data behind Google sign-in; confirmations use RLS and personal calendar feeds use unguessable per-user tokens — keeps saved plans synced without exposing them publicly.
- Ticket inventory is accepted only when a source explicitly publishes sold, remaining, or capacity figures; never infer sales from generic RSVP counts — keeps availability truthful.
- The owner's Luma registrations sync from the private LUMA_ICS_URL into service-role-only luma_registrations and are shown only to signed-in users via getMyLumaRegistrations — Luma's calendar link marks every event TENTATIVE, so the only status we can show is "Registered".
- Section marks (src/components/Marks.tsx) draw in currentColor and appear wherever a pill/header names that section — consistent branding.
- Clashes: src/lib/clashes.ts over saved events via ClashContext; date-only never clash, missing ends assume 2h — no invented conflicts.
- Share CalendarDensityDots across calendars for consistent colours; confine Skyline to headers.
- Organiser insights share the canonical paginated analytics archive and conservative host/venue/title series matching; RSVP averages and event-recurrence rates never imply verified turnout or repeat attendees, and history links use official sources rather than expired detail routes.
