# Mobile-first Tactical Workspace

## Build
- Replace the squeezed phone layout with a dedicated single-column event feed, compact search header, horizontal quick filters, and fixed bottom navigation.
- Open filters and calendar controls in a full-width mobile sheet; open event details as a focused mobile view with a clear back action and RSVP button.
- Keep the resizable three-pane desktop workspace and ingestion telemetry, while updating its spacing and surfaces to match the Tactical Workspace direction.
- Add three persistent themes: Carbon, Paper, and Cobalt, all using the same semantic color system.

## Technical details
- Use responsive React branches so resizable desktop panels never mount on small screens.
- Persist theme choice in local storage after hydration and apply it through a document theme attribute.
- Preserve search, branching filters, keyboard navigation, list/grid switching, calendar subscription, event links, and all existing data queries.
- Validate at phone and desktop widths, including overflow, interactive mobile navigation, theme switching, and preview errors.
