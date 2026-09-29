# Availability, Paper theme, and platform filters

## Build
- Add optional tickets sold and tickets remaining fields; show availability only when a source publishes it.
- Extend Singapore scraping and ingestion to retain these counts without inventing unavailable values.
- Make Paper the initial theme for new visitors while preserving saved theme choices.
- Add combinable Luma, Eventbrite, and Meetup quick filters, with All clearing platform selection.
- Show each event’s source platform clearly on every listing, including merged-source listings.

## Technical details
- Add nullable, non-negative integer columns with the existing public-read and service-write security model.
- Use shared display helpers for consistent availability and source labels across cards and detail views.
- Verify the build and both phone and desktop layouts.
