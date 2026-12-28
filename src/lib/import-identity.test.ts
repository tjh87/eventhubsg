import { afterEach, describe, expect, it, vi } from "vitest";
import { analyticsEvents } from "./analytics";
import { listingIdentity, sameListing, similarity, titleKey } from "./event-identity";
import { dedupeEvents, type EventRow } from "./events";
import { newDetails } from "./firecrawl.server";
import { importDateContext } from "./import-dates";
import { mergeDuplicates, runIngestion } from "./ingest.server";
import { miceSameEvent } from "./mice";
import { matchesSearch } from "./search";

const db = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: db }));
vi.mock("./provenance.server", () => ({ recordChecks: vi.fn() }));
vi.mock("./classify.server", () => ({
  classifyBatch: async (batch: unknown[]) => ({
    heuristic: false,
    classes: batch.map((_, index) => ({
      index,
      category: "AI",
      confidence: 1,
      normalized_title: "AI workshop",
      normalized_venue: "Singapore",
      tags: [],
      why_go: [],
      summary: "A workshop",
    })),
  }),
}));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const first = "新加坡人工智能技术交流会第一场";
const second = "新加坡人工智能技术交流会第二场";
const start = "2027-01-02T11:00:00+08:00";
const identity = (title: string, normalized_title = "", start_time = start) =>
  listingIdentity({ title, normalized_title, start_time });

describe("Singapore listing identity", () => {
  it("keeps similar Chinese titles distinct even with the same translated or stale key", () => {
    for (const alias of ["", "AI workshop", "2027"]) {
      expect(sameListing(identity(first, alias), identity(second, alias))).toBe(false);
      expect(sameListing(identity(first, alias), identity(alias))).toBe(false);
    }
    expect(sameListing(identity("创业分享会"), identity("创业分享会！"))).toBe(true);
    expect(
      sameListing(identity("投资峰会"), identity("投资峰会", "", "2027-01-03T11:00:00+08:00")),
    ).toBe(false);
    expect(sameListing(identity("AI：中文入门"), identity("AI：中文进阶"))).toBe(false);
    expect(titleKey("ＡＩ 新加坡")).toBe("ai 新加坡");
    expect(matchesSearch("第二场", [first])).toBe(false);
    expect(matchesSearch("第二场", [second])).toBe(true);
  });

  it("does not consider blank, symbol-only or empty legacy titles equal", () => {
    expect(similarity("", "")).toBe(0);
    expect(sameListing(identity("🚀", "Workshop"), identity("🎊", "Workshop"))).toBe(false);
    expect(sameListing(identity("  "), identity("!!!"))).toBe(false);
    const details = { start_time: start, venue_name: "Suntec" };
    expect(miceSameEvent({ ...details, title: "🔥" }, { ...details, title: "!" })).toBe(false);
    expect(miceSameEvent({ ...details, title: first }, { ...details, title: second })).toBe(false);
  });

  it("preserves existing sponsor, fuzzy and Singapore calendar-day matches", () => {
    expect(sameListing(identity("[SG] Tech Meetup"), identity("Tech Meetup"))).toBe(true);
    expect(
      sameListing(identity("Singapore Blockchain Forum"), identity("Singapore Blockchain Forums")),
    ).toBe(true);
    expect(sameListing(identity(first), identity(first, "", "2027-01-01T16:00:00Z"))).toBe(true);
    expect(sameListing(identity(first), identity(first, "", "2027-01-01T15:59:59Z"))).toBe(false);
  });

  it("shows both cards in the feed and analytics and hides only the actual duplicate", () => {
    const rows = [first, second, first + "！", "🚀", "🎊"].map(
      (title, index) =>
        ({
          id: String(index),
          title,
          start_time: start,
          city: "Singapore",
          primary_source: "luma",
          additional_links: {},
          source_url: "https://luma.com/" + index,
        }) as EventRow,
    );
    expect(dedupeEvents(rows).map((e) => e.id)).toEqual(["0", "1", "3", "4"]);
    expect(analyticsEvents(rows).map((e) => e.id)).toEqual(["0", "1", "3", "4"]);
  });
});

