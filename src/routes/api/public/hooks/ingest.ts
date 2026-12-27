import { runMiceIngestion } from "@/lib/mice-ingest.server";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
import { runIngestion } from "@/lib/ingest.server";

async function isSchedulerToken(request: Request) {
  const token = /^Bearer ([^\s,]+)$/.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!token) return false;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("scheduler_config")
    .select("token")
    .eq("id", 1)
    .maybeSingle();
  if (!data?.token) return false;
  const { createHash, timingSafeEqual } = await import("node:crypto");
  const d = (v: string) => createHash("sha256").update(v).digest();
  return timingSafeEqual(d(token), d(data.token));
}

const Body = z.object({
  city: z.literal("Singapore").default("Singapore"),
  platforms: z
    .array(z.enum(["luma", "eventbrite", "meetup"]))
    .min(1)
    .max(3)
    .transform((platforms) => [...new Set(platforms)])
    .default(["luma", "eventbrite", "meetup"]),
});

export const Route = createFileRoute("/api/public/hooks/ingest")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const denied = await authenticateCronRequest(request);
        if (denied && !(await isSchedulerToken(request))) return denied;
        const parsed = Body.safeParse(
          request.body === null ? {} : await request.json().catch(() => undefined),
        );
        if (!parsed.success) return Response.json({ error: "Invalid body" }, { status: 400 });
        const [result] = await Promise.all([runIngestion(parsed.data),runMiceIngestion("radar").catch(()=>console.warn("Radar unavailable"))]);
        return Response.json({ ok: true, result });
      },
    },
  },
});
