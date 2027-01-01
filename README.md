# 🚀 EventHubSG

<p align="center">
  <a href="https://eventhubsg.lovable.app" target="_blank" rel="noreferrer">
    <img src="https://img.shields.io/badge/Live-App-3B82F6?style=for-the-badge&logo=vercel&logoColor=white" alt="Live app" />
  </a>
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React" />
  <img src="https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/Tailwind-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white" alt="Supabase" />
  <img src="https://img.shields.io/badge/TanStack-FF4D4D?style=for-the-badge&logo=tanstack&logoColor=white" alt="TanStack" />
  <img src="https://img.shields.io/badge/AI-Enabled-8B5CF6?style=for-the-badge&logo=openai&logoColor=white" alt="AI enabled" />
</p>

EventHubSG is a Singapore-focused event discovery and planning platform for curated tech, finance, AI, and startup events. It aggregates listings from multiple sources, normalizes them into a single quality-controlled event model, filters noise, and presents them in a polished experience built for browsing, saving, and planning attendance.

Visitors can browse without an account and subscribe to the public calendar. Authenticated jobs handle scraping and AI processing. EventHubSG does not sync personal calendars or track individual registrations.

## 🌐 Live app

- App: https://eventhubsg.lovable.app
- Lovable project: https://lovable.dev/projects/f681451a-7726-42c1-bc41-2ec805040190

## ✨ Why EventHubSG

Singapore’s event scene is fragmented across multiple platforms and formats. EventHubSG unifies listings from sources such as Luma, Eventbrite, and Meetup into one view, while enforcing product rules that keep the catalog relevant:

- 🇸🇬 Singapore-focused discovery and filtering
- 🧠 AI-powered classification for Tech, Finance, and AI events
- 🧹 Noise filtering to remove unrelated or low-signal listings
- 🏷️ Deduplication and normalization into a common event schema
- 🔒 Anonymous discovery and administrator-only settings
- 📅 Reliable ICS / Webcal feed generation for subscriptions

## 📸 Interface preview

<p align="center">
  <img src="https://via.placeholder.com/1400x800.png?text=EventHubSG+Dashboard+Preview" alt="EventHubSG dashboard preview" width="1200" />
</p>

> The repository does not currently include checked-in app screenshots, so this section uses a branded preview placeholder. Replace it with a real captured interface image when available.

## 🧩 Core features

- Multi-source event ingestion from Luma, Eventbrite, Meetup, and Singapore MICE venues
- Read-only host profiles and developer resources on event pages and in the workspace
- Firecrawl-assisted retrieval of Meetup and Eventbrite listings, with animated Firecrawl marks in import status and a reduced-motion alternative
- AI-assisted categorization and relevance filtering
- Cross-platform deduplication and normalization
- Singapore-only discovery logic with access/cost & MRT hub filters, nearest MRT badges on cards, typographic poster fallbacks for missing covers, and same-day / same-venue related event strips
- Public calendar feed generation in ICS format
- Event detail enrichment with host metrics, venue details, and direct RSVP links
- Resilient, production-minded feed and ingestion flows

## 🏗️ Platform approach

The project is built with a modern TypeScript stack and a resilient app architecture:

- Frontend: React + Vite + TanStack Start
- Styling: Tailwind CSS
- Data and auth: Supabase / PostgreSQL, with Drizzle schema and migrations
- AI integration: OpenAI and the Lovable AI gateway via the AI SDK
- UI primitives: Radix UI + Lucide icons + Motion

Key operational principles in the implementation:

- scraping and ingestion are triggered via authenticated or service-role-only routes
- public feed endpoints remain stable and fail safely
- the public catalog includes aggregate counts when a source reports them
- internal operational status stays separate from frontend user-facing UI

## 🛠️ Tech stack

- TypeScript
- React
- Vite
- TanStack Router / TanStack Start
- Tailwind CSS
- Supabase
- OpenAI / AI SDK
- Radix UI
- Lucide
- Motion

