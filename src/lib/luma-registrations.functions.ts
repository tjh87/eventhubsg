import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { setResponseHeader } from "@tanstack/react-start/server";
import type { LumaRegistration } from "./luma-registrations";

export const getMyLumaRegistrations = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const { lumaAccess } = await import("./luma-registrations.server");
    const state = await lumaAccess(context.userId);
    const registrations: LumaRegistration[] = [];
    if (state === "connected") {
      // Keep RLS in effect even after checking the site's own authorization.
      const { data, error } = await context.supabase
        .from("luma_registrations")
        .select("source_url,status")
        .eq("user_id", context.userId);
      if (error) throw new Error("Could not load your Luma registrations");
      for (const row of data)
        registrations.push({
          source_url: row.source_url,
          status: row.status === "approved" ? "approved" : "registered",
        });
    }
    return { state, registrations };
  });

export const connectMyLumaRegistrations = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const { connectLuma } = await import("./luma-registrations.server");
    return connectLuma(context.userId, process.env["LUMA_ICS_URL"]);
  });
