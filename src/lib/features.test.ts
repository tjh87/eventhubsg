import { it, expect, vi } from "vitest";
import { access, change, settings, defaults } from "./features.server";
const mock = vi.hoisted(() => {
  const data = new Map<string, string>([["owner", "a"]]);
  const files = {
    list: async () => ({ data: Array.from(data.keys(), (name) => ({ name })) }),
    download: async (key: string) =>
      data.has(key)
        ? { data: new Blob([data.get(key)!]) }
        : { data: null, error: new Error("Missing") },
    upload: async (key: string, value: string) => {
      data.set(key, value);
      return {};
    },
    remove: async ([key]: string[]) => {
      data.delete(key!);
      return {};
    },
  };
  return {
    data,
    storage: { getBucket: vi.fn(async () => ({ data: { public: false } })), from: () => files },
  };
});
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: mock }));
it("rejects a second account", async () => {
  expect(await access("b")).toBe("denied");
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
it("fails closed if the owner record is missing", async () => {
  mock.data.delete("owner");
  try {
    await expect(change("a", "health", false)).rejects.toThrow();
    expect(mock.data.size).toBe(0);
  } finally {
    mock.data.set("owner", "a");
  }
});

it("does not grant access if settings storage becomes public", async () => {
  mock.storage.getBucket.mockResolvedValueOnce({ data: { public: true } });
  await expect(change("a", "provenance", false)).rejects.toThrow("Access unavailable");
  expect(await settings()).toEqual(defaults);
});