## 📁 Project structure

A few important areas in the repository:

- `src/lib/ingest.server.ts` — core event ingestion pipeline
- `src/lib/ics.server.ts` — calendar feed generation
- `src/routes` — file-based routes and app shell
- `src/components` — reusable UI building blocks
- `src/integrations` — external service integrations
- `src/lib` — shared utilities and server logic

## 🚀 Local development

Requirements:

- Bun (matching `bun.lock`) and Node.js compatible with Vite and TanStack dependencies

Install and run:

```bash
git clone https://github.com/tjh87/eventhubsg.git
cd eventhubsg
bun install --frozen-lockfile
bun run dev --host 127.0.0.1
```

Then open the local application in your browser:

```text
http://localhost:5173
```

## Event data and calendar

The ingestion pipeline classifies, deduplicates and updates Singapore events. Firecrawl assists with Meetup and Eventbrite retrieval; Luma events and MICE venues have their own source-specific handling. Ingestion is triggered through the authenticated `/api/public/hooks/ingest` route. Unchanged source data does not reset event freshness.

Main feed imports check for an exact source URL before comparing titles. The import, the follow-up merge and the public feed preserve Unicode letters and numbers. For titles containing Chinese or other non-Latin scripts, title matching requires the same normalized original title and Singapore day. Translations and approximate matches cannot combine different Chinese titles. Empty title keys never establish a match. Latin titles still support sponsor removal and approximate matching within 90 minutes.

### Firecrawl monitors and imports

| Trigger (Singapore time) | Work |
| --- | --- |
| Friday 05:00 | SG Event Radar checks two web queries over the last seven days. The goal judge selects new Singapore conference, summit and hackathon pages from up to six candidates. |
| Saturday 05:00 | Firecrawl compares 16 directory URLs. The first check establishes a baseline. Changed pages pass through a goal judge. |
| Daily 07:00 | The authenticated main import processes Luma, Meetup and Eventbrite, rotates a detail check through up to 100 incomplete upcoming listings and takes one queued Radar URL. Full runs also refresh cached host and developer data. |
| Saturday 07:00–07:15 | Staggered callbacks process queued directory changes. Both Suntec page signals share one session. The former second-page callback takes an additional Radar URL. Empty queues skip extraction. A timed-out venue scrape ends its job immediately. Subsequent callbacks close abandoned jobs after four minutes and claim only fresh queued work, including for Radar. Failed jobs remain in the health history and never consume a later slot. A new change can still trigger a new import for the same venue. |

Firecrawl extraction prompts use the Singapore calendar for both today and tomorrow, including MICE directory, detail and Radar imports. At 07:00 on 1 January in Singapore, the prompt gives 1 January as today and 2 January as tomorrow, even though it is still 31 December in UTC. The filter for old detail URLs also uses the Singapore year. Explicit source dates and time zones take precedence.

Firecrawl sends `monitor.page` to `/api/public/hooks/mice-ingest`. The server checks the custom header against a SHA-256 digest, validates monitor IDs and deduplicates each check and URL using private `mice_ingestion_runs` rows. Only the scheduler can start extraction. For monitor replacement or secret rotation update the Firecrawl webhook headers and the matching IDs or digest in `src/lib/monitor.server.ts`. Never commit the token. Monitor schedules are external to Git.

Suntec tries numbered pages on its configured origin. Dynamic or ambiguous pagination falls back to Interact for up to ten views. Slow or empty directories can use Map. Batch extraction takes up to six previously unseen detail URLs on the same origin per run. It excludes old years, unrelated paths and assets. Failed batch URLs cool down for one day and confirmed empty pages for 14 days. Other venue pages can skip a repeat extraction for 14 days only when a previous successful import matches the static event markup, links, dates and visible listing text. Incomplete pages keep paid extraction. A rotating main listing and one incomplete listing per active venue can receive additional details. Direct reads are limited to trusted hosts. Search still checks the source URL and structured event times before adding addresses or end times.

