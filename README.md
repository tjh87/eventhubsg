# Event Compass

Build the event aggregator app for Luma, Eventbrite, and Meetup based on the attached architecture plan.

Core requirements:
- Ingest and scrape events from Luma, Eventbrite, and Meetup, including support for TinyFish browser context profiles for authenticated Luma access to member and calendar feeds.
- AI classification pipeline targeting Tech, Finance, and AI categories, filtering out unrelated listings.
- Cross-platform event deduplication and normalization into a unified event schema.
- Resilient, RFC 5545-compliant Webcal / ICS subscription feed endpoint that stays continuously operational.
- Event detail extraction including "Why Go" takeaways, host metrics, venue info, and direct RSVP links.
- Sleek engineering-grade UI drawing inspiration from:
  - Trellis UI: dockable and resizable workspace panes, data-dense cards, and quick keyboard navigation.
  - React Bits Branched Menu for multi-level category, tag, and source filtering.
  - CodedVisuals & Design Engineer Tools: refined typography, subtle grid borders, crisp dark/light themes, and smooth micro-interactions.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://eventhubsg.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/f681451a-7726-42c1-bc41-2ec805040190).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
