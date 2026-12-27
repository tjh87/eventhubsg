import { receiveMonitor } from "@/lib/monitor.server";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
import { runMiceIngestion } from "@/lib/mice-ingest.server";
import { MICE_SOURCES } from "@/lib/mice";
const Body = z.object({ sourceId: z.string().refine((id) => MICE_SOURCES.some((s) => s.id === id)) });
export const Route = createFileRoute("/api/public/hooks/mice-ingest")({
  server: { handlers: { POST: async ({ request }) => {
    if(request.headers.has("X-EventHub-Monitor"))return receiveMonitor(request);
    const denied = await authenticateCronRequest(request);
    if (denied) return denied;
    const parsed = Body.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "Invalid MICE source" }, { status: 400 });
    return Response.json(await runMiceIngestion(parsed.data.sourceId === "suntec-2" ? "radar" : parsed.data.sourceId));
  } } },
});