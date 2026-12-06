import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { LumaRegistration } from "./luma-registrations";

export const getMyLumaRegistrations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ connected: boolean; registrations: LumaRegistration[] }> => {
    const [owner, registrations] = await Promise.all([
      context.supabase.from("luma_feed_owner").select("user_id").eq("id", true).maybeSingle(),
      context.supabase.from("luma_registrations").select("source_url,status").eq("user_id", context.userId),
    ]);
    if (owner.error || registrations.error) throw new Error("Could not load your Luma registrations");
    return {
      connected: owner.data?.user_id === context.userId,
      registrations: (registrations.data ?? []).map((row) => ({
        source_url: row.source_url,
        status: row.status === "approved" ? "approved" : "registered",
      })),
    };
  });

export const connectMyLumaRegistrations = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ connected: boolean; count?: number; error?: string }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const existing = await supabaseAdmin.from("luma_feed_owner").select("user_id").eq("id", true).maybeSingle();
    if (existing.error) throw new Error("Could not check the Luma connection");
    let ownerId = existing.data?.user_id;
    if (!ownerId) {
      const inserted = await supabaseAdmin.from("luma_feed_owner").insert({ user_id: context.userId }).select("user_id").single();
      if (inserted.error) {
        const raced = await supabaseAdmin.from("luma_feed_owner").select("user_id").eq("id", true).single();
        if (raced.error) throw new Error("Could not connect the saved Luma feed");
        ownerId = raced.data.user_id;
      } else {
        ownerId = inserted.data.user_id;
      }
    }
    if (ownerId !== context.userId) return { connected: false, error: "The saved Luma feed is connected to another account." };
    const url = process.env["LUMA_ICS_URL"];
    if (!url) return { connected: false, error: "The saved Luma calendar link is not configured." };
    try {
      const { syncLumaRegistrations } = await import("./luma-registrations.server");
      const count = await syncLumaRegistrations(url, context.userId);
      return { connected: true, count };
    } catch (error) {
      console.error("Luma registration sync failed", error);
      return { connected: true, error: "Luma could not be refreshed. Your previous registration markers are unchanged." };
    }
  });
