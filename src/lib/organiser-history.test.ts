import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { organiserHistory, organiserKey, seriesTitleKey } from "./organiser-history";
import type { AnalyticsEvent } from "./analytics";

const now = Date.parse("2026-11-18T05:31:00Z");
const event = (id: string, extra: Partial<AnalyticsEvent> = {}): AnalyticsEvent => ({
  id, title: "Developer Meetup #12", start_time: "2026-11-01T10:00:00Z", end_time: null, city: "Singapore", category: "Tech", host_name: "Junior Developers Singapore", venue_name: "Suntec", address: null,
  primary_source: "meetup", source_url: `https://meetup.com/${id}`, additional_links: {}, rsvp_count: 0, description: null, summary: null, why_go: [], tags: [], host_followers: null, host_event_count: null, image_url: null, confidence: null, ticket_price: null, tickets_sold: null, tickets_remaining: null, is_approval_required: false, created_at: "2026-10-01T00:00:00Z", updated_at: null, ...extra,
});
const current = event("current", { title: "Monthly Developer Meetup #14", start_time: "2026-11-25T10:00:00Z" });
describe("Organiser history and series", () => {
  test("past count excludes ongoing, future, invalid and non-Singapore rows and dedupes sources", () => {
    const rows = [event("past"), event("duplicate", { primary_source: "luma" }), current, event("ongoing", { start_time: "2026-11-18T04:00:00Z", end_time: "2026-11-18T08:00:00Z" }), event("invalid", { start_time: "invalid" }), event("abroad", { city: "Tokyo" })];
    assert.equal(organiserHistory(current, rows, now).history.length, 1);
  });
  test("reported RSVP average excludes unknown zero counts and does not use ticket sales", () => {
    const result = organiserHistory(current, [event("one", { rsvp_count: 20 }), event("two", { start_time: "2026-11-02T10:00:00Z", rsvp_count: 40 }), event("unknown", { start_time: "2026-11-03T10:00:00Z", tickets_sold: 500 })], now);
    assert.equal(result.audience.average, 30); assert.equal(result.audience.reported, 2); assert.equal(result.history.length, 3);
    assert.equal(organiserHistory(current, [event("unknown")], now).audience.average, null);
  });
  test("#12, monthly and date suffixes group by the same host and venue into past editions", () => {
    const rows = [event("12"), event("13", { title: "Monthly Developer Meetup #13", start_time: "2026-11-02T10:00:00Z" }), event("wrongHost", { host_name: "Another organiser" }), event("wrongVenue", { venue_name: "Singapore EXPO" }), event("unrelated", { title: "Security Workshop" })];
    assert.deepEqual(organiserHistory(current, rows, now).editions.map((row) => row.id), ["13", "12"]);
    assert.equal(seriesTitleKey("AWS User Group Meetup November 2026"), seriesTitleKey("AWS User Group Meetup October 2026"));
  });
  test("repeat rate is past events in repeated series divided by all host past events", () => {
    const rows = [event("12"), event("13", { title: "Developer Meetup #13", start_time: "2026-11-02T10:00:00Z" }), event("single", { title: "Security Workshop" }), event("single2", { title: "Cloud Bootcamp" })];
    assert.equal(organiserHistory(current, rows, now).repeatRate, 50);
    assert.equal(organiserHistory(current, [], now).repeatRate, null);
  });
  test("unknown organiser, promoted placeholders and unannounced venues never create a series", () => {
    assert.equal(organiserKey("Promoted"), null);
    assert.equal(organiserHistory({ ...current, host_name: null }, [event("12", { host_name: null })], now).editions.length, 0);
    assert.equal(organiserHistory({ ...current, venue_name: "TBA" }, [event("12", { venue_name: "TBA" })], now).editions.length, 0);
    assert.equal(organiserHistory({ ...current, host_name: "Promoted" }, [event("12", { host_name: "Promoted" })], now).history.length, 0);
  });
  test("date-only history waits until its day has ended and only earlier editions are listed", () => {
    const rows = [event("today", { date_only: true, start_time: "2026-11-17T16:00:00Z" }), event("past", { date_only: true, start_time: "2026-11-16T16:00:00Z" })];
    assert.deepEqual(organiserHistory(current, rows, now).history.map((row) => row.id), ["past"]);
    assert.equal(organiserHistory({ ...current, start_time: "2026-11-15T00:00:00Z" }, rows, now).editions.length, 0);
  });
});