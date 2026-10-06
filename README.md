# EventHubSG

EventHubSG is a Singapore-focused event discovery and planning platform for curated tech, finance, AI, and startup events. It ingests listings from multiple sources, normalizes them into a single event model, filters low-signal content, and presents them in a polished desktop/mobile experience built for browsing, saving, and planning attendance.

The app is designed for discoverability, trust, and operational resilience. It keeps public ingestion and scraping spend off public entry points, protects personal attendance behind authenticated flows, and serves a stable calendar feed that never breaks for subscribers.

Live app: https://eventhubsg.lovable.app

Built with Lovable: https://lovable.dev

## Why EventHubSG

Singapore’s event scene is fragmented across multiple platforms and formats. EventHubSG consolidates listings from sources such as Luma, Eventbrite, and Meetup into a single, Singapore-centered view, while enforcing a few important product principles:

- Only Singapore events are included in query and feed logic.
- Inventory is only accepted when the source explicitly publishes sold, remaining, or capacity data.
- AI classification is used to keep the catalog relevant and filter out unrelated listings.
- Public scraping and AI processing are kept behind internal cron-authenticated routes to avoid exposing spend to public users.
- Personal user data such as attendance and saved plans stays private and tied to authenticated users.

## Core features

- Multi-source event ingestion from Luma, Eventbrite, and Meetup
- AI-assisted classification into categories such as Tech, Finance, and AI
- Deduplication and normalization into a shared event schema
- Singapore-only event discovery and ingestion logic
- Public calendar feed generation in ICS format for subscriptions
- Event detail enrichment including host metrics, venue information, and direct RSVP links
- User-specific saved plans, attendance tracking, and personal calendar sync
- Priority handling for source quality and truthful ticket inventory reporting

## Platform approach

The app uses a modern TypeScript stack with Vite and TanStack Start, combined with Supabase, AI model integration, and a UI tailored for both mobile and desktop usage.

Key product decisions in the implementation:

- Ingestion is handled centrally in src/lib/ingest.server.ts and is triggered only via the cron-authenticated route /api/public/hooks/ingest.
- The public calendar feed is served from /api/public/calendar/feed.ics using src/lib/ics.server.ts and includes resilient fallback behavior so subscribers never get a broken feed.
- Desktop and mobile experiences are separated in the UI so resizable panes do not degrade the phone experience.
- Theme state is applied via data-theme so the app can preserve user preference while keeping Paper as the default for first-time visitors.

## Operational and data rules

This project follows a number of explicit operational rules to keep it reliable and privacy-safe:

- Ingestion runs via pg_cron with staggered cadence: Luma every 5 hours, Eventbrite and Meetup every 12 hours (scheduled around 01:30 and 13:30 UTC; offset from Luma)
- The ingestion webhook is authenticated using a private scheduler token or LOVABLE_CRON_SECRET
- AI and scrape spend are kept off public entry points while TinyFish is unavailable
- ingestion_runs is restricted to service-role use; the UI reads sanitized status via getScrapeStatus
- Raw errors remain private and are not exposed to the frontend
- Attendance and personal data are protected with Google sign-in and row-level security (RLS)
- Personal calendar feeds use unguessable per-user tokens so saved plans can sync without exposing them publicly
- Luma owner registrations are synced from the private LUMA_ICS_URL into service-role-only tables and shown only to authenticated users via getMyLumaRegistrations
- Luma event calendar links are treated as tentative-only and therefore only mapped as a “Registered” state in the UI

## Architecture highlights

### Ingestion and scraping

Core ingestion and classification logic is centralized to keep the flow predictable and private.

- Trigger endpoint: /api/public/hooks/ingest
- Primary ingestion logic: src/lib/ingest.server.ts
- Source scheduling is intentionally staggered to reduce load and avoid source-rate bottlenecks
- Service-role-only status tables keep internal operations separate from the UI-facing status layer

### Calendar feed

The subscription feature is designed to be stable even under poor upstream data conditions.

- Calendar endpoint: /api/public/calendar/feed.ics
- Feed builder: src/lib/ics.server.ts
- The feed always attempts to return a valid calendar and falls back to the last known good or an empty feed when necessary
- This protects third-party calendar subscriptions from breaking if upstream scraper data is temporarily unavailable

### Frontend composition

The UI is intentionally split between dedicated mobile and desktop layouts.

- Mobile experience remains clean and focused for small screens
- Desktop workspaces keep a dense, resizable composition for advanced browsing and filtering
- Theme persistence is handled carefully so explicit user themes are preserved while first-time visitors keep the default Paper theme

## Tech stack

- TypeScript
- React
- Vite
- TanStack Start / TanStack Router
- Tailwind CSS
- Supabase
- AI SDK
- Radix UI primitives
- Lucide icons
- Motion / animation support

## Project structure

A few important areas in the repository:

- src/lib/ingest.server.ts — core event ingestion pipeline
- src/lib/ics.server.ts — calendar feed generation
- src/routes — file-based routes and app shell
- src/components — reusable UI building blocks
- src/integrations — external service integrations and clients
- src/lib — shared utilities, transformation logic, and server-only helpers

## Local development

Requirements:

- Node.js 18+ or your project-supported version
- npm

Install and run:

```bash
git clone <this-repository-url>
cd eventhubsg
npm install
npm run dev
```

Then open the local app in your browser, typically at:

```text
http://localhost:5173
```

## Environment and deployment notes

This project depends on several external services and credentials. In a real environment, you should configure the variables for:

- Supabase access and service-role keys
- Google authentication for personal user data
- AI model access for classification and enrichment
- Source-specific integration credentials and secure cron tokens
- Luma calendar sync configuration

The app is intentionally structured to avoid exposing sensitive operational data to public endpoints. Keep all scraping, calendar sync, and status machinery behind authenticated or service-role-only access paths.

## Security and privacy principles

EventHubSG is designed around a few privacy principles:

- No public exposure of internal scrape or ingestion failures
- No public access to raw private registration data
- No public sharing of personal attendance records
- No inference of ticket inventory from generic RSVP counts alone
- No user-facing exposure of private scheduler or internal operational tokens

## Contributing

Contributions are welcome if they improve event quality, reliability, privacy, or user experience.

Before making changes:

- Prefer targeted, readable updates
- Keep public endpoints lightweight and resilient
- Avoid exposing sensitive or internal details to the client
- Maintain the Singapore-only scope and source-quality safeguards
- Preserve compatibility with the cron and calendar systems

## Disclaimer

This project is a product and operational system built for a specific market context. It is optimized for Singapore-focused event discovery and should be adjusted carefully before being repurposed for other cities or markets.

---

This README intentionally documents the project’s architecture and operating principles, not just the default app scaffold generated by the platform.
