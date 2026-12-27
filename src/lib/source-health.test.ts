import { describe, expect, it } from "vitest";
import { MICE_SOURCES } from "./mice";
import { sourceHealth, type SourceRun } from "./source-health";
import { mergeChecks, type Verification } from "./provenance.server";
import { districtSummary } from "./district";

const now = Date.parse("2027-01-20T08:00:00Z");
const run = (status: string, seconds = 10, age = 1): SourceRun => {
  const t = now - 86400000 * age;
  return {
    status,
    source_url: MICE_SOURCES[0].url,
    started_at: new Date(t).toISOString(),
    finished_at: new Date(t + seconds * 1000).toISOString(),
    found: 1,
    kept: 1,
    merged: 0,
    error: null,
  };
};

describe("source health", () => {
  it("returns 16 rows, excludes skipped and queued checks, and keeps last success", () => {
    const rows = sourceHealth(
      [
        { ...run("skipped"), error: "no-queued-change" },
        run("ok", 5, 2),
        run("error", 15, 3),
        run("queued", 0, 4),
      ],
      now,
    );
    expect(rows).toHaveLength(16);
    expect(rows[0]).toMatchObject({
      rate: 0.5,
      total: 2,
      avg: 10000,
      p95: 15000,
      lastOk: run("ok", 5, 2).finished_at,
      reason: "No change queued",
    });
    expect(rows[1]).toMatchObject({ rate: null, p95: null, avg: null, lastOk: null });
  });
  it("uses nearest rank p95 and counts stale leases without inventing a duration", () => {
    const rows = sourceHealth(
      [
        ...Array.from({ length: 20 }, (_, i) => run("ok", i + 1, i + 2)),
        { ...run("running"), finished_at: null },
      ],
      now,
    );
    expect(rows[0]).toMatchObject({
      status: "timed out",
      total: 21,
      successes: 20,
      p95: 19000,
      avg: 10500,
    });
  });
  it("counts delayed cleanup as a failure without measuring idle weeks", () => {
    const rows = sourceHealth([run("ok", 10), run("error", 3031931, 50)], now);
    expect(rows[0]).toMatchObject({ rate: 0.5, avg: 10000, p95: 10000 });
  });
  it("keeps private errors out of the response", () => {
    const rows = sourceHealth([{ ...run("error"), error: "provider private-key-123 429" }], now);
    expect(JSON.stringify(rows)).not.toContain("private-key");
    expect(rows[0]?.reason).toMatch(/limited/);
  });
  it("displays the shared Suntec run on both rows without counting it twice", () => {
    const rows = sourceHealth([{ ...run("ok"), source_url: MICE_SOURCES[2].url }], now);
    expect(rows[3]).toMatchObject({ shared: true, rate: 1 });
    expect(rows.filter((r) => !r.shared).reduce((sum, r) => sum + r.kept, 0)).toBe(1);
  });
});
it("retains the latest confirmed method per event across partial checks", () => {
  const row: Verification = {
    id: "abc",
    at: "2026-12-28T00:00:00Z",
    url: "https://luma.com/test",
    method: "Official API",
  };
  const fresh: Verification = {
    ...row,
    at: "2027-01-01T00:00:00Z",
    method: "Alexandria Structured",
  };
  const other = { ...row, id: "def" };
  expect(mergeChecks([row, other], [fresh, row])).toEqual([fresh, other]);
});
it("counts filtered listings, deduplicates venues and reports their station hints", () => {
  const row = {
    cluster: "city_hall" as const,
    key: "suntec",
    e: { venue_name: "Suntec Singapore" },
  };
  expect(
    districtSummary("city_hall", [
      row,
      row,
      { ...row, key: "smu", e: { venue_name: "SMU" } },
      { ...row, cluster: "east" },
    ]),
  ).toMatchObject({ count: 3, venues: 2, stations: ["Bras Basah", "Promenade"], areaOnly: false });
  expect(districtSummary("east", [])).toMatchObject({ count: 0, areaOnly: true });
});
