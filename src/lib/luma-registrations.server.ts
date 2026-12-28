import { fetchImport } from "./import-fetch.server";
import { parseLumaRegistrationFeed } from "./luma-registrations";

async function syncLumaRegistrations(url: string, userId: string): Promise<number> {
  const response = await fetchImport(url, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`Luma calendar returned HTTP ${response.status}`);
  }
  const text = await response.text();
  if (text.length > 2_000_000) throw new Error("Luma calendar response was too large");
  if (
    !/^BEGIN:VCALENDAR\r?$/m.test(text) ||
    !/^END:VCALENDAR\r?$/m.test(text) ||
    !/^END:VEVENT\r?$/m.test(text)
  )
    throw new Error("Invalid calendar");
  const registrations = parseLumaRegistrationFeed(text);
  // An empty or malformed response must not erase the last known statuses.
  if (!registrations.length) throw new Error("Luma calendar contained no linked registrations");

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const syncedAt = new Date().toISOString();
  const { error } = await supabaseAdmin
    .from("luma_registrations")
    .upsert(registrations.map((row) => ({ ...row, user_id: userId, synced_at: syncedAt })));
  if (error) throw error;
  const { error: cleanupError } = await supabaseAdmin
    .from("luma_registrations")
    .delete()
    .eq("user_id", userId)
    .lt("synced_at", syncedAt);
  if (cleanupError) throw cleanupError;
  return registrations.length;
}

async function feedOwner() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("luma_feed_owner")
    .select("user_id")
    .eq("id", true)
    .maybeSingle();
  if (error) throw new Error("Could not verify calendar access");
  return data?.user_id;
}

export async function lumaAccess(
  userId: string,
): Promise<"denied" | "available" | "connected" | "conflict"> {
  const { access } = await import("./features.server");
  if ((await access(userId)) !== "admin") return "denied";
  const owner = await feedOwner();
  if (!owner) return "available";
  return owner === userId ? "connected" : "conflict";
}

export async function connectLuma(
  userId: string,
  url: string | undefined,
): Promise<{ connected: boolean; count?: number; error?: string }> {
  const state = await lumaAccess(userId);
  if (state === "denied" || state === "conflict")
    return { connected: false, error: "Calendar access denied." };
  const connected = state === "connected";
  if (!url) return { connected, error: "The saved Luma calendar link is not configured." };
  try {
    const count = await syncLumaRegistrations(url, userId);
    if (!connected) {
      // Only the verified administrator can reach this point. Reserve the single
      // owner slot last, after parsing and all registration writes succeed.
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { error } = await supabaseAdmin
        .from("luma_feed_owner")
        .insert({ id: true, user_id: userId });
      // A concurrent successful connection by the same administrator is safe.
      if (error && (error.code !== "23505" || (await feedOwner()) !== userId))
        throw new Error("Connection failed");
    }
    return { connected: true, count };
  } catch {
    return {
      connected,
      error: connected
        ? "Luma refresh failed. Your calendar is still connected."
        : "Luma connection failed. Check the calendar and try again.",
    };
  }
}

export async function syncConfiguredLumaRegistrations(url: string | undefined): Promise<number> {
  if (!url) return 0;
  const owner = await feedOwner();
  if (!owner) return 0;
  const { access } = await import("./features.server");
  if ((await access(owner)) !== "admin") return 0;
  return syncLumaRegistrations(url, owner);
}
