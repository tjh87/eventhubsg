import { z } from "zod";
import { singaporeDayKey } from "./event-today";

export const creditLabels = {
  meetup: "Meetup",
  eventbrite: "Eventbrite",
  luma: "Luma fallback",
  venues: "MICE monitor",
  radar: "Radar monitor",
  mice: "Venue & Radar extraction",
  details: "Missing details",
  context: "Host & developer context",
} as const;
export type Account = keyof typeof creditLabels;
export const accounts = Object.keys(creditLabels) as Account[];
const amount = z.number().int().min(0).max(1000000);
export const policySchema = z
  .object({
    economy: z.boolean(),
    conserve: z.boolean(),
    alerts: z.boolean(),
    monthly: amount.min(1),
    reserve: amount,
    limits: z
      .object({
        meetup: amount,
        eventbrite: amount,
        luma: amount,
        venues: amount,
        radar: amount,
        mice: amount,
        details: amount,
        context: amount,
      })
      .strict(),
  })
  .strict()
  .refine((p) => p.reserve <= p.monthly, "Reserve exceeds budget");
export type Policy = z.infer<typeof policySchema>;
export const defaults: Policy = {
  economy: true,
  conserve: true,
  alerts: true,
  monthly: 1200,
  reserve: 150,
  limits: {
    meetup: 150,
    eventbrite: 350,
    luma: 30,
    venues: 160,
    radar: 50,
    mice: 200,
    details: 60,
    context: 50,
  },
};
export const directories = {
  meetup: "Meetup · Tech",
  tech: "Eventbrite · Technology",
  startup: "Eventbrite · Startups",
  ai: "Eventbrite · AI",
  fintech: "Eventbrite · Fintech",
};
export type Directory = keyof typeof directories;
export const directoryKeys = Object.keys(directories) as Directory[];
export type Sample = {
  found: number;
  matched: number;
  complete: boolean;
  ready: boolean;
  at: string;
};
export type Daily = {
  costs: Partial<Record<Account, number>>;
  estimates: number;
  hits: number;
  lookups: number;
  deferred: number;
  events: Partial<Record<Account, string[]>>;
  samples: Partial<Record<Directory, Sample>>;
  local: number;
  fallback: number;
  audits: number;
};
export function emptyDay(): Daily {
  return {
    costs: {},
    estimates: 0,
    hits: 0,
    lookups: 0,
    deferred: 0,
    events: {},
    samples: {},
    local: 0,
    fallback: 0,
    audits: 0,
  };
}
export type History = Record<string, Daily>;
export function total(day: Daily) {
  return Object.values(day.costs).reduce((a, b) => a + b, 0);
}
export function combine(days: Daily[]): Daily {
  const out = emptyDay();
  for (const day of days) {
    for (const k of accounts) {
      if (day.costs[k] != null) out.costs[k] = (out.costs[k] ?? 0) + day.costs[k]!;
      if (day.events[k])
        out.events[k] = [...new Set([...(out.events[k] ?? []), ...day.events[k]!])];
    }
    for (const k of [
      "hits",
      "lookups",
      "deferred",
      "estimates",
      "local",
      "fallback",
      "audits",
    ] as const)
      out[k] += day[k];
    Object.assign(out.samples, day.samples);
  }
  return out;
}
export function tier(used: number, limit: number) {
  if (!used) return 0;
  const pct = limit ? (100 * used) / limit : 100;
  return pct >= 90 ? 90 : pct >= 75 ? 75 : pct >= 50 ? 50 : 0;
}
export function optionalAllowed(
  policy: Policy,
  day: Daily,
  key: "details" | "context",
  amount: number,
) {
  if (!policy.conserve) return true;
  return (
    total(day) + amount <= Math.min(policy.monthly - policy.reserve, policy.monthly * 0.9) &&
    (day.costs[key] ?? 0) + amount <= policy.limits[key]
  );
}
export function monthUsage(history: History, today: string) {
  return combine(
    Object.entries(history)
      .filter(([d]) => d.slice(0, 7) === today.slice(0, 7) && d <= today)
      .map(([, day]) => day),
  );
}
export const DAY = 86400000;
export function samplesFor(history: History, key: Directory, now: number) {
  return Object.entries(history)
    .sort(([a], [b]) => b.localeCompare(a))
    .filter(([d]) => d >= singaporeDayKey(now - 35 * DAY) && d <= singaporeDayKey(now))
    .flatMap(([, day]) => (day.samples[key] ? [day.samples[key]!] : []))
    .slice(0, 7);
}
// Require seven distinct Singapore days with full coverage. A missed comparison restarts probation.
export function verifiedDays(history: History, key: Directory, now: number) {
  let n = 0;
  for (const sample of samplesFor(history, key, now)) {
    if (!sample.ready || !sample.complete || !sample.found || sample.matched !== sample.found)
      break;
    n++;
  }
  return n;
}
export function report(history: History, now: number) {
  const today = singaporeDayKey(now);
  const monthly = monthUsage(history, today);
  const keys = Object.keys(history)
    .filter((d) => d <= today && d.slice(0, 7) === today.slice(0, 7))
    .sort()
    .reverse();
  const unique = new Set(Object.values(monthly.events).flat()).size;
  return {
    today,
    month: total(monthly),
    estimated: monthly.estimates,
    unique,
    todayTotal: total(history[today] ?? emptyDay()),
    hits: monthly.hits,
    lookups: monthly.lookups,
    deferred: monthly.deferred,
    local: monthly.local,
    fallback: monthly.fallback,
    audits: monthly.audits,
    accounts: accounts.map((k) => ({
      key: k,
      credits: monthly.costs[k] ?? 0,
      unique: monthly.events[k]?.length ?? 0,
      today: history[today]?.costs[k] ?? 0,
    })),
    days: keys.map((date) => ({
      date,
      credits: total(history[date]!),
      estimated: history[date]!.estimates,
      unique: new Set(Object.values(history[date]!.events).flat()).size,
    })),
    coverage: directoryKeys.map((key) => {
      const rows = samplesFor(history, key, now);
      return {
        key,
        days: verifiedDays(history, key, now),
        last: rows[0]?.at ?? null,
        matched: rows.reduce((n, x) => n + x.matched, 0),
        found: rows.reduce((n, x) => n + x.found, 0),
        complete: rows[0]?.complete ?? false,
      };
    }),
  };
}
