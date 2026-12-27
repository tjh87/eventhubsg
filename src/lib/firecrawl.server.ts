import { fetchImport } from "./import-fetch.server";
import { publicUrl } from "./monitor.server";

export const safety = { checkPromptInjection: true, redactPII: true };
export function cleanText(value?: string) {
  return value
    ?.replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, "[email]")
    .replace(/\b[STFGM]\d{7}[A-Z]\b/gi, "[id]")
    .replace(/(?:\+65[ -]?)?\b[689]\d{3}[ -]?\d{4}\b/g, "[phone]")
    .replace(
      /(?:ignore|disregard|override)\s+(?:all |the )?(?:previous|prior|system|above)\s+instructions[^\n]*/gi,
      "[removed]",
    );
}

export async function fire(
  path: string,
  body?: object,
  ms = 15000,
  method = body ? "POST" : "GET",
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
  const response = await fetchImport(base + path, {
    method,
    headers,
    signal: AbortSignal.timeout(ms),
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await response.json().catch(() => null);
  if (data?.code === "SCRAPE_PROMPT_INJECTION_DETECTED")
    throw Error("SCRAPE_PROMPT_INJECTION_DETECTED");
  if (!response.ok || !data || data.success === false)
    throw Error("Firecrawl HTTP " + response.status);
  return data;
}

export function newDetails(
  links: string[],
  directory: string,
  known: Set<string>,
  year = new Date().getUTCFullYear(),
) {
  const origin = new URL(directory).origin;
  return [...new Set(links.map(publicUrl))]
    .filter((u): u is string => {
      if (!u || known.has(u) || u === publicUrl(directory)) return false;
      const url = new URL(u);
      return (
        url.origin === origin &&
        /event|conference|expo|summit|fair|exhibition|whats-on|show|hackathon/i.test(
          url.pathname,
        ) &&
        !/\/(?:events?|page|login|news|gallery|archive|contact|past|privacy|blog|\d{1,2})\/?$/i.test(
          url.pathname,
        ) &&
        !/\/(?:past|archive|news|blog)\//i.test(url.pathname) &&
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
) {
  let links: string[] = [];
  if (scrapeId && /^[\w-]+$/.test(scrapeId)) {
    const path = "scrape/" + scrapeId + "/interact";
    try {
      const result = await fire(path, { code: paginate, language: "node" }, 35000);
      const parsed = JSON.parse(result.stdout.trim().split("\n").pop());
      if (Array.isArray(parsed)) links = parsed;
    } catch {
      console.warn("Pagination unavailable, trying map");
    } finally {
      await fire(path, undefined, 4000, "DELETE").catch(() => console.warn("Session close failed"));
    }
  }
  if (!links.length) {
    const result = await fire("map", {
      url,
      search: "events",
      limit: 100,
      includeSubdomains: false,
    });
    links = result.links.map((l: string | { url: string }) => (typeof l === "string" ? l : l.url));
  }
  const urls = newDetails(links, url, known);
  if (!urls.length) return [];
  const job = await fire("batch/scrape", {
    urls,
    ...safety,
    formats: ["markdown", { type: "json", prompt }],
    timeout: 25000,
    maxConcurrency: 2,
  });
  if (!/^[\w-]+$/.test(job.id)) throw Error("Invalid batch ID");
  const deadline = Date.now() + 45_000;
  for (let i = 0; i < 12 && Date.now() < deadline; i++) {
    await new Promise((resolve) => setTimeout(resolve, 3000));
    const result = await fire("batch/scrape/" + job.id, undefined, 5000);
    if (result.status === "completed") {
      if (
        result.data.length !== urls.length ||
        result.data.some((d: { json?: { events?: unknown } }) => !Array.isArray(d.json?.events))
      )
        throw Error("Incomplete batch");
      return result.data.flatMap((d: { json: { events: unknown[] } }) => d.json.events);
    }
    if (result.status !== "scraping") throw Error("Batch failed");
  }
  throw Error("Batch timeout");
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
export async function completeListing(row: Listing) {
  const url = publicUrl(row.source_url);
  if (!url || (row.image_url && row.address && (row.end_time || row.date_only))) return;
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
  );
  const doc = result.data?.web?.[0];
  if (!doc || publicUrl(doc.url) !== url || doc.error || doc.warning) return;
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
}
