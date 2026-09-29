import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
import { runIngestion } from "@/lib/ingest.server";

const Body = z.object({
  city: z.string().min(1).max(80).default("San Francisco"),
  platforms: z.array(z.enum(["luma", "eventbrite", "meetup"])).default(["luma", "eventbrite", "meetup"]),
});

export const Route = createFileRoute("/api/public/hooks/ingest")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const denied = await authenticateCronRequest(request);
        if (denied) return denied;
        const parsed = Body.safeParse(await request.json().catch(() => ({})));
        if (!parsed.success) return Response.json({ error: "Invalid body" }, { status: 400 });
        const result = await runIngestion(parsed.data);
        return Response.json({ ok: true, result });
      },
    },
  },
});
