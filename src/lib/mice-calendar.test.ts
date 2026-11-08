import { test } from "node:test";
import { strict as assert } from "node:assert";
import { calendarWeekStart, groupBySingaporeDay, miceCalendarGroups } from "./mice-calendar";
import type { MiceEvent } from "./mice";

const base: MiceEvent = { id: "expo", title: "Tech Expo", start_time: "2026-10-28T16:30:00Z", end_time: null, date_only: false, category: "Tech", venue_name: "Singapore EXPO", address: null, description: null, image_url: null, source_url: "https://example.com", source_links: [], ticket_price: null, created_at: "2026-10-20T00:00:00Z", updated_at: "2026-10-20T00:00:00Z" };
test("MICE calendar uses Singapore month boundaries and Monday weeks", () => {
  assert.equal(calendarWeekStart("2026-11-01"), "2026-10-26");
  const november = { ...base, id: "nov", start_time: "2026-10-31T16:30:00Z" };
  const groups = miceCalendarGroups([base, november], "2026-11-01", "2026-11-30");
  assert.deepEqual(groups.map((g) => g.week), ["2026-10-26"]);
  assert.deepEqual(groups[0]?.clusters[0]?.events.map((e) => e.id), ["nov"]);
});
test("MICE calendar groups EXPO, Sands and Suntec into the correct districts", () => {
  const rows = [base, { ...base, id: "sands", venue_name: "Sands Expo" }, { ...base, id: "suntec", venue_name: "Suntec Singapore" }];
  const groups = miceCalendarGroups(rows, "2026-10-01", "2026-10-31");
  assert.deepEqual(groups[0]?.clusters.map((c) => [c.id, c.events[0]?.id]), [["downtown", "sands"], ["city_hall", "suntec"], ["east", "expo"]]);
});
test("MICE calendar date drilldown retains chronology and unknown locations", () => {
  const earlier = { ...base, id: "early", start_time: "2026-10-28T16:00:00Z", date_only: true, venue_name: "TBA" };
  const excluded = { ...base, id: "later", start_time: "2026-10-30T01:00:00Z" };
  const groups = miceCalendarGroups([excluded, base, earlier], "2026-10-01", "2026-10-31", "2026-10-29");
  assert.deepEqual(groups.flatMap((w) => w.clusters.flatMap((c) => c.events.map((e) => e.id))), ["expo", "early"]);
  assert.equal(groups[0]?.clusters[1]?.id, "other");
  assert.equal(earlier.date_only, true);
});
test("day buckets follow Singapore time so any source lands on the same grid cell", () => {
  const rows = [
    { start_time: "2026-10-31T16:30:00Z" }, // 00:30 SGT on 1 Nov
    { start_time: "2026-11-01T02:00:00Z" }, // 10:00 SGT on 1 Nov
    { start_time: "2026-10-31T15:30:00Z" }, // 23:30 SGT on 31 Oct
  ];
  const groups = groupBySingaporeDay(rows);
  assert.deepEqual([...groups.keys()].sort(), ["2026-10-31", "2026-11-01"]);
  assert.equal(groups.get("2026-11-01")?.length, 2);
  assert.equal(groups.get("2026-10-31")?.length, 1);
});