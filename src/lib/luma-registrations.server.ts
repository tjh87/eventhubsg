import { fetchImport } from "./import-fetch.server";
import { parseLumaRegistrationFeed } from "./luma-registrations";

export async function syncLumaRegistrations(url: string, userId: string): Promise<number> {
  const response = await fetchImport(url, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`Luma calendar returned HTTP ${response.status}`);
  }
  const text = await response.text();
  if (text.length > 2_000_000) throw new Error("Luma calendar response was too large");
  const registrations = parseLumaRegistrationFeed(text);
  // An empty or malformed response must not erase the last known statuses.
  if (!registrations.length) throw new Error("Luma calendar contained no linked registrations");

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const syncedAt = new Date().toISOString();
  const { error } = await supabaseAdmin.from("luma_registrations").upsert(
    registrations.map((row) => ({ ...row, user_id: userId, synced_at: syncedAt })),
  );
  if (error) throw error;
  const { error: cleanupError } = await supabaseAdmin
    .from("luma_registrations")
    .delete()
    .eq("user_id", userId)
    .lt("synced_at", syncedAt);
  if (cleanupError) throw cleanupError;
  return registrations.length;
}

export async function syncConfiguredLumaRegistrations(url: string | undefined): Promise<number> {
  if (!url) return 0;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("luma_feed_owner").select("user_id").eq("id", true).maybeSingle();
  if (error) throw error;
  if (!data) return 0;
  return syncLumaRegistrations(url, data.user_id);
}
