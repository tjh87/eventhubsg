# Temporary Firecrawl ingestion

## Build
- Replace TinyFish page collection with Firecrawl for Luma, Eventbrite, and Meetup.
- Use structured extraction to collect event details, cover images, and direct event URLs from search pages.
- Keep the existing AI relevance classification, deduplication, database writes, and protected ingestion endpoint unchanged.
- Add defensive parsing for Firecrawl response variants and partial platform failures.

## Validate
- Run a real San Francisco ingestion across all three sources.
- Check imported records for valid times, direct links, image URLs, categories, and duplicate merging.
- Fix any ingestion or display issues revealed by the live data, then confirm the feed and preview remain healthy.

## Technical details
- Firecrawl calls stay server-side through the linked gateway connection.
- The temporary implementation uses `LOVABLE_API_KEY` and `FIRECRAWL_API_KEY`; neither is exposed in the browser.
- TinyFish-specific profile support remains out of use until the original scraper is restored.
