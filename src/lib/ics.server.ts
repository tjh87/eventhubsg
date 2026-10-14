// RFC 5545 calendar generation: CRLF endings, 75-octet folding (UTF-8 safe),
// UTC timestamps, deterministic UIDs so subscribed calendars update in place.

export type IcsEvent = {
  id: string;
  title: string;
  summary: string | null;
  why_go: string[] | null;
  start_time: string;
  end_time: string | null;
  city: string;
  venue_name: string | null;
  address: string | null;
  source_url: string;
  category: string;
  updated_at: string;
};

const encoder = new TextEncoder();

export function foldLine(line: string): string {
  const out: string[] = [];
  let current = "";
  let bytes = 0;
  let limit = 75;
  for (const ch of line) {
    const len = encoder.encode(ch).length;
    if (bytes + len > limit) {
      out.push(current);
      current = " ";
      bytes = 1;
      limit = 75;
    }
    current += ch;
    bytes += len;
  }
  out.push(current);
  return out.join("\r\n");
}

export function escapeText(s: string): string {
  return s
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

function utc(d: string | Date): string {
  return new Date(d).toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
}

export function generateIcs(events: IcsEvent[], name = "Event Hub SG · Tech, AI & Finance"): string {
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Event Hub SG Events//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(name)}`,
    "X-WR-TIMEZONE:UTC",
    "REFRESH-INTERVAL;VALUE=DURATION:PT1H",
    "X-PUBLISHED-TTL:PT1H",
  ];
  const stamp = utc(new Date());
  for (const e of events) {
    const start = new Date(e.start_time);
    const end = e.end_time ? new Date(e.end_time) : new Date(start.getTime() + 2 * 3600_000);
    const desc = [
      e.summary ?? e.title,
      ...(e.why_go?.length ? ["", "Why go:", ...e.why_go.map((w) => `• ${w}`)] : []),
      "",
      `RSVP: ${e.source_url}`,
    ].join("\n");
    const loc = [e.venue_name, e.address, e.city].filter(Boolean).join(", ");
    lines.push(
      "BEGIN:VEVENT",
      `UID:event_${e.id}@highsignal.events`,
      `DTSTAMP:${stamp}`,
      `LAST-MODIFIED:${utc(e.updated_at)}`,
      `DTSTART:${utc(start)}`,
      `DTEND:${utc(end)}`,
      `SUMMARY:${escapeText(e.title)}`,
      `DESCRIPTION:${escapeText(desc)}`,
      `LOCATION:${escapeText(loc)}`,
      `CATEGORIES:${escapeText(e.category)}`,
      `URL:${e.source_url}`,
      "STATUS:CONFIRMED",
      "TRANSP:OPAQUE",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(foldLine).join("\r\n") + "\r\n";
}
