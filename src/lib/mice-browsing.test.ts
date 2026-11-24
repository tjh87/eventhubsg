import { test } from "node:test";
import { strict as assert } from "node:assert";
import { EMPTY_MICE_WHEN, filterMiceEvents, singaporeParts, weekendOffsets } from "./mice-browsing";
import type { MiceEvent } from "./mice";
const now = Date.parse("2026-10-28T06:00:00Z");
const base: MiceEvent = { id: "1", title: "Tech Expo", start_time: "2026-10-29T01:00:00Z", end_time: null, date_only: false, category: "Tech", venue_name: "Singapore EXPO", address: null, description: null, image_url: null, source_url: "https://example.com/expo", source_links: [], ticket_price: null, created_at: "2026-10-20T00:00:00Z", updated_at: "2026-10-20T00:00:00Z" };
const filters = { query: "", categories: new Set(["AI", "Tech", "Finance"]), venues: new Set<string>(), when: EMPTY_MICE_WHEN };
test("MICE defaults include AI/Tech/Finance; clearing categories includes unrelated industries", () => {
  const other = { ...base, id: "2", category: null };
  assert.deepEqual(filterMiceEvents([base, other], filters, now).map((e) => e.id), ["1"]);
  assert.equal(filterMiceEvents([base, other], { ...filters, categories: new Set() }, now).length, 2);
});
test("MICE category, venue, search and Singapore date filters combine", () => {
  const other = { ...base, id: "2", venue_name: "Suntec Singapore" };
  assert.deepEqual(filterMiceEvents([other, base], { ...filters, query: "tech", venues: new Set(["Singapore EXPO"]), when: { ...EMPTY_MICE_WHEN, from: "2026-10-29", to: "2026-10-29" } }, now).map((e) => e.id), ["1"]);
  assert.equal(filterMiceEvents([base], { ...filters, when: { ...EMPTY_MICE_WHEN, to: "2026-10-28" } }, now).length, 0);
  assert.equal(singaporeParts("2026-10-28T16:30:00Z").date, "2026-10-29");
});
test("MICE time filters never invent a time for date-only events", () => {
  const dateOnly = { ...base, id: "2", date_only: true };
  const morning = { ...filters, when: { ...EMPTY_MICE_WHEN, timeFrom: "06:00", timeTo: "11:59" } };
  assert.deepEqual(filterMiceEvents([base, dateOnly], morning, now).map((e) => e.id), ["1"]);
  assert.equal(filterMiceEvents([base, dateOnly], filters, now).length, 2);
});
test("MICE browsing is earliest first and excludes expired entries without altering records", () => {
  const later = { ...base, id: "2", start_time: "2026-11-01T01:00:00Z" };
  const expired = { ...base, id: "3", start_time: "2026-10-20T01:00:00Z" };
  const rows = [later, expired, base];
  assert.deepEqual(filterMiceEvents(rows, filters, now).map((e) => e.id), ["1", "2"]);
  assert.equal(rows.length, 3);
});
test("MICE browsing retains the venue-activity exclusion", () => {
  assert.equal(filterMiceEvents([{ ...base, title: "KpopX Fitness & Piloxing (October)" }], { ...filters, categories: new Set() }, now).length, 0);
});test("singaporeParts buckets late-night UTC starts onto the next Singapore day", () => {
  assert.equal(singaporeParts("2026-10-31T16:30:00Z").date, "2026-11-01");
  assert.equal(singaporeParts("2026-10-31T15:30:00Z").date, "2026-10-31");
});
test("next weekend always covers the coming Saturday and Sunday, even when picked on a Sunday", () => {
  assert.deepEqual(weekendOffsets(6, 7), [6, 7]); // Sunday → next Sat+Sun
  assert.deepEqual(weekendOffsets(5, 7), [7, 8]); // Saturday → next Sat+Sun
  assert.deepEqual(weekendOffsets(2, 7), [10, 11]); // Wednesday → next Sat+Sun
  assert.deepEqual(weekendOffsets(6, 0), [0, 0]); // this weekend on Sunday → today
  assert.deepEqual(weekendOffsets(2, 0), [3, 4]); // this weekend from Wednesday
});
