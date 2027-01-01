import type { CreditRun } from "./credits.server";
import { fetchImport } from "./import-fetch.server";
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
  missed: z.boolean().optional(),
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

export async function officialLink(t: Topic, previous?: string) {
  if (!t.repo) return verifiedLink(t, previous) ?? verifiedLink(t, t.docs);
  try {
    const response = await fetchImport(
      "https://api.github.com/repos/" + t.repo + "/releases/latest",
      {
        headers: { "User-Agent": "EventHubSG", Accept: "application/vnd.github+json" },
        signal: AbortSignal.timeout(4500),
      },
    );
    if (!response.ok) {
      await response.body?.cancel();
      return;
    }
    const release = await response.json();
    if (release.draft === false && release.prerelease === false)
      return verifiedLink(t, release.html_url);
  } catch {
    /* The existing Alexandria fallback can still verify a release. */
  }
  return;
}
async function topicLink(t: Topic, run?: CreditRun, previous?: string) {
  if (run?.economy) {
    const link = await officialLink(t, previous);
    if (link) return link;
  }
  if (t.repo) {
    const data = await alexandria(
      "firecrawl-github-releases",
      "releases/list",
      {
        repo: t.repo,
        includePrereleases: false,
        limit: 1,
        include: ["fields"],
      },
      run,
    );
    const row = data.records?.[0];
    return row?.fields?.is_prerelease === false ? verifiedLink(t, row.sourceUrl) : undefined;
  }
  const data = await alexandria(
    "firecrawl-developer-index",
    "search",
    {
      query: t.name + " getting started " + new URL(t.docs).hostname,
      k: 5,
      passages: 1,
    },
    run,
  );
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
    if (
      !item.updated ||
      item.updated > now ||
      now - item.updated >
        (item.company ? 90 : item.url?.startsWith("https://github.com/") ? 14 : 45) * day
    )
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

export function contextDue(old: Cache[string] | undefined, now: number, ttl: number) {
  return (
    !old || (now - old.attempt >= day * (old.missed ? 7 : 0.9) && now - old.updated >= ttl * day)
  );
}
export async function refreshContext(run?: CreditRun) {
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
    const needed = contextDue(old, now, ttl);
    if (run) {
      run.day.lookups++;
      if (!needed) run.day.hits++;
    }
    return needed;
  }
  const oldest = (a: string, b: string) => (cache[a]?.attempt ?? 0) - (cache[b]?.attempt ?? 0);
  async function update(key: string, lookup: () => Promise<Partial<Cache[string]> | undefined>) {
    const old = cache[key];
    cache[key] = { updated: 0, ...old, attempt: now, missed: false };
    try {
      const value = await lookup();
      if (value) cache[key] = { ...value, updated: now, attempt: now };
      else if (run?.economy) cache[key]!.missed = true;
    } catch (error) {
      if (error instanceof Error && error.message === "Credit allowance reserved") {
        if (old) cache[key] = old;
        else delete cache[key];
        return;
      }
      console.warn("Alexandria context unavailable", key);
    }
  }
  const companies = [...domains]
    .filter((d) => due(d, run?.economy ? 60 : 30))
    .sort(oldest)
    .slice(0, 2);
  const projects = [...topics.keys()]
    .filter((k) => due(k, run?.economy && !topics.get(k)?.repo ? 21 : 7))
    .sort(oldest)
    .slice(0, 3);
  await Promise.all([
    ...companies.map((d) =>
      update(d, async () => {
        const result = await alexandria("fullenrich", "companies/lookup", { domain: d }, run);
        const company = companyFacts(d, result.companies?.[0]);
        return company ? { company } : undefined;
      }),
    ),
    ...projects.map((k) =>
      update(k, async () => {
        const url = await topicLink(topics.get(k)!, run, cache[k]?.url);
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
