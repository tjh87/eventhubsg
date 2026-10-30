import { test } from "node:test";
import { strict as assert } from "node:assert";
import { combineWorkspaceEvents, feedHasSource, feedMatchesWhen, isActiveFeedEvent, miceInWorkspace } from "./workspace-events";
import type { EventRow } from "./events";
import type { MiceEvent } from "./mice";
const now = Date.parse("2026-10-28T07:08:00Z");
const mice: MiceEvent = { id: "expo", title: "Tech Expo 2026", start_time: "2026-11-01T16:00:00Z", end_time: null, date_only: true, category: "Tech", venue_name: "Singapore EXPO", address: null, description: "Published details", image_url: null, source_url: "https://example.com/expo", source_links: [], ticket_price: null, created_at: "2026-10-20T00:00:00Z", updated_at: "2026-10-20T00:00:00Z" };
const main: EventRow = { id: "main", title: "Main event", start_time: "2026-10-29T01:00:00Z", end_time: null, category: "Tech", summary: null, description: null, why_go: [], tags: [], city: "Singapore", venue_name: null, address: null, host_name: null, host_followers: null, host_event_count: null, primary_source: "luma", source_url: "https://example.com/main", image_url: null, additional_links: {}, is_approval_required: false, ticket_price: null, tickets_sold: null, tickets_remaining: null, rsvp_count: 0, confidence: null, created_at: "2026-10-20T00:00:00Z", updated_at: null };
test("unified feed sorts main and MICE together, keeping only AI/Tech/Finance listings", () => {
  const rows = combineWorkspaceEvents([main], [mice], now);
  assert.deepEqual(rows.map((r) => r.id), ["main", "mice:expo"]);
  assert.equal(rows[1]?.category, "Tech");
  assert.equal(rows[1]?.date_only, true);
  assert.equal(rows[1]?.tickets_sold, null);
});
test("MICE listings outside AI, Tech and Finance never join the main feed", () => {
  const rows = combineWorkspaceEvents([main], [{ ...mice, category: null }], now);
  assert.deepEqual(rows.map((r) => r.id), ["main"]);
  assert.equal(miceInWorkspace({ category: null }), false);
  assert.equal(miceInWorkspace({ category: "AI" }), true);
});
test("a MICE listing matching a main event still marks it even when unclassified", () => {
  const original = { ...main, title: "Tech Expo", start_time: mice.start_time };
  const rows = combineWorkspaceEvents([original], [{ ...mice, title: "Tech Expo", category: null }], now);
  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.id, "main");
  assert.equal(feedHasSource(rows[0] as never, "mice"), true);
});
test("overlaps keep the main ID and both source memberships without changing stored timestamps", () => {
  const original = { ...main, title: "Tech Expo", start_time: mice.start_time };
  const rows = combineWorkspaceEvents([original], [mice], now);
  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.id, "main");
  const merged = rows[0];
  if (!merged) throw new Error("Missing merged event");
  assert.equal(feedHasSource(merged, "mice"), true);
  assert.equal(feedHasSource(merged, "luma"), true);
  assert.equal(merged.updated_at, null);
  assert.deepEqual(original.additional_links, {});
});
test("date-only MICE remains active through its Singapore day but is excluded by time filters", () => {
  const day = { ...mice, start_time: "2026-10-27T16:00:00Z" };
  const row = combineWorkspaceEvents([], [day], now)[0];
  if (!row) throw new Error("Date-only event incorrectly expired");
  assert.equal(isActiveFeedEvent(row, now), true);
  assert.equal(isActiveFeedEvent(row, Date.parse("2026-10-28T16:00:00Z")), false);
  assert.equal(feedMatchesWhen(row, { from: "2026-10-28", to: "2026-10-28", timeFrom: "", timeTo: "" }), true);
  assert.equal(feedMatchesWhen(row, { from: "", to: "", timeFrom: "06:00", timeTo: "11:59" }), false);
});
test("expired MICE is excluded without deleting source data", () => {
  const past = { ...mice, start_time: "2026-10-20T00:00:00Z" };
  assert.equal(combineWorkspaceEvents([main], [past], now).length, 1);
  assert.equal(past.id, "expo");
});