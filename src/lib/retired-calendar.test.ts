import { describe, expect, it } from "vitest";
import { Route } from "../routes/api/public/calendar/confirmed[.]ics";

describe("retired personal calendar", () => {
  it("returns a valid empty calendar instead of personal attendance records", async () => {
    const handlers = Route.options.server?.handlers;
    if (!handlers || typeof handlers === "function") throw new Error("Calendar handlers missing");
    const handler = handlers.GET;
    if (typeof handler !== "function") throw new Error("Calendar handler missing");
    const response = await handler({ request: new Request("https://eventhubsg.lovable.app/api/public/calendar/confirmed.ics?token=12345678-1234-4234-8234-123456789abc") } as NonNullable<Parameters<typeof handler>[0]>);
    if (!(response instanceof Response)) throw new Error("Calendar response missing");
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toContain("no-store");
    const body = await response.text();
    expect(body).toContain("BEGIN:VCALENDAR");
    expect(body).not.toContain("BEGIN:VEVENT");
  });
});