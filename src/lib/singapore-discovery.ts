import { eventFormat, eventVenueCluster, eventVenueKey, ticketAccess } from "./analytics";

export type AccessFilterId = "free" | "paid" | "open" | "approval";

export const ACCESS_FILTERS: readonly { id: AccessFilterId; label: string }[] = [
  { id: "free", label: "Free" },
  { id: "paid", label: "Paid" },
  { id: "open", label: "Open reg" },
  { id: "approval", label: "Approval" },
];

type LocationFields = {
  venue_name?: string | null;
  address?: string | null;
  tags?: string[] | null;
  description?: string | null;
  summary?: string | null;
};

type AccessFields = {
  ticket_price?: string | null;
  is_approval_required?: boolean | null;
};

type RelatedCandidate = LocationFields & {
  id: string;
  start_time: string;
};

function matchMrt(text: string): string | null {
  if (/\b(?:singapore\s*expo|expo\s+drive|somapah|upper\s+changi|expo\s+convention)\b/i.test(text)) return "Expo MRT";
  if (/\bchangi\s+business\s+park\b/i.test(text)) return "Expo MRT";
  if (/\b(?:marina\s*bay\s*sands|sands\s+expo|\bmbs\b|bayfront)\b/i.test(text)) return "Bayfront MRT";
  if (/\b(?:suntec|temasek\s+boulevard|millenia)\b/i.test(text)) return "Promenade MRT";
  if (/\b(?:national\s+design\s+centre|\bsmu\b|singapore\s+management\s+university|bras\s+basah|middle\s+road)\b/i.test(text)) return "Bras Basah MRT";
  if (/\bbugis\b/i.test(text)) return "Bugis MRT";
  if (/\b(?:city\s+hall|raffles\s+city|funan|st\s+andrew|north\s+bridge)\b/i.test(text)) return "City Hall MRT";
  if (/\b(?:capital\s+square|cecil\s+(?:st|street)|raffles\s+place|one\s+raffles|battery\s+road|robinson\s+road|ocean\s+financial|mbfc|marina\s+bay\s+financial)\b/i.test(text)) return "Raffles Place MRT";
  if (/\b(?:tanjong\s+pagar|shenton\s+way|anson\s+road|guoco\s+tower|maxwell|tras\s+street)\b/i.test(text)) return "Tanjong Pagar MRT";
  if (/\b(?:lorong\s+ai|launchpad|ayer\s+rajah|fusionopolis|biopolis|one[- ]north)\b/i.test(text)) return "one-north MRT";
  if (/\b(?:buona\s+vista|metropolis|star\s+vista)\b/i.test(text)) return "Buona Vista MRT";
  if (/\b(?:google\s+developer\s+space|mapletree\s+business\s+city|pasir\s+panjang)\b/i.test(text)) return "Labrador Park MRT";
  if (/\b(?:science\s+park|kent\s+ridge|\bnus\b)\b/i.test(text)) return "Kent Ridge MRT";
  if (/\b(?:orchard|somerset|dhoby\s+ghaut)\b/i.test(text)) return "Orchard MRT";
  if (/\b(?:clarke\s+quay|boat\s+quay)\b/i.test(text)) return "Clarke Quay MRT";
  if (/\b(?:pay[a]?\s+lebar|singpost\s+centre)\b/i.test(text)) return "Paya Lebar MRT";
  return null;
}

function toFormatFields(e: LocationFields) {
  return {
    venue_name: e.venue_name ?? null,
    address: e.address ?? null,
    tags: e.tags ?? [],
    description: e.description ?? null,
    summary: e.summary ?? null,
  };
}

/** Derives the nearest MRT station / hub label from published address, venue name, or cluster. */
export function nearestMrt(e: LocationFields): string | null {
  const fields = toFormatFields(e);
  if (eventFormat(fields) === "online") return null;
  if (!eventVenueKey(fields)) return null;
  const fromAddress = matchMrt(e.address ?? "");
  if (fromAddress) return fromAddress;
  const fromVenue = matchMrt(e.venue_name ?? "");
  if (fromVenue) return fromVenue;
  switch (eventVenueCluster(fields)) {
    case "one_north": return "one-north MRT";
    case "downtown": return "Raffles Place / Bayfront";
    case "city_hall": return "City Hall / Promenade";
    case "kent_ridge": return "Kent Ridge MRT";
    case "east": return "Expo MRT";
    default: return null;
  }
}

/** Returns true when an event matches at least one selected access/cost filter. */
export function matchesAccessFilter(e: AccessFields, selected: readonly string[]): boolean {
  if (!selected.length) return true;
  const access = ticketAccess({
    ticket_price: e.ticket_price ?? null,
    is_approval_required: Boolean(e.is_approval_required),
  });
  return selected.some((id) => {
    if (id === "free") return access === "free" || access === "approval";
    if (id === "paid") return access === "paid";
    if (id === "open") return !e.is_approval_required;
    if (id === "approval") return Boolean(e.is_approval_required);
    return true;
  });
}

/** YYYY-MM-DD in Asia/Singapore time, or null for unparseable timestamps. */
export function singaporeDayKey(iso: string): string | null {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return null;
  return new Date(ms + 8 * 3600_000).toISOString().slice(0, 10);
}

/** Finds upcoming/active events sharing the same Singapore day or physical venue. */
export function relatedEvents<T extends RelatedCandidate>(
  target: T,
  pool: readonly T[],
  limit = 4,
): { sameDay: T[]; sameVenue: T[] } {
  const day = singaporeDayKey(target.start_time);
  const venueKey = eventVenueKey(toFormatFields(target));
  const byTime = (a: T, b: T) => Date.parse(a.start_time) - Date.parse(b.start_time);
  const candidates = pool.filter((e) => e.id !== target.id);
  const sameVenue = venueKey
    ? candidates
        .filter((e) => eventVenueKey(toFormatFields(e)) === venueKey)
        .sort(byTime)
        .slice(0, limit)
    : [];
  const usedIds = new Set(sameVenue.map((e) => e.id));
  const sameDay = day
    ? candidates
        .filter((e) => !usedIds.has(e.id) && singaporeDayKey(e.start_time) === day)
        .sort(byTime)
        .slice(0, limit)
    : [];
  return { sameDay, sameVenue };
}
