// Restrict automatic redaction to free text. Dates, links, IDs, quantities and
// coordinates have different semantics and must survive imports unchanged.
export function redactContacts(text: string): string {
  return text
    .replace(/[\w.+%'-]{1,64}@[\w.-]{1,253}\.[a-z]{2,}/gi, "[email]")
    .replace(/\b[STFGM]\d{7}[A-Z]\b/gi, "[id]")
    .replace(/(?<![\w+])(?:\+?65[ -]?)?[689]\d{3}[ -]?\d{4}\b/g, "[phone]");
}

const textFields = [
  "title",
  "normalized_title",
  "normalized_venue",
  "description",
  "summary",
  "location",
  "venue_name",
  "address",
  "host_name",
  "ticket_price",
  "price_tier",
  "tags",
  "why_go",
] as const;

export function redactListing<T extends object>(input: T): T {
  const copy = { ...input };
  const fields = copy as Record<string, unknown>;
  for (const key of textFields) {
    const value = fields[key];
    if (typeof value === "string") fields[key] = redactContacts(value);
    else if (Array.isArray(value)) {
      fields[key] = value.map((s: unknown) => (typeof s === "string" ? redactContacts(s) : s));
    }
  }
  return copy;
}
