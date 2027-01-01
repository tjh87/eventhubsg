import { z } from "zod";

const bucket = "eventhub-context";
const record = z.object({
  id: z.string(),
  url: z.string(),
  at: z.string().datetime(),
  method: z.enum([
    "Public event page",
    "Official API",
    "Firecrawl Scrape",
    "Alexandria Structured",
  ]),
});
export type Verification = z.infer<typeof record>;
const path = (source: string) => "verified/" + source + ".json";

async function read(source: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.storage.from(bucket).download(path(source));
  if (error) throw error;
  return z.array(record).parse(JSON.parse(await data.text()));
}

// Each independent worker owns one file. Keep event freshness separate from verification.
export function mergeChecks(previous: Verification[], fresh: Verification[]) {
  const rows = new Map<string, Verification>();
  for (const row of [...previous, ...fresh]) {
    const old = rows.get(row.id);
    if (!old || row.at > old.at) rows.set(row.id, row);
  }
  return [...rows.values()].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 5000);
}

export async function recordChecks(source: string, fresh: Verification[]) {
  if (!fresh.length) return;
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const storage = supabaseAdmin.storage;
    let info = await storage.getBucket(bucket);
    if (info.error) {
      await storage.createBucket(bucket, { public: false });
      info = await storage.getBucket(bucket);
    }
    if (!info.data || info.data.public) throw Error("Private bucket unavailable");
    const files = storage.from(bucket);
    const listed = await files.list("verified", { search: source + ".json" });
    if (listed.error) throw listed.error;
    const prior = listed.data.some((f) => f.name === source + ".json") ? await read(source) : [];
    const saved = await files.upload(path(source), JSON.stringify(mergeChecks(prior, fresh)), {
      contentType: "application/json",
      cacheControl: "0",
      upsert: true,
    });
    if (saved.error) throw saved.error;
  } catch {
    console.warn("Verification history unavailable", source);
  }
}

export async function latestCheck(id: string, sources: string[]) {
  const rows = await Promise.all(
    sources.map(async (source) => {
      try {
        return (await read(source)).find((row) => row.id === id);
      } catch {
        return undefined;
      }
    }),
  );
  return (
    rows.filter((x): x is Verification => !!x).sort((a, b) => b.at.localeCompare(a.at))[0] ?? null
  );
}
