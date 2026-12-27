import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { createHash } from "node:crypto";
export const defaults = { provenance: true, health: true, districts: true };
const bucket = "eventhub-settings";
const files = () => supabaseAdmin.storage.from(bucket);
async function ensureBucket() {
  const storage = supabaseAdmin.storage;
  let info = await storage.getBucket(bucket);
  if (info.error) {
    await storage.createBucket(bucket, { public: false });
    info = await storage.getBucket(bucket);
  }
  if (!info.data || info.data.public) throw Error("Settings unavailable");
}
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
  await ensureBucket();
  const list = await files().list("");
  if (list.error) throw Error("Access unavailable");
  if (!list.data.some((f) => f.name === "owner")) return "setup";
  const owner = await files().download("owner");
  if (owner.error) throw Error("Access unavailable");
  return (await owner.data.text()) === user ? "admin" : "denied";
}
export async function claim(user: string, code: string) {
  if (
    createHash("sha256").update(code.trim()).digest("hex") !== "d15a654765466cc899dbc0cf17add9ab30e515acaa694ef8d77c945d668dbd3e" ||
    (await access(user)) !== "setup"
  )
    throw Error("Setup denied");
  const { error } = await files().upload("owner", user, { upsert: false, cacheControl: "0" });
  if (error) throw Error("Setup failed");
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
