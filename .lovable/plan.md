# Ticket availability and Paper default

## Build
- Add optional tickets sold and tickets remaining fields to event records, keeping unknown availability blank rather than inventing a number.
- Extend the Singapore scraper to extract those counts when Luma, Eventbrite, or Meetup publishes them.
- Show a compact availability badge on every listing and the same status on both detail views.
- Make Paper the initial theme for new visitors while preserving an existing visitor’s saved theme choice.

## Technical details
- Add nullable integer columns with non-negative checks; existing public-read and service-write access remains unchanged.
- Include both fields in scraping normalization and ingestion upserts.
- Use one shared availability label so cards and detail pages stay consistent.
- Verify the app build and the mobile and desktop listings.
