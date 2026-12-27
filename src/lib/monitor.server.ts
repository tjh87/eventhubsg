import { createHash, timingSafeEqual } from "node:crypto";
import { MICE_SOURCES } from "./mice";
import { parseHttpsUrl } from "./event-urls";

export const pages = "01a2b6de-9ffd-72be-9d18-e0a09c1fa8f4";
export const radar = "01a2b6de-c477-726f-825b-02ce2914a441";
const digest = "072b1d72b05fc6b5a998177dd8d2994a5317d687f9245669787b440721357e6c";
export function publicUrl(raw: unknown) {
  const url = parseHttpsUrl(raw);
  if (
    !url ||
    url.href.length > 2048 ||
    !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(url.hostname) ||
    /\.(local|internal|localhost|arpa|invalid)$/.test(url.hostname)
  )
    return;
  url.hash = "";
  for (const key of [...url.searchParams.keys()])
    if (/^(utm_|fbclid|gclid)/i.test(key)) url.searchParams.delete(key);
  return url.href.replace(/\/$/, "");
}
export type Page = {
  monitorId: string;
  checkId: string;
  url: string;
  status: string;
  isMeaningful?: boolean;
  judgment?: { meaningful?: boolean };
};
export function jobFor(page: Page) {
  const url = publicUrl(page?.url);
  if (
    !url ||
    !/^[a-f0-9-]{36}$/i.test(page.checkId) ||
    page.isMeaningful === false ||
    page.judgment?.meaningful === false
  )
    return;
  const discovery = page.monitorId === radar;
  const source = MICE_SOURCES.find((s) => publicUrl(s.url) === url);
  if (discovery) {
    if (page.status !== "new" || !(page.isMeaningful || page.judgment?.meaningful)) return;
  } else if (page.monitorId !== pages || !source || page.status !== "changed") return;
  // A replay of the same check (including both Suntec signals) has the same private run ID.
  const source_url = discovery
    ? url
    : source!.id === "suntec-2"
      ? MICE_SOURCES.find((s) => s.id === "suntec-1")!.url
      : source!.url;
  const id = createHash("sha256")
    .update([page.monitorId, page.checkId, source_url].join("|"))
    .digest("hex")
    .slice(0, 32);
  return { id, source_url, status: discovery ? "radar-queued" : "queued" };
}

export async function receiveMonitor(request: Request) {
  const token = request.headers.get("X-EventHub-Monitor") ?? "";
  if (!timingSafeEqual(createHash("sha256").update(token).digest(), Buffer.from(digest, "hex")))
    return new Response(null, { status: 401 });
  const body = await request.json().catch(() => null);
  if (
    body?.type !== "monitor.page" ||
    body.success !== true ||
    !Array.isArray(body.data) ||
    body.data.length > 50
  )
    return new Response(null, { status: 400 });
  const jobs = body.data.map(jobFor).filter(Boolean);
  if (jobs.length) {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("mice_ingestion_runs")
      .upsert(jobs, { onConflict: "id", ignoreDuplicates: true });
    if (error) return new Response(null, { status: 503 });
  }
  return new Response(null, { status: 204 });
}
