import { canUseTitleAliases, titleKey } from "./event-identity";
import { externalEventHref } from "./event-urls";

export const MICE_SOURCES = [
  { id: "singapore-expo", label: "Singapore EXPO", url: "https://www.singaporeexpo.com.sg/what-s-on/events-expo" },
  { id: "marina-bay-sands", label: "Marina Bay Sands", url: "https://www.marinabaysands.com/whats-on" },
  { id: "suntec-1", label: "Suntec · all pages", url: "https://www.sunteccity.com.sg/events" },
  { id: "suntec-2", label: "Suntec · page 2", url: "https://www.sunteccity.com.sg/events/2" },
  { id: "10times-expo", label: "10times · EXPO", url: "https://10times.com/venues/singapore-expo-convention-and-exhibition-centre" },
  { id: "10times-sands", label: "10times · Sands", url: "https://10times.com/venues/marina-bay-sands-singapore" },
  { id: "tradeindia-3863", label: "TradeIndia · Sands 3863", url: "https://tradeindia.com/tradeshows/venue/sands-expo-convention-centre-marina-bay-sands/3863/" },
  { id: "tradeindia-1399", label: "TradeIndia · Sands 1399", url: "https://tradeindia.com/tradeshows/venue/marina-bay-sands-sands-expo-convention-center/1399/" },
  { id: "eventbrite-sands", label: "Eventbrite · Sands", url: "https://eventbrite.com/d/singapore--singapore/marina-bay-sands-expo/" },
  { id: "eventbrite-suntec", label: "Eventbrite · Suntec", url: "https://eventbrite.com/d/singapore/suntec/" },
  { id: "expofp-expo", label: "ExpoFP · EXPO", url: "https://expofp.com/singapore-expo" },
  { id: "expofp-suntec", label: "ExpoFP · Suntec", url: "https://expofp.com/suntec-singapore-convention-and-exhibition-centre" },
  { id: "mato-expo", label: "ma.to · EXPO", url: "https://ma.to/venue/singaporeexpo" },
  { id: "innovative-expo", label: "That's Innovative · EXPO", url: "https://thatsinnovative.com/event/expo/" },
  { id: "visitsingapore", label: "Visit Singapore · MICE", url: "https://visitsingapore.com/mice/en/event-listing/" },
  { id: "saceos", label: "SACEOS", url: "https://saceos.org.sg/directory-events/" },
] as const;
export type MiceCategory = "AI" | "Tech" | "Finance";
export type MiceEvent = {
  id: string; title: string; start_time: string; end_time: string | null; venue_name: string; address: string | null;
  description: string | null; image_url: string | null; source_url: string; source_links: string[]; ticket_price: string | null;
  date_only: boolean; category: MiceCategory | null; created_at: string; updated_at: string;
};
/** Same keyword rules as the main feed's classifier; null = other industries (shown only under "All"). */
const MICE_KW: Record<MiceCategory, RegExp> = {
  AI: /\b(ai|a\.i\.|llms?|gpt|genai|generative|machine learning|ml|deep learning|agents?|agentic|robotics?|data science|neural|openai|anthropic|rag|artificial intelligence)\b/i,
  Finance: /\b(fintech|financ\w*|bank\w*|invest\w*|venture|vc|angels?|trading|crypto|web3|blockchain|defi|bitcoin|ethereum|payments?|wealth|valuation|capital markets)\b/i,
  Tech: /\b(tech|technolog\w*|edtech|edutech|software|developers?|devs?|engineer\w*|devops|cloud|startups?|founders?|product|design|ux|cyber\w*|security|hackathon|coding|code|saas|api|open source|kubernetes|aws|python|javascript|digital|semiconductor|electronics?|telecom\w*|5g|6g|linux|red hat)\b/i,
};
export function miceCategory(title: string, description: string | null | undefined): MiceCategory | null {
  const text = `${title} ${description ?? ""}`.slice(0, 1500);
  return (["AI", "Finance", "Tech"] as const).find((c) => MICE_KW[c].test(text)) ?? null;
}
export function miceVenue(text: string): string | null {
  if (/singapore\s*expo|\bexpo\s*(?:hall|singapore)/i.test(text)) return "Singapore EXPO";
  if (/marina\s*bay\s*sands|sands\s*(?:expo|convention)/i.test(text)) return "Sands Expo & Convention Centre";
  if (/suntec/i.test(text)) return "Suntec Singapore";
  if (/singapore|\bsg\b/i.test(text) && /convention|exhibition|expo\b/i.test(text)) return text.trim();
  return null;
}
export function miceActive(e: Pick<MiceEvent, "start_time" | "end_time" | "date_only">, now: number): boolean {
  const start = Date.parse(e.start_time);
  const end = e.end_time ? Date.parse(e.end_time) : NaN;
  return Number.isFinite(start) && (Number.isFinite(end) ? end : e.date_only ? start + 86400_000 : start + 2.5 * 3600_000) > now;
}
/** True when the event starts within the next three days — used for the purple "starts soon" highlight. */
export function miceStartingSoon(e: Pick<MiceEvent, "start_time">, now: number): boolean {
  const start = Date.parse(e.start_time);
  return Number.isFinite(start) && start >= now && start < now + 3 * 86400_000;
}
export function miceTitleKey(title: string): string {
  const key = titleKey(title);
  return canUseTitleAliases(key) ? key.replace(/\b20\d{2}\b/g, " ").replace(/\s+/g, " ").trim() : key;
}
export function miceIdentity(e: Pick<MiceEvent, "title" | "start_time" | "venue_name">): string {
  return `${miceTitleKey(e.title)}|${new Date(Date.parse(e.start_time) + 8 * 3600_000).toISOString().slice(0, 10)}|${e.venue_name.toLowerCase()}`;
}
export function miceSameEvent(a: Pick<MiceEvent, "title" | "start_time" | "venue_name">, b: Pick<MiceEvent, "title" | "start_time" | "venue_name">): boolean {
  const day = (e: Pick<MiceEvent, "start_time">) => new Date(Date.parse(e.start_time) + 8 * 3600_000).toISOString().slice(0, 10);
  if (day(a) !== day(b) || a.venue_name.toLowerCase() !== b.venue_name.toLowerCase()) return false;
  const ta = miceTitleKey(a.title); const tb = miceTitleKey(b.title);
  if (!ta || !tb) return false;
  if (ta === tb) return true;
  if (!canUseTitleAliases(ta) || !canUseTitleAliases(tb)) return false;
  const [short, long] = ta.length <= tb.length ? [ta, tb] : [tb, ta];
  return short.split(" ").length >= 3 && long.includes(short);
}
export function normalizeMiceEvents(input: unknown, source: string, now: number, radar = false): Omit<MiceEvent, "id" | "created_at" | "updated_at">[] {
  const rows = Array.isArray(input) ? input : input && typeof input === "object" ? Object.values(input).find(Array.isArray) ?? [] : [];
  const text = (v: unknown) => typeof v === "string" && v.trim() && !/^(?:null|undefined|n\/?a|tba|tbd)$/i.test(v.trim()) ? v.trim() : null;
  const date = (v: unknown) => { const s = text(v); if (!s || !/^\d{4}-\d{2}-\d{2}(?:$|T.*(?:Z|[+-]\d{2}:\d{2})$)/.test(s)) return null; const t = Date.parse(s.length === 10 ? `${s}T00:00:00+08:00` : s); return Number.isFinite(t) ? new Date(t).toISOString() : null; };
  return rows.flatMap((raw) => {
    if (!raw || typeof raw !== "object") return [];
    const r = raw as Record<string, unknown>;
    const title = text(r["title"]); const start_time = date(r["start_time"]);
    const venue_name = miceVenue(`${text(r["venue_name"]) ?? ""} ${text(r["address"]) ?? ""}`) ?? (radar && /\bsingapore\b/i.test(String(r["address"])) ? text(r["venue_name"]) : null);
    const source_url = externalEventHref(r["source_url"]);
    if (!title || !isMiceTitle(title) || !start_time || !venue_name || !source_url || r["is_mice"] !== true) return [];
    const end = date(r["end_time"]);
    const end_time = end && Date.parse(end) > Date.parse(start_time) ? end : null;
    // Expos never open at midnight; a 00:00 SGT start means the listing only published a date.
    const sgtMidnight = new Date(Date.parse(start_time) + 8 * 3600_000).toISOString().slice(11, 16) === "00:00";
    const date_only = r["date_only"] === true || /^\d{4}-\d{2}-\d{2}$/.test(String(r["start_time"])) || sgtMidnight;
    const event = { title, start_time, end_time, venue_name, source_url, source_links: [...new Set([source, source_url])], date_only,
      category: miceCategory(title, text(r["description"])),
      address: text(r["address"]), description: text(r["description"]), image_url: externalEventHref(r["image_url"]) ?? null, ticket_price: text(r["ticket_price"]) };
    return miceActive(event, now) ? [event] : [];
  });
}
export function isMiceTitle(title: string): boolean {
  const showType = /\b(?:expo|exhibitions?|trade (?:show|fair)|fairs?|conferences?|summits?|conventions?|forums?|congress|symposium|tradeshow|show|festivals?|conf)\b/i.test(title);
  if (!showType) return !!miceCategory(title, "");
  return !/\b(?:general events|lunchtime workshops?|get healthy|fitness|piloxing)\b/i.test(title);
}
