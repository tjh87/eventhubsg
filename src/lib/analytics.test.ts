import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { analyticsPanels, crowdTier, filterTimeWindow, isActiveEvent, ticketAccess, timeSlot } from "./analytics";
import type { EventRow } from "./events";
const now = Date.parse("2026-10-17T00:21:00Z");
const event = (id: string, start_time: string, extra: Partial<EventRow> = {}): EventRow => ({
  id, start_time, end_time: null, title: id, category: "AI", city: "Singapore", primary_source: "luma", source_url: `https://luma.com/${id}`,
  summary: null, description: null, why_go: [], tags: [], venue_name: "SGInnovate", address: null, host_name: null, host_followers: null,
  host_event_count: null, additional_links: {}, is_approval_required: false, ticket_price: null, tickets_sold: null, tickets_remaining: null,
  rsvp_count: 50, confidence: null, created_at: new Date(now).toISOString(), updated_at: null, image_url: null, ...extra,
});
describe("Singapore analytics rules", () => {
  test("venue rankings include locations from all sources and retained dates", () => {
    const rows = [
      event("luma", "2026-10-01T10:00:00Z", { venue_name: " Shared Hall ", additional_links: { meetup: "https://meetup.com/merged" } }),
      event("meetup", "2026-10-20T10:00:00Z", { primary_source: "meetup", venue_name: null, address: "Shared Hall" }),
      event("eventbrite", "2026-10-21T10:00:00Z", { primary_source: "eventbrite", venue_name: "shared hall" }),
      event("address", "2026-10-21T10:00:00Z", { primary_source: "eventbrite", venue_name: "Singapore", address: "12 Science Park Drive" }),
      event("missing", "2026-10-21T10:00:00Z", { venue_name: null }),
    ];
    const venues = analyticsPanels(rows, now).top_venues;
    assert.equal(venues[0]?.value, 3);
    assert.deepEqual(venues[0]?.eventIds, ["luma", "meetup", "eventbrite"]);
    assert.equal(venues.find((v) => v.label === "12 Science Park Drive")?.value, 1);
    assert.equal(venues.some((v) => v.label === "Venue unannounced"), false);
  });
  test("missing end times use 2.5 hours and finished events are excluded", () => {
    assert.equal(isActiveEvent(event("a", "2026-10-16T22:00:00Z"), now), true);
    assert.equal(isActiveEvent(event("b", "2026-10-16T21:51:00Z"), now), false);
    assert.equal(isActiveEvent(event("c", "2026-10-16T22:00:00Z", { end_time: "2026-10-17T00:21:00Z" }), now), false);
  });
  test("all metadata keeps past rows while upcoming excludes them", () => {
    const rows = [event("past", "2026-10-01T10:00:00Z"), event("next", "2026-10-18T10:00:00Z")];
    assert.equal(filterTimeWindow(rows, "all", now).length, 2);
    assert.deepEqual(filterTimeWindow(rows, "upcoming", now).map((e) => e.id), ["next"]);
    assert.deepEqual(filterTimeWindow(rows, "past", now).map((e) => e.id), ["past"]);
  });
  test("expiry removes events from workspace inputs without changing analytics metadata", () => {
    const expires = Date.parse("2026-10-19T01:05:00Z");
    const rows = [
      event("ended", "2026-10-19T00:00:00Z", { end_time: "2026-10-19T01:05:00Z", description: "Retained full description", tags: ["AI"], venue_name: "SGInnovate", rsvp_count: 123 }),
      event("ongoing", "2026-10-19T00:00:00Z", { end_time: "2026-10-19T02:00:00Z" }),
      event("future", "2026-10-20T00:00:00Z"),
    ];
    assert.deepEqual(filterTimeWindow(rows, "upcoming", expires - 1).map((e) => e.id), ["ended", "ongoing", "future"]);
    assert.deepEqual(filterTimeWindow(rows, "upcoming", expires).map((e) => e.id), ["ongoing", "future"]);
    const archive = filterTimeWindow(rows, "all", expires);
    assert.equal(archive.length, 3);
    assert.equal(archive[0]?.description, "Retained full description");
    assert.deepEqual(archive[0]?.tags, ["AI"]);
    assert.equal(archive[0]?.venue_name, "SGInnovate");
    assert.equal(archive[0]?.rsvp_count, 123);
    assert.equal(analyticsPanels(archive, expires).domain_breakdown[0]?.value, 3);
  });
  test("7/14/30-day windows include only their future range", () => {
    const rows = [event("past", new Date(now - 1).toISOString()), ...[7, 14, 30, 31].map((n) => event(String(n), new Date(now + n * 86400_000).toISOString()))];
    assert.deepEqual(filterTimeWindow(rows, "7d", now).map((e) => e.id), ["7"]);
    assert.deepEqual(filterTimeWindow(rows, "14d", now).map((e) => e.id), ["7", "14"]);
    assert.deepEqual(filterTimeWindow(rows, "30d", now).map((e) => e.id), ["7", "14", "30"]);
  });
  test("time buckets respect exact SGT boundaries", () => {
    for (const [time, slot] of [["07:59", "early"], ["08:00", "morning"], ["12:00", "afternoon"], ["17:00", "evening"], ["20:30", "night"]]) {
      assert.equal(timeSlot(`2026-10-17T${time}:00+08:00`), slot);
    }
  });
  test("crowd boundaries are non-overlapping", () => {
    assert.deepEqual([49, 50, 99, 100, 199, 200].map(crowdTier), ["intimate", "medium", "medium", "large", "large", "mega"]);
  });
  test("unknown prices are not free; paid approval stays paid", () => {
    const access = (ticket_price: string | null, is_approval_required = false) => ticketAccess({ ticket_price, is_approval_required });
    assert.equal(access(null), "unknown"); assert.equal(access("Free"), "free"); assert.equal(access("$0", true), "approval");
    assert.equal(access("$35 SGD", true), "paid"); assert.equal(access(null, true), "approval_unknown");
  });
  test("SGT weekday and calendar weeks cross the UTC boundary correctly", () => {
    const rows = [event("sat", "2026-10-16T18:00:00Z"), event("mon", "2026-10-18T18:00:00Z")];
    const panels = analyticsPanels(rows, now);
    assert.equal(panels.peak_days.find((p) => p.label === "Saturday")?.value, 1);
    assert.equal(panels.weekly_momentum.find((p) => p.label === "Next week")?.value, 1);
    assert.equal(panels.domain_breakdown[0]?.secondaryValue, 100);
  });
});