import { beforeEach, expect, it, vi } from "vitest";
import {
  connectLuma,
  lumaAccess,
  syncConfiguredLumaRegistrations,
} from "./luma-registrations.server";
import { fetchImport } from "./import-fetch.server";

const db = vi.hoisted(() => {
  const state: { owner: string | null } = { owner: null };
  const insert = vi.fn(async (row: { user_id: string }) => {
    if (state.owner) return { error: { code: "23505" } };
    state.owner = row.user_id;
    return { error: null };
  });
  const upsert = vi.fn(async (): Promise<{ error: null | Error }> => ({ error: null }));
  const cleanup = vi.fn(async (): Promise<{ error: null | Error }> => ({ error: null }));
  const from = vi.fn((table: string) => {
    if (table === "luma_feed_owner")
      return {
        insert,
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: state.owner ? { user_id: state.owner } : null,
              error: null,
            }),
          }),
        }),
      };
    if (table === "luma_registrations")
      return { upsert, delete: () => ({ eq: () => ({ lt: cleanup }) }) };
    throw Error("Unexpected table");
  });
  return { state, from, insert, upsert, cleanup };
});
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: db }));
vi.mock("./features.server", () => ({
  access: async (id: string) => (id === "admin" ? "admin" : "denied"),
}));
vi.mock("./import-fetch.server", () => ({ fetchImport: vi.fn() }));
const url = "https://example.org/private.ics";
const valid =
  "BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nURL:https://luma.com/example\r\nEND:VEVENT\r\nEND:VCALENDAR";
beforeEach(() => {
  vi.clearAllMocks();
  db.state.owner = null;
  vi.mocked(fetchImport).mockImplementation(async () => new Response(valid));
});
it("denies non-admin callers before reading the owner or fetching the feed", async () => {
  expect(await lumaAccess("visitor")).toBe("denied");
  expect(await connectLuma("visitor", url)).toMatchObject({ connected: false });
  expect(db.from).not.toHaveBeenCalled();
  expect(fetchImport).not.toHaveBeenCalled();
});
it("does not refresh or replace a conflicting legacy owner", async () => {
  db.state.owner = "visitor";
  expect(await lumaAccess("visitor")).toBe("denied");
  expect(await lumaAccess("admin")).toBe("conflict");
  expect(await connectLuma("admin", url)).toMatchObject({ connected: false });
  expect(await syncConfiguredLumaRegistrations(url)).toBe(0);
  expect(fetchImport).not.toHaveBeenCalled();
  expect(db.state.owner).toBe("visitor");
});
it("does not reserve a missing feed or schedule a first connection", async () => {
  expect(await connectLuma("admin", undefined)).toMatchObject({ connected: false });
  expect(await syncConfiguredLumaRegistrations(url)).toBe(0);
  expect(db.insert).not.toHaveBeenCalled();
  expect(fetchImport).not.toHaveBeenCalled();
});
it.each(["http", "empty", "truncated", "timeout", "write", "cleanup"])(
  "leaves the calendar unclaimed after a %s failure and permits retry",
  async (reason) => {
    if (reason === "http")
      vi.mocked(fetchImport).mockResolvedValueOnce(new Response(null, { status: 503 }));
    if (reason === "empty")
      vi.mocked(fetchImport).mockResolvedValueOnce(new Response("BEGIN:VCALENDAR\nEND:VCALENDAR"));
    if (reason === "truncated")
      vi.mocked(fetchImport).mockResolvedValueOnce(new Response(valid.split("END:VEVENT")[0]));
    if (reason === "timeout") vi.mocked(fetchImport).mockRejectedValueOnce(Error("Timeout " + url));
    if (reason === "write") db.upsert.mockResolvedValueOnce({ error: Error("write") });
    if (reason === "cleanup") db.cleanup.mockResolvedValueOnce({ error: Error("cleanup") });
    const result = await connectLuma("admin", url);
    expect(result.connected).toBe(false);
    expect(result.error).not.toContain(url);
    expect(db.insert).not.toHaveBeenCalled();
    expect(await lumaAccess("admin")).toBe("available");
    expect(await connectLuma("admin", url)).toEqual({ connected: true, count: 1 });
    expect(db.cleanup.mock.invocationCallOrder.at(-1)).toBeLessThan(
      db.insert.mock.invocationCallOrder[0]!,
    );
    expect(await lumaAccess("admin")).toBe("connected");
  },
);
it("preserves ownership on refresh failure and only syncs for the verified owner", async () => {
  db.state.owner = "admin";
  vi.mocked(fetchImport).mockRejectedValueOnce(Error("timeout"));
  expect(await connectLuma("admin", url)).toMatchObject({
    connected: true,
    error: expect.any(String),
  });
  expect(db.insert).not.toHaveBeenCalled();
  expect(db.cleanup).not.toHaveBeenCalled();
  expect(await syncConfiguredLumaRegistrations(url)).toBe(1);
  expect(db.upsert).toHaveBeenCalledWith([expect.objectContaining({ user_id: "admin" })]);
});
