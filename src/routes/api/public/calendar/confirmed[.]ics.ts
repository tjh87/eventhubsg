import { createFileRoute } from "@tanstack/react-router";
import { generateIcs } from "@/lib/ics.server";

const EMPTY = generateIcs([], "Event Hub SG · Retired Calendar");

export const Route = createFileRoute("/api/public/calendar/confirmed.ics")({
  server: {
    handlers: {
      // Keep existing subscriptions valid, but never read or expose personal records.
      GET: async () => {
        const headers = {
          "Content-Type": "text/calendar; charset=utf-8",
          "Content-Disposition": 'inline; filename="event-hub-sg-confirmed.ics"',
          "Cache-Control": "private, no-cache, no-store, must-revalidate",
          "Referrer-Policy": "no-referrer",
        };
        return new Response(EMPTY, { headers });
      },
    },
  },
});
