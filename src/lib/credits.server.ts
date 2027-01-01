import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { createHash } from "node:crypto";
import { access } from "./features.server";
import { MICE_SOURCES } from "./mice";
import { singaporeDayKey } from "./event-today";
import {
  type Account,
  type Policy,
  type History,
  type Daily,
  defaults,
  policySchema,
  combine,
  emptyDay,
  monthUsage,
  optionalAllowed,
  report,
  DAY,
} from "./credit-policy";

const folder = "credits-v1";
const bucket = "eventhub-settings";
const allowed = new Set(["main", "radar", ...MICE_SOURCES.map((s) => s.id)]);
type State = { history: History; cache: Record<string, number>; monitors: Record<string, string> };
const blank = (): State => ({ history: {}, cache: {}, monitors: {} });
export function hash(input: unknown) {
  return createHash("sha256").update(JSON.stringify(input)).digest("hex").slice(0, 32);
}
async function files() {
  const info = await supabaseAdmin.storage.getBucket(bucket);
  if (info.error || info.data?.public !== false) throw Error("Private settings unavailable");
  return supabaseAdmin.storage.from(bucket);
}
async function store(name: string, value: unknown) {
  const { error } = await (
    await files()
  ).upload(folder + "/" + name + ".json", JSON.stringify(value), {
    contentType: "application/json",
    cacheControl: "0",
    upsert: true,
  });
  if (error) throw Error("Credit settings write failed");
}
// Independently scheduled venue workers own separate objects. Never overwrite another lane or the owner's configuration.
async function load(lane: string) {
  const storage = await files();
  const listing = await storage.list(folder, { limit: 100 });
  if (listing.error) throw Error("Credit settings unavailable");
  const names = new Set(listing.data.map((x) => x.name));
  async function read(name: string) {
    const { data, error } = await storage.download(folder + "/" + name + ".json");
    if (error || !data) throw Error("Credit history unavailable");
    return JSON.parse(await data.text());
  }
  const policy = names.has("policy.json")
    ? policySchema.parse(await read("policy"))
    : structuredClone(defaults);
  const others: History = {};
  const active = [...allowed].filter((key) => names.has(key + ".json"));
  let state = blank();
  let monitors: State["monitors"] = {};
  for (let i = 0; i < active.length; i += 4) {
    await Promise.all(
      active.slice(i, i + 4).map(async (key) => {
        const entry: State = await read(key);
        if (key === "main") monitors = entry.monitors;
        if (key === lane) state = entry;
        else
          for (const [date, value] of Object.entries(entry.history)) {
            others[date] = others[date] ? combine([others[date], value]) : value;
          }
      }),
    );
  }
  return { policy, state, others, monitors };
}
export async function adminCredits(user: string) {
  if ((await access(user)) !== "admin") throw Error("Forbidden");
  const { policy, others, monitors } = await load("admin");
  return {
    policy,
    usage: report(others, Date.now()),
    monitors: { venues: monitors["venues"] ?? null, radar: monitors["radar"] ?? null },
  };
}
export async function savePolicy(user: string, input: Policy) {
  if ((await access(user)) !== "admin") throw Error("Forbidden");
  const policy = policySchema.parse(input);
  await store("policy", policy);
  const result = await adminCredits(user);
  if (JSON.stringify(result.policy) !== JSON.stringify(policy))
    throw Error("Save could not be verified");
  return result;
}

export class CreditRun {
  readonly now = Date.now();
  readonly date = singaporeDayKey(this.now);
  readonly day: Daily;
  readonly prior: Daily;
  constructor(
    readonly lane: string,
    readonly policy: Policy = structuredClone(defaults),
    readonly state: State = blank(),
    others: History = {},
  ) {
    this.policy = structuredClone(policy);
    this.prior = combine([monthUsage(others, this.date), monthUsage(state.history, this.date)]);
    const existing = state.history[this.date];
    // Current run stays separate until save so parallel provider requests see each other's reservations.
    this.day = emptyDay();
    if (existing) this.day.samples = { ...existing.samples };
  }
  get economy() {
    return this.policy.economy;
  }
  optional(key: "details" | "context", cost: number) {
    if (optionalAllowed(this.policy, combine([this.prior, this.day]), key, cost)) return true;
    this.day.deferred++;
    return false;
  }
  charge(key: Account, estimate: number) {
    const costs = this.day.costs;
    costs[key] = (costs[key] ?? 0) + estimate;
    this.day.estimates += estimate;
    return (actual: unknown) => {
      if (typeof actual === "number" && Number.isFinite(actual) && actual >= 0) {
        costs[key] = costs[key]! + actual - estimate;
        this.day.estimates -= estimate;
      }
    };
  }
  event(key: Account, id: string) {
    const ids = (this.day.events[key] ??= []);
    const value = hash(id);
    if (!ids.includes(value)) ids.push(value);
  }
  merged(removed: string, kept: string) {
    const from = hash(removed),
      to = hash(kept);
    for (const day of [this.day, ...Object.values(this.state.history)]) {
      for (const ids of Object.values(day.events)) {
        const i = ids.indexOf(from);
        if (i >= 0) {
          ids.splice(i, 1);
          if (!ids.includes(to)) ids.push(to);
        }
      }
    }
  }
  fresh(key: unknown, ttl: number) {
    if (!this.economy) return false;
    this.day.lookups++;
    const at = this.state.cache[hash(key)];
    if (!at || at > this.now || this.now - at >= ttl) return false;
    this.day.hits++;
    return true;
  }
  remember(key: unknown) {
    if (this.economy) this.state.cache[hash(key)] = this.now;
  }
  forget(key: unknown) {
    delete this.state.cache[hash(key)];
  }
  // Replace daily subtotals from complete monitor check history. Re-reading a check cannot double count it.
  syncMonitor(
    key: "venues" | "radar",
    checks: { startedAt: string; actualCredits: number | null }[],
  ) {
    const totals: Record<string, number> = {};
    for (const check of checks) {
      const at = Date.parse(check.startedAt);
      if (
        !Number.isFinite(at) ||
        at > this.now ||
        this.now - at > 35 * DAY ||
        typeof check.actualCredits !== "number" ||
        check.actualCredits < 0
      )
        continue;
      const date = singaporeDayKey(at);
      totals[date] = (totals[date] ?? 0) + check.actualCredits;
    }
    for (const [date, cost] of Object.entries(totals)) {
      const entry = (this.state.history[date] ??= emptyDay());
      if (date.slice(0, 7) === this.date.slice(0, 7))
        this.prior.costs[key] = (this.prior.costs[key] ?? 0) + cost - (entry.costs[key] ?? 0);
      entry.costs[key] = cost;
    }
    this.state.monitors[key] = this.date;
  }
  async save() {
    try {
      const s = this.state;
      s.history[this.date] = combine([s.history[this.date] ?? emptyDay(), this.day]);
      for (const date of Object.keys(s.history))
        if (date < singaporeDayKey(this.now - 35 * DAY)) delete s.history[date];
      s.cache = Object.fromEntries(
        Object.entries(s.cache)
          .filter(([, at]) => this.now - at < 35 * DAY)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 4000),
      );
      await store(this.lane, s);
    } catch {
      console.warn("Credit statistics could not be saved");
    }
  }
}
export async function beginCredits(lane: string) {
  if (!allowed.has(lane)) return;
  try {
    const { policy, state, others } = await load(lane);
    return new CreditRun(lane, policy, state, others);
  } catch {
    console.warn("Credit history unavailable, retaining standard discovery");
    return;
  }
}
