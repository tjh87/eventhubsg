export type LumaRegistrationStatus = "registered" | "approved";
export type LumaRegistration = { source_url: string; status: LumaRegistrationStatus };

export type LumaLinkedEvent = {
  source_url: string;
  primary_source?: string;
  additional_links?: Record<string, string> | null;
};

function unescapeIcs(value: string): string {
  return value.replace(/\\n/gi, "\n").replace(/\\,/g, ",").replace(/\\;/g, ";").replace(/\\\\/g, "\\");
}

export function canonicalLumaUrl(value: string): string | null {
  try {
    const url = new URL(value);
    if (!["luma.com", "www.luma.com", "lu.ma", "www.lu.ma"].includes(url.hostname.toLowerCase())) return null;
    const slug = url.pathname.split("/").filter(Boolean)[0];
    return slug ? `https://luma.com/${slug}` : null;
  } catch {
    return null;
  }
}

function property(block: string, name: string): string {
  return block.match(new RegExp(`^${name}(?:;[^:\\n]*)?:(.*)$`, "im"))?.[1]?.trim() ?? "";
}

/** Only explicit attendee/registration approval can produce the green state. */
function registrationStatus(block: string): LumaRegistrationStatus {
  const attendeeState = ["X-LUMA-REGISTRATION-STATUS", "X-LUMA-GUEST-STATUS", "X-LUMA-ATTENDEE-STATUS"]
    .map((name) => property(block, name))
    .join(" ");
  const description = unescapeIcs(property(block, "DESCRIPTION"));
  return /^(?:approved|accepted)$/im.test(attendeeState.trim()) ||
    /\b(?:registration|rsvp|request)\s+(?:was\s+|is\s+|has\s+been\s+)?approved\b|\byou(?:'re|\s+are)\s+approved\b/i.test(description)
    ? "approved"
    : "registered";
}

export function parseLumaRegistrationFeed(input: string): LumaRegistration[] {
  const text = input.replace(/\r?\n[ \t]/g, "");
  const registrations = new Map<string, LumaRegistration>();
  for (const block of text.split("BEGIN:VEVENT").slice(1)) {
    const description = unescapeIcs(property(block, "DESCRIPTION"));
    const candidate = property(block, "URL") || description.match(/https:\/\/(?:luma\.com|lu\.ma)\/[^\s?<>]+/i)?.[0] || "";
    const sourceUrl = canonicalLumaUrl(candidate.replace(/[),.;]+$/, ""));
    if (!sourceUrl) continue;
    const status = registrationStatus(block);
    if (registrations.get(sourceUrl)?.status !== "approved") registrations.set(sourceUrl, { source_url: sourceUrl, status });
  }
  return [...registrations.values()];
}

export function registrationStatusForEvent(
  event: LumaLinkedEvent,
  registrations: LumaRegistration[],
): LumaRegistrationStatus | null {
  const byUrl = new Map(registrations.map((row) => [canonicalLumaUrl(row.source_url), row.status]));
  const urls = [event.source_url, event.additional_links?.["luma"]];
  for (const value of urls) {
    if (!value) continue;
    const status = byUrl.get(canonicalLumaUrl(value));
    if (status) return status;
  }
  return null;
}
