import { z } from "zod";
import { alexandria } from "./alexandria.server";
import { hostFor, topicsFor, verifiedLink, type Topic } from "./event-context";

const day = 86400000;
const bucket = "eventhub-context";
const file = "context-v1.json";
const place = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(/^[\p{L}\p{M} .,'’-]+$/u);
const facts = z.object({
  hq: z.string().max(165).nullable(),
  size: z.number().int().positive().nullable(),
});
const entry = z.object({
  attempt: z.number(),
  updated: z.number(),
  company: facts.optional(),
  url: z.string().url().optional(),
});
const schema = z.record(z.string(), entry);
type Cache = z.infer<typeof schema>;
const checked = Date.parse("2026-12-27T09:50:00Z");
// Initial FullEnrich lookups for current hosts. Age out just like scheduled lookups.
const seed: Cache = {
  "n8n.io": { attempt: checked, updated: checked, company: { hq: "Berlin, Germany", size: null } },
  "gmicloud.ai": {
    attempt: checked,
    updated: checked,
    company: { hq: "Mountain View, United States", size: 148 },
  },
};

export function companyFacts(domain: string, record: unknown) {
  const parsed = z
    .object({
      domain: z.string(),
      headcount: z.number().int().positive().nullish(),
      headcount_range: z.string().nullish(),
      locations: z
        .object({
          headquarters: z.object({ city: place.nullish(), country: place.nullish() }).nullish(),
        })
        .nullish(),
    })
    .safeParse(record);
  if (!parsed.success || parsed.data.domain.toLowerCase() !== domain) return;
  const { headcount, headcount_range, locations } = parsed.data;
  const h = locations?.headquarters;
  const hq = [h?.city, h?.country].filter(Boolean).join(", ") || null;
  const limits = headcount_range?.replaceAll(",", "").match(/^(\d+)\s*(?:[-–]\s*(\d+)|\+)$/);
  const consistent =
    !headcount_range ||
    (limits &&
      headcount &&
      headcount >= Number(limits[1]) &&
      headcount <= Number(limits[2] ?? Infinity));
  const size = consistent ? (headcount ?? null) : null;
  return hq || size ? { hq, size } : undefined;
}

async function topicLink(t: Topic) {
  if (t.repo) {
    const data = await alexandria("firecrawl-github-releases", "releases/list", {
      repo: t.repo,
      includePrereleases: false,
      limit: 1,
      include: ["fields"],
    });
    const row = data.records?.[0];
    return row?.fields?.is_prerelease === false ? verifiedLink(t, row.sourceUrl) : undefined;
  }
  const data = await alexandria("firecrawl-developer-index", "search", {
    query: t.name + " getting started " + new URL(t.docs).hostname,
    k: 5,
    passages: 1,
  });
  for (const row of data.results ?? []) {
    const href = verifiedLink(t, row?.url);
    if (href) return href;
  }
  return;
}

async function readCache() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.storage.from(bucket).download(file);
  if (error) {
    if (/not found|does not exist/i.test(error.message) || String(error.statusCode) === "404")
      return structuredClone(seed);
    throw error;
  }
  return schema.parse(JSON.parse(await data.text()));
}

export async function publicContext() {
  const cache = await readCache().catch(() => seed);
  const now = Date.now();
  return Object.entries(cache).flatMap(([key, item]) => {
    if (!item.updated || item.updated > now || now - item.updated > (item.company ? 60 : 14) * day)
      return [];
    return [
      {
        key,
        company: item.company ?? null,
        url: item.url ?? null,
        checked: new Date(item.updated).toISOString().slice(0, 10),
      },
    ];
  });
}

export async function refreshContext() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("events")
    .select("host_name,title,tags,description")
    .eq("city", "Singapore")
    .gte("start_time", new Date().toISOString())
    .order("start_time")
    .limit(500);
  if (error) throw error;
  const storage = supabaseAdmin.storage;
  const info = await storage.getBucket(bucket);
  if (info.error) {
    const created = await storage.createBucket(bucket, { public: false });
    if (created.error) throw created.error;
  } else if (info.data.public) throw Error("Private context bucket required");
  // Storage may represent a missing download as a generic HTTP 400.
  const contents = await storage.from(bucket).list("", { search: file });
  if (contents.error) throw contents.error;
  const cache = contents.data.some((obj) => obj.name === file)
    ? await readCache()
    : structuredClone(seed);
  const now = Date.now();
  const domains = new Set<string>(),
    topics = new Map<string, Topic>();
  for (const event of data) {
    const domain = hostFor(event.host_name)?.domain;
    if (domain) domains.add(domain);
    for (const t of topicsFor(event)) topics.set(t.name, t);
  }
  function due(key: string, ttl: number) {
    const old = cache[key];
    return !old || (now - old.attempt >= day * 0.9 && now - old.updated >= ttl * day);
  }
  const oldest = (a: string, b: string) => (cache[a]?.attempt ?? 0) - (cache[b]?.attempt ?? 0);
  async function update(key: string, lookup: () => Promise<Partial<Cache[string]> | undefined>) {
    const old = cache[key];
    cache[key] = { updated: 0, ...old, attempt: now };
    try {
      const value = await lookup();
      if (value) cache[key] = { ...value, updated: now, attempt: now };
    } catch {
      console.warn("Alexandria context unavailable", key);
    }
  }
  const companies = [...domains]
    .filter((d) => due(d, 30))
    .sort(oldest)
    .slice(0, 2);
  const projects = [...topics.keys()]
    .filter((k) => due(k, 7))
    .sort(oldest)
    .slice(0, 3);
  await Promise.all([
    ...companies.map((d) =>
      update(d, async () => {
        const result = await alexandria("fullenrich", "companies/lookup", { domain: d });
        const company = companyFacts(d, result.companies?.[0]);
        return company ? { company } : undefined;
      }),
    ),
    ...projects.map((k) =>
      update(k, async () => {
        const url = await topicLink(topics.get(k)!);
        return url ? { url } : undefined;
      }),
    ),
  ]);
  if (companies.length || projects.length || info.error) {
    const saved = await storage.from(bucket).upload(file, JSON.stringify(schema.parse(cache)), {
      upsert: true,
      contentType: "application/json",
      cacheControl: "0",
    });
    if (saved.error) throw saved.error;
  }
  return {
    companies: companies.length,
    projects: projects.length,
    refreshed: Object.values(cache).filter((v) => v.updated === now).length,
  };
}