Extraction requests enable Firecrawl prompt injection checks and Markdown PII redaction. Local filters run before AI classification, before saving listing text and when preparing catalog and calendar data for display. These checks cannot guarantee complete removal. Monitoring, AI judging, extraction, interaction and search are billed separately. Each successful injection scan and Markdown redaction can add four credits apiece, so total savings depend on change volume. See [monitoring](https://docs.firecrawl.dev/features/monitoring) and [scrape options](https://docs.firecrawl.dev/api-reference/endpoint/scrape).

The public calendar is available at `/api/public/calendar/feed.ics`. Dates and weekly boundaries use Singapore time; date-only listings do not acquire an invented event time. Analytics uses the historical event archive, while active workspace views filter expired events. RSVP and ticket figures are reported only when supported by source data.

### Firecrawl credit controls

Open **Firecrawl & Alexandria** in [Admin](https://eventhubsg.lovable.app/admin). Only the verified owner can view the report or save a policy. The default policy starts on the next scheduled run, with no migration or extra cron job. Use **Save budget** after editing. Turning off economy mode restores the standard protected directory scrapes. Automatic conservation and dashboard alerts have their own switches.

**Coverage.** Meetup and the four Eventbrite directories (technology, startups, AI and fintech) remain on the daily schedule. Each compares locally parsed public JSON-LD with protected Firecrawl results on seven distinct Singapore days. Eventbrite uses explicit Singapore timestamps from the same listing ID. Recurring events can match their declared series link only for the matching session. Direct extraction requires complete pages and every paid title, link and start time matched, with no conflicting end times. Empty, failed or partial comparisons reset eligibility for that directory. A proven unchanged page reuses its verified selection for less than seven days. Changed or uncertain pages and expired checks automatically use Firecrawl. The comparisons cost normal extraction credits during qualification. Coverage measures how many protected results the local parser matched before classification. Neither method can measure events absent from both sets.

**Details.** Meetup checks the requested event’s attendance every import. The same page can supply missing cover, venue, host, description, price and times. Luma continues live discovery and can reuse a complete saved description and cover for two days. Missing detail searches with no usable result cool down for seven days. The classifier can reuse a saved classification for seven days on equivalent inputs. A confident AI rejection can be reused for two days. Failed AI calls and heuristic rejections do not populate the rejection cache.

**Budget.** Monthly targets follow Singapore calendar months. The default 1,200 credits include a 150-credit reserve. The admin page shows alerts at 50%, 75% and 90% for the overall budget and each source. Automatic conservation defers optional paid searches and host or developer enrichment if the next request would exceed its target, reach into the reserve or cross 90% overall. Essential event discovery, safety checks, live attendance and the two external monitors continue. Targets are advisory for those sources and usage can exceed them.

| Allocation | Monthly credits |
| --- | ---: |
| Meetup | 150 |
| Eventbrite | 350 |
| Luma fallback | 30 |
| MICE monitor | 160 |
| Radar monitor | 50 |
| Venue and Radar extraction | 200 |
| Missing details | 60 |
| Host and developer context | 50 |
| Reserve | 150 |

**Usage.** Daily and monthly totals cover instrumented imports from activation, plus check history for the two monitors when available. Full daily runs read monitor charges without starting checks. The dashboard distinguishes provider receipts from estimates. Without a receipt the estimate is 13 per protected JSON page, 11 for a single search with protected result scraping, 1 per Map call, 2 per code-only Interact session and a 10-credit allowance per Alexandria call. See [Firecrawl billing](https://docs.firecrawl.dev/billing). Actual charges can differ due to provider prices, failures, session length, concurrent runs or interrupted writes. Other apps, API keys, refunds and the billing cycle can also make account totals differ. Per-event costs use distinct saved event IDs seen in the period. Cache hits include reused classifications, detail checks and confirmed misses.

**Storage.** The existing private `eventhub-settings/credits-v1/` folder holds the policy and separate files for the main job, Radar and active venues. Workers retain up to 35 days of history and up to 4,000 cache fingerprints each, pruning on write. Credit reports contain counts and hashed event IDs. The cache stores hashes and timestamps without HTML, API keys or raw listing text. A storage failure keeps standard discovery available and can leave a gap in reporting. Verify savings after qualification in **Usage** and **Coverage**.

### Listing sources and district details

- Event detail pages, the workspace inspector and MICE details link to the original listing. The pill identifies **Official API** for direct public Luma discovery, **Alexandria Structured** for its structured fallback, **Public event page** for direct Meetup or Eventbrite reads and **Firecrawl Scrape** for protected extractions. Host enrichment does not change the listing source.
- Successful imports record a separate Singapore-time verification timestamp even for unchanged listings. The private `eventhub-context/verified/` storage folder keeps up to 5,000 recent checks per worker. The detail view matches event ID and primary URL. When no matching check exists it displays the import timestamp and uses the source name if the method is uncertain. This metadata never updates event freshness.
- On [the venue map](https://eventhubsg.lovable.app/map), select a district bubble or district filter to open the active event count, distinct venues and nearby MRT stations. These respect category, source and date filters. Stations are estimates from published addresses and venue names. District defaults are shown as area stations where no venue match exists.
- Open **MICE scrape status** on desktop or **Status** on mobile at [MICE](https://eventhubsg.lovable.app/mice) for a 90-day comparison of all 16 monitored URLs. Success is OK runs divided by OK, failed and timed-out runs. Queued, active and skipped checks are excluded. Average and nearest-rank p95 use elapsed source run time from start to finish including processing. Unfinished timeouts and failed jobs closed after the four-minute lease still count as failures, but have no reliable duration. The shared stylesheet hides the floating Lovable badge on all routes. Mobile MICE navigation uses its normal bottom spacing. Last OK uses Singapore time. Each Suntec URL retains its earlier independent history and displays shared sessions after the pagination change. The main status summary counts shared sessions once.

### Firecrawl Alexandria

The authenticated daily import uses [Alexandria](https://docs.firecrawl.dev/features/alexandria) through the same server-side Firecrawl connection. Calls consume team credits at the provider’s current rate. Each Alexandria request has a nine-second timeout. Browsing an event never triggers a provider lookup.

- **Events.** If direct public Luma discovery fails or returns no listings, the import requests up to 50 public, in-person Singapore events from `luma-com`.
- **Host.** Exact host names in `src/lib/event-context.ts` map to reviewed sites and organisation types. Local groups have separate identities. FullEnrich receives only allowlisted organisation domains. The import checks up to two due domains per full run and stores only headquarters city/country and estimated employee count. Conflicting counts are omitted. Initial GMI Cloud and n8n results were checked on 27 December 2026. Economy mode refreshes after 60 days (30 in standard mode). Cached company facts expire after 90 days. Confirmed empty context results wait seven days in economy mode. Transient failures can retry the next day.
- **Developer resources.** Each listing can show up to two recognised technologies. Up to three topics refresh per full run. Economy mode uses reviewed official documentation links first and checks the public GitHub latest release API before Alexandria. Only links under the configured documentation path or the exact repository’s stable release tags are accepted. Release links refresh after seven days and expire after 14. Documentation links refresh after 21 days in economy mode or seven in standard mode and expire after 45 days. Curated docs remain available on a cache miss.
- **Storage.** The service role creates the private Supabase Storage bucket `eventhub-context` on first full import and writes `context-v1.json`. Allow bucket creation and object read/write, or provision the private bucket beforehand. The public server function reads cached facts only. Failed lookups keep prior data until expiry. Failed storage writes or missing provider access do not block core imports. The authenticated response includes a `context` summary.

Run `bun run test` for the provider, cache, discovery, retired-calendar and import regression checks. The import tests use simulated listings and a fixed Singapore clock without fetching paid data.

## AI classification and fallback

Event batches are classified as AI, Tech, Finance or irrelevant. When configured, the classifier first uses OpenAI gpt-5-mini, then tries the Lovable AI gateway with Gemini 2.5 Flash if the OpenAI request fails or returns an incomplete response. If no configured AI provider produces a valid result, keyword matching is used instead. Existing AI enrichment is preserved when a fallback updates an existing event. The import status reports when keyword fallback was used.

## Lovable workspace skills

Workspace 2 contains six reusable Lovable skills for React quality, ingestion quality, PostgreSQL security, calendar and analytics accuracy, Firecrawl event retrieval, and Firecrawl integration documentation. These skills are stored in the Lovable workspace repository separately from this application's GitHub repository.

## 🔐 Security and privacy

The [privacy notice](https://eventhubsg.lovable.app/privacy) explains local preferences and alerts, public listing sources, external services, retention and requests for correction or removal. Visitors can reach it from the event workspace, event details and the administration page.

- Public catalog reads use a separate client without an account session. The app clears legacy sign-in data for this Supabase project on the next visit. It preserves theme and alert preferences.
- Luma discovery uses public listings. Private calendar sync and registration markers have been retired. Old personal subscription links return a non-cacheable empty calendar without querying private records. Drizzle migration [0004](drizzle/migrations/0004_retire_private_luma_tables.sql) removes the retired `luma_registrations` and `luma_feed_owner` tables without cascading to other objects. Public Luma listings remain in `events`.
- Main and MICE imports filter email addresses, common Singapore phone numbers and identity number patterns from listing text. The same filters cover generated summaries, tags, public views and calendar exports. Check source listings manually when a privacy concern is reported.
- The app forwards fixed error categories and HTTP status codes to the error reporting hooks. New import failure records use standard explanations. Keep service credentials, raw provider errors and personal information out of logs.
- Production HTML uses a fresh script nonce per response and forbids framing. The content security policy also permits the reviewed Lovable badge handler by its exact hash. If the provider changes this script, review the new code before updating the hash.
- Run `bun audit`, `bun run test`, `bunx tsc --noEmit` and `bun run build` before publishing dependency changes. The lockfile includes security updates for Vite, cross-spawn, ws, semver and minimatch. The esbuild override keeps the older Drizzle tooling on a patched version.

## 🤝 Contributing

Contributions are welcome if they improve:

- event quality and relevance
- system reliability
- privacy and security
- user experience and performance

Please keep changes targeted and aligned with the project’s Singapore-only discovery model and source-quality safeguards.

## 📌 Notes

This repository is optimized for a Singapore-focused event discovery use case and should be adapted carefully for other cities or markets.

---

Built for discovery, filtering, and reliable event planning. 📍✨

### Site administration

Open [Admin](https://eventhubsg.lovable.app/admin) and sign in with Google. Only the configured owner can save settings. Each write checks the authenticated ID against the owner in the private `eventhub-settings` bucket. Other accounts are signed out after the access check. Administrator sessions stay in memory on this page and end on reload, navigation away, token expiry or 15 minutes of inactivity. Use **Sign out** before leaving a shared device.

The app has no first-time setup code or ownership claim endpoint. If the private bucket or its `owner` object is missing, settings changes stop. A trusted workspace operator must independently verify the intended owner and restore the private object from a trusted backup or the verified Supabase Auth user ID. The file contains only the ID as plain text. Keep the bucket private and test access with the owner after recovery.

The listing provenance, MICE health table and district card switches default to on. Each controls site-wide visibility independently. Changes are read back on save and foreground pages refresh every 30 seconds. Basic MICE status, map filtering, ingestion and verification continue when the corresponding display is hidden.

### Releasing changes

The default EventHubSG workflow is to run the relevant tests, update this README and push the completed change to GitHub `main`. Check that Lovable has synced the same commit before publishing. Verify the deployment ID and affected routes on [the live site](https://eventhubsg.lovable.app/). GitHub sync and live publication are separate steps.
