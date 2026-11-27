/** Counts must be exact non-negative integers, never rounded estimates or ticket sales. */
export function exactRsvpCount(value: unknown): number | undefined {
  if (typeof value === "string" && !/^\d+(?:,\d{3})*$/.test(value.trim())) return undefined;
  if (typeof value !== "number" && typeof value !== "string") return undefined;
  const count = typeof value === "number" ? value : Number(value.replace(/,/g, ""));
  return Number.isSafeInteger(count) && count >= 0 ? count : undefined;
}

/** Read only the requested Meetup event, not related-event or group member totals. */
export function meetupRsvpCount(html: string, url: string): number | undefined {
  const id = /\/events\/(\d+)/.exec(url)?.[1];
  if (!id) return undefined;
  const script = /<script\b[^>]*\bid=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i.exec(html)?.[1];
  if (!script) return undefined;
  try {
    const visit = (value: unknown): number | undefined => {
      if (!value || typeof value !== "object") return undefined;
      const row = value as Record<string, unknown>;
      if (String(row["id"] ?? "") === id) {
        const count = exactRsvpCount(row["going"] ?? row["totalYesRsvp"]);
        if (count !== undefined) return count;
        const rsvps = row["goingCount"] ?? row['rsvps({"filter":{"rsvpStatus":["YES"]}})'];
        if (rsvps && typeof rsvps === "object") {
          const total = exactRsvpCount((rsvps as Record<string, unknown>)["totalCount"]);
          if (total !== undefined) return total;
        }
      }
      for (const child of Object.values(row)) {
        const count = visit(child);
        if (count !== undefined) return count;
      }
      return undefined;
    };
    return visit(JSON.parse(script));
  } catch { return undefined; }
}