it("anchors tomorrow at Singapore midnight, leap day and New Year", () => {
  for (const [instant, today, tomorrow] of [
    ["2026-12-30T15:59:59Z", "2026-12-30", "2026-12-31"],
    ["2026-12-30T16:00:00Z", "2026-12-31", "2027-01-01"],
    ["2026-12-31T23:00:00Z", "2027-01-01", "2027-01-02"],
    ["2028-02-28T23:00:00Z", "2028-02-29", "2028-03-01"],
  ] as const) {
    const prompt = importDateContext(Date.parse(instant));
    expect(prompt).toContain(`Today is ${today} in Singapore`);
    expect(prompt).toContain(`Tomorrow is ${tomorrow}`);
  }
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-31T23:00:00Z"));
  const base = "https://example.org/events";
  const current = base + "/2027-conference";
  expect(newDetails([base + "/2026-conference", current], base, new Set())).toEqual([current]);
});

type SavedRow = {
  id: string;
  title: string;
  normalized_title: string;
  start_time: string;
  source_url: string;
  primary_source: string;
  additional_links: Record<string, string>;
};

// A local store for the two passes of the importer. No provider, scheduler or database calls.
function mockStore(rows: SavedRow[]) {
  const deleted: string[] = [];
  db.from.mockImplementation((table: string) => {
    let saved: SavedRow | undefined;
    const query = {
      insert: () => query,
      select: () => query,
      eq: () => query,
      lt: () => query,
      gte: () => query,
      order: () => query,
      or: () => query,
      is: () => query,
      limit: () => ({ data: [] }),
      single: () => ({ data: saved ?? { id: "run" } }),
      upsert: (row: SavedRow) => {
        saved = { ...row, id: String(rows.length), additional_links: {} };
        rows.push(saved);
        return query;
      },
      update: () => query,
      delete: () => ({
        eq: (_field: string, id: string) => {
          deleted.push(id);
          return { error: null };
        },
      }),
      then: (resolve: (value: object) => void) =>
        resolve({ data: table === "events" ? [...rows] : [] }),
    };
    return query;
  });
  return deleted;
}

it("runs both import passes at 07:00 SGT without losing either Chinese event", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-31T23:00:00Z"));
  vi.stubEnv("FIRECRAWL_DIRECT_API_KEY", "test-only");
  const rows: SavedRow[] = [];
  const deleted = mockStore(rows);
  const prompts: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init: RequestInit) => {
      prompts.push(JSON.parse(String(init.body)).formats[1].prompt);
      return Response.json({
        data: {
          json: {
            events: [first, second].map((title, i) => ({
              title,
              start_time: start,
              source_url: "https://www.eventbrite.sg/e/event-" + i,
              image_url: "https://example.org/event.jpg",
            })),
          },
        },
      });
    }),
  );
  const result = await runIngestion({ platforms: ["eventbrite"] });
  expect(result).toMatchObject({ eventbrite: { found: 2, kept: 2, merged: 0 } });
  expect(prompts).toHaveLength(4);
  for (const prompt of prompts) {
    expect(prompt).toContain("Today is 2027-01-01 in Singapore");
    expect(prompt).toContain("Tomorrow is 2027-01-02");
  }
  expect(rows.map((row) => row.normalized_title)).toEqual([first, second]);
  expect(deleted).toEqual([]);
  // Legacy rows may have empty stored keys. A genuine copy on another source still merges.
  rows.forEach((row) => {
    row.normalized_title = "";
  });
  rows.push({
    ...rows[0]!,
    id: "luma",
    source_url: "https://luma.com/test",
    primary_source: "luma",
  });
  expect(await mergeDuplicates()).toBe(1);
  expect(deleted).toEqual(["0"]);
  expect(rows[2]?.additional_links["eventbrite"]).toBe(rows[0]?.source_url);
});
