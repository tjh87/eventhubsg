import { supabaseAdmin } from "@/integrations/supabase/client.server";
export const defaults = { provenance: true, health: true, districts: true };
const bucket = "eventhub-settings";
const files = () => supabaseAdmin.storage.from(bucket);
export async function settings() {
  const { data, error } = await files().list("");
  if (error) throw Error("Settings unavailable");
  const disabled = new Set(data.map((row) => row.name));
  return {
    provenance: !disabled.has("provenance.off"),
    health: !disabled.has("health.off"),
    districts: !disabled.has("districts.off"),
  };
}
export async function access(user: string) {
  const info = await supabaseAdmin.storage.getBucket(bucket);
  if (!user || info.error || !info.data || info.data.public !== false)
    throw Error("Access unavailable");
  const owner = await files().download("owner");
  if (owner.error || !owner.data) throw Error("Access unavailable");
  return (await owner.data.text()) === user ? "admin" : "denied";
}
export async function change(user: string, key: keyof typeof defaults, on: boolean) {
  if ((await access(user)) !== "admin") throw Error("Forbidden");
  const file = key + ".off";
  const result = on
    ? await files().remove([file])
    : await files().upload(file, "off", { upsert: true });
  if (result.error) throw Error("Save failed");
  const saved = await settings();
  if (saved[key] !== on) throw Error("Save not confirmed");
  return saved;
}
