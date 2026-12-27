import { it, expect, vi } from "vitest";
import { access, change, claim, settings, defaults } from "./features.server";
const mock = vi.hoisted(() => {
  const data = new Map<string, string>([["owner", "a"]]);
  const files = {
    list: async () => ({ data: Array.from(data.keys(), (name) => ({ name })) }),
    download: async (key: string) => ({ data: new Blob([data.get(key)!]) }),
    upload: async (key: string, value: string) => {
      data.set(key, value);
      return {};
    },
    remove: async ([key]: string[]) => {
      data.delete(key!);
      return {};
    },
  };
  return { storage: { getBucket: async () => ({ data: { public: false } }), from: () => files } };
});
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: mock }));
it("rejects a second account and incorrect setup codes", async () => {
  expect(await access("b")).toBe("denied");
  await expect(claim("b", "invalid")).rejects.toThrow();
  await expect(change("b", "health", false)).rejects.toThrow();
  expect(await settings()).toEqual(defaults);
});
it.each(["health", "districts", "provenance"] as const)(
  "persists and restores %s independently",
  async (key) => {
    await change("a", key, false);
    expect(await settings()).toEqual({ ...defaults, [key]: false });
    await change("a", key, true);
    expect(await settings()).toEqual(defaults);
  },
);
