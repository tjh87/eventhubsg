import { strict as assert } from "node:assert";
import { test } from "node:test";
import { normalizeScraped } from "./ingest.server";

test("imports keep a published date and discard results from past years", () => {
  const upcoming = {
    title: "Singapore Engineering Meetup",
    start_time: "2026-12-10T18:00:00+08:00",
    end_time: "2026-12-10T20:00:00+08:00",
    source_url: "https://www.meetup.com/example/events/123/",
    location: "Singapore",
  };
  const rows = normalizeScraped(
    [upcoming, { ...upcoming, start_time: "2025-12-10T18:00:00+08:00" }],
    "meetup",
    "Singapore",
    Date.parse("2026-11-30T00:00:00Z"),
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.start_time, "2026-12-10T10:00:00.000Z");
  assert.equal(rows[0]?.end_time, "2026-12-10T12:00:00.000Z");
});
