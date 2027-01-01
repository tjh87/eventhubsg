import { singaporeImportYear } from "./import-dates";
import { redactContacts } from "./privacy";
import { fetchImport } from "./import-fetch.server";
import type { CreditRun } from "./credits.server";
import type { Account } from "./credit-policy";
import { DAY } from "./credit-policy";
import { pages, radar, publicUrl } from "./monitor.server";

export const safety = { checkPromptInjection: true, redactPII: true };
export function cleanText(value?: string) {
  if (value == null) return undefined;
  return redactContacts(value).replace(
    /(?:ignore|disregard|override)\s+(?:all |the )?(?:previous|prior|system|above)\s+instructions[^\n]*/gi,
    "[removed]",
  );
}

export async function fire(
  path: string,
  body?: object,
  ms = 15000,
  method = body ? "POST" : "GET",
  meter?: { run: CreditRun; account: Account; cost: number },
) {
  const direct = process.env["FIRECRAWL_DIRECT_API_KEY"];
  const connection = process.env["FIRECRAWL_API_KEY_1"] ?? process.env["FIRECRAWL_API_KEY"];
  const key = direct || process.env["LOVABLE_API_KEY"];
  if (!key || (!direct && !connection)) throw Error("Firecrawl not configured");
  const headers = new Headers({
    "Content-Type": "application/json",
    Authorization: "Bearer " + key,
  });
  if (!direct && connection) headers.set("X-Connection-Api-Key", connection);
  const base = direct
    ? "https://api.firecrawl.dev/v2/"
    : "https://connector-gateway.lovable.dev/firecrawl/v2/";
  const settle = meter?.run.charge(meter.account, meter.cost);
  const response = await fetchImport(base + path, {
    method,
    headers,
    signal: AbortSignal.timeout(ms),
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await response.json().catch(() => null);
  const alex = data?.data?.alexandria?.[0];
  settle?.(
    data?.creditsUsed ??
      alex?.creditsCost ??
      alex?.creditsUsed ??
      data?.data?.metadata?.creditsUsed ??
      (data?.code === "SCRAPE_PROMPT_INJECTION_DETECTED" ? 5 : undefined),
  );
  if (data?.code === "SCRAPE_PROMPT_INJECTION_DETECTED")
    throw Error("SCRAPE_PROMPT_INJECTION_DETECTED");
  if (!response.ok || !data || data.success === false)
    throw Error("Firecrawl HTTP " + response.status);
  return data;
}

export async function refreshMonitorCosts(run: CreditRun) {
  await Promise.all(
    (
      [
        ["venues", pages],
        ["radar", radar],
      ] as const
    ).map(async ([key, id]) => {
      try {
        const reply = await fire("monitor/" + id + "/checks?limit=50", undefined, 5000);
        const rows = reply.data?.checks ?? reply.checks ?? reply.data;
        if (Array.isArray(rows)) run.syncMonitor(key, rows);
      } catch {
        console.warn("Monitor charge history unavailable", key);
      }
    }),
  );
}

export function newDetails(
  links: string[],
  directory: string,
  known: Set<string>,
  year = singaporeImportYear(),
  run?: CreditRun,
) {
  const origin = new URL(directory).origin;
  return [...new Set(links.map(publicUrl))]
    .filter((u): u is string => {
      if (!u || known.has(u) || u === publicUrl(directory)) return false;
      if (run?.economy && (run.fresh(["failed", u], DAY) || run.fresh(["empty", u], 14 * DAY)))
        return false;
      const url = new URL(u);
      return (
        url.origin === origin &&
        /event|conference|expo|summit|fair|exhibition|whats-on|show|hackathon/i.test(
          url.pathname,
        ) &&
        !/\/(?:events?|page|login|news|gallery|archive|contact|past|privacy|blog|\d{1,2})\/?$/i.test(
          url.pathname,
        ) &&
        !/\/(?:past|archive|news|blog|privacy-policy|terms-of-use|sponsors?|gallery|login|directions|press-releases?)(?:\/|$)/i.test(
          url.pathname,
        ) &&
        !/\.(?:png|jpe?g|webp|gif|svg|ico|css|js|woff2?|zip)$/i.test(url.pathname) &&
        ![...url.pathname.matchAll(/(?:^|\D)(20\d\d)(?!\d)/g)].some((m) => Number(m[1]) < year)
      );
    })
    .slice(0, 6);
}

const paginate = `
const links = new Set();
const seen = new Set();
const origin = new URL(page.url()).origin;
for(let n=0;n<10;n++){
  if(new URL(page.url()).origin!==origin)break;
  const items=await page.locator('main a[href],a[href*="/events/"]').evaluateAll(as=>as.map(a=>a.href));
  const key=JSON.stringify(items);
  if(seen.has(key))break;
  seen.add(key);
  items.forEach(u=>links.add(u));
  const next=page.locator('button,a,[role="button"]').filter({hasText:/^\\s*(load more|show more|next|next page)\\s*$/i}).or(page.locator('[rel=next],[aria-label="Next page"],[aria-label="Next"]')).first();
  if(!await next.isVisible() || !await next.isEnabled())break;
  await next.click({timeout:3000});
  await page.waitForTimeout(1500);
}
console.log(JSON.stringify([...links]));
`;

export async function collectDetails(
  url: string,
  known: Set<string>,
  prompt: string,
  scrapeId?: string,
  run?: CreditRun,
  ordinaryLinks?: string[],
) {
  const meter = (cost: number) => (run ? { run, account: "mice" as const, cost } : undefined);
  let links: string[] = ordinaryLinks ?? [];
  if (!links.length && scrapeId && /^[\w-]+$/.test(scrapeId)) {
    const path = "scrape/" + scrapeId + "/interact";
    try {
      const result = await fire(
        path,
        { code: paginate, language: "node" },
        35000,
        "POST",
        meter(2),
      );
      const parsed = JSON.parse(result.stdout.trim().split("\n").pop());
      if (Array.isArray(parsed)) links = parsed;
    } catch {
      console.warn("Pagination unavailable, trying map");
    } finally {
      await fire(path, undefined, 4000, "DELETE").catch(() => console.warn("Session close failed"));
    }
  }
  if (!links.length) {
    const result = await fire(
      "map",
      {
        url,
        search: "events",
        limit: 100,
        includeSubdomains: false,
      },
      15000,
      "POST",
      meter(1),
    );
    links = result.links.map((l: string | { url: string }) => (typeof l === "string" ? l : l.url));
  }
  const urls = newDetails(links, url, known, undefined, run);
  if (!urls.length) return [];
  try {
    // Batch receipts arrive on completion, not when the job is queued.
    const receipt = run?.charge("mice", 13 * urls.length);
    const job = await fire(
      "batch/scrape",
      {
        urls,
        ...safety,
        formats: ["markdown", { type: "json", prompt }],
        timeout: 25000,
        maxConcurrency: 2,
      },
      15000,
      "POST",
    );
    if (!/^[\w-]+$/.test(job.id)) throw Error("Invalid batch ID");
    const deadline = Date.now() + 45_000;
    for (let i = 0; i < 12 && Date.now() < deadline; i++) {
      await new Promise((resolve) => setTimeout(resolve, 3000));
      const result = await fire("batch/scrape/" + job.id, undefined, 5000);
      if (result.status === "completed") {
        receipt?.(result.creditsUsed);
        if (
          result.data.length !== urls.length ||
          result.data.some((d: { json?: { events?: unknown } }) => !Array.isArray(d.json?.events))
        )
          throw Error("Incomplete batch");
        for (const page of result.data) {
          const u = publicUrl(page.metadata?.sourceURL ?? page.metadata?.url);
          if (u && urls.includes(u) && !page.json.events.length) run?.remember(["empty", u]);
        }
        return result.data.flatMap((d: { json: { events: unknown[] } }) => d.json.events);
      }
      if (result.status !== "scraping") throw Error("Batch failed");
    }
    throw Error("Batch timeout");
  } catch (error) {
    for (const u of urls) run?.remember(["failed", u]);
    throw error;
  }
}

type Listing = {
  title: string;
  source_url: string;
  start_time: string;
  image_url?: string | null | undefined;
  address?: string | null | undefined;
  end_time?: string | null | undefined;
  date_only?: boolean;
};
export async function completeListing(row: Listing, run?: CreditRun) {
  const url = publicUrl(row.source_url);
  if (!url || (row.image_url && row.address && (row.end_time || row.date_only))) return;
  const missing = [
    "search",
    url,
    row.start_time,
    row.title,
    !!row.image_url,
    !!row.address,
    !!row.end_time,
  ];
  if (run && (run.fresh(missing, 7 * DAY) || !run.optional("details", 11))) return;
  const query =
    "site:" +
    new URL(url).hostname +
    ' "' +
    cleanText(row.title)?.replace(/"/g, "").slice(0, 100) +
    '" Singapore';
  const result = await fire(
    "search",
    {
      query,
      limit: 1,
      sources: ["web"],
      country: "SG",
      scrapeOptions: { ...safety, formats: ["markdown", "rawHtml"] },
    },
    18000,
    "POST",
    run ? { run, account: "details", cost: 11 } : undefined,
  );
  const doc = result.data?.web?.[0];
  if (doc?.error || doc?.warning) return;
  if (!doc || publicUrl(doc.url) !== url) {
    run?.remember(missing);
    return;
  }
  const before = [row.image_url, row.address, row.end_time].join("|");
  const cover = publicUrl(doc.metadata?.ogImage);
  if (!row.image_url && cover) row.image_url = cover;
  for (const match of String(doc.rawHtml ?? doc.html ?? "").matchAll(
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  )) {
    try {
      const data = JSON.parse(match[1]!);
      for (const item of [data["@graph"] ?? data].flat()) {
        if (
          !/Event$/.test(item["@type"]) ||
          Date.parse(item.startDate) !== Date.parse(row.start_time)
        )
          continue;
        const address = item.location?.address;
        if (
          !row.address &&
          typeof address?.streetAddress === "string" &&
          /^(SG|Singapore)$/i.test(address.addressCountry)
        )
          row.address = cleanText(address.streetAddress);
        if (
          !row.end_time &&
          !row.date_only &&
          /T.*(Z|[+-]\d\d:\d\d)$/.test(item.endDate) &&
          Date.parse(item.endDate) > Date.parse(row.start_time)
        )
          row.end_time = new Date(item.endDate).toISOString();
      }
    } catch {
      continue;
    }
  }
  if (before === [row.image_url, row.address, row.end_time].join("|")) run?.remember(missing);
}
