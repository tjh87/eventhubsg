# Calendar workspace, live ingestion, and published feed

## Build
- Add a calendar mode alongside the event feed on desktop, and expand the existing mobile Calendar tab into a date-grouped event calendar.
- Group filtered events by local calendar date, show event counts on each day, and let a day selection open its compact event list; selecting an event opens the existing detail view.
- Keep the current filters, search, themes, dense cards, and direct RSVP links working in calendar mode.

## Run and validate the real pipeline
- Invoke the protected ingestion endpoint for San Francisco with Luma, Eventbrite, and Meetup using the already connected Firecrawl credentials.
- Keep collection sequential and bounded, run the existing AI classification and deduplication, and record success/error telemetry for each source.
- Inspect the resulting records for current dates, correct city/source, categories, images, direct links, and duplicate merges; fix parsing or display issues found.

## Publish and verify
- Publish the app so the ICS endpoint has a stable public HTTPS/Webcal address.
- Verify the published feed returns a valid RFC 5545 calendar containing the newly imported events.
- Verify the calendar workspace on phone and desktop, including day selection, event drill-down, and subscription controls.

## Technical notes
- Calendar grouping will derive from the already filtered event list, so every existing category, city, source, and search filter applies consistently.
- The ingestion route remains protected by the existing cron secret; credentials remain server-only.
- The public feed remains read-only and keeps its last-good/empty fallback behavior.
