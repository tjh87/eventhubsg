import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { analyticsEvents, analyticsPanels, audienceStats, eventFormat, eventVenue, eventVenueKey, eventVenueCluster, venueClusterPoints, venueCoverage, rawVenueLabel, filterAnalyticsDateRange, eventSources, filterAnalyticsScope, crowdTier, filterTimeWindow, isActiveEvent, ticketAccess, timeSlot } from "./analytics";
import type { EventRow } from "./events";
import { combineAnalyticsArchive } from "./analytics-archive";
import type { MiceEvent } from "./mice";
const now = Date.parse("2026-10-17T00:21:00Z");
const event = (id: string, start_time: string, extra: Partial<EventRow> = {}): EventRow => ({
  id, start_time, end_time: null, title: id, category: "AI", city: "Singapore", primary_source: "luma", source_url: `https://luma.com/${id}`,
  summary: null, description: null, why_go: [], tags: [], venue_name: "SGInnovate", address: null, host_name: null, host_followers: null,
  host_event_count: null, additional_links: {}, is_approval_required: false, ticket_price: null, tickets_sold: null, tickets_remaining: null,
  rsvp_count: 50, confidence: null, created_at: new Date(now).toISOString(), updated_at: null, image_url: null, ...extra,
});
describe("Singapore analytics rules", () => {
  test("One-North cluster includes LaunchPad, Fusionopolis, Biopolis and Lorong AI", () => {
    for (const venue_name of ["LaunchPad", "Fusionopolis", "Biopolis", "Lorong AI"]) assert.equal(eventVenueCluster(event("n", "2026-10-20T02:00:00Z", { venue_name })), "one_north");
  });
  test("Downtown cluster includes MBS, Raffles Place, Tanjong Pagar and WeWork", () => {
    for (const venue_name of ["MBS", "Raffles Place", "Tanjong Pagar", "WeWork"]) assert.equal(eventVenueCluster(event("n", "2026-10-20T02:00:00Z", { venue_name })), "downtown");
  });
  test("City Hall cluster includes Suntec, SMU and National Design Centre", () => {
    for (const venue_name of ["Suntec", "SMU", "National Design Centre"]) assert.equal(eventVenueCluster(event("n", "2026-10-20T02:00:00Z", { venue_name })), "city_hall");
  });
  test("Kent Ridge cluster includes NUS, Google Pasir Panjang and both Science Parks", () => {
    for (const venue_name of ["NUS", "Google Pasir Panjang", "Science Park 1", "Science Park 2", "Google Developer Space"]) assert.equal(eventVenueCluster(event("n", "2026-10-20T02:00:00Z", { venue_name })), "kent_ridge");
  });
  test("East cluster includes Singapore EXPO and Changi Business Park", () => {
    for (const venue_name of ["Singapore EXPO", "Changi Business Park"]) assert.equal(eventVenueCluster(event("n", "2026-10-20T02:00:00Z", { venue_name })), "east");
  });
  test("specific addresses override brand fallback; unmapped physical venues remain other", () => {
    assert.equal(eventVenueCluster(event("n", "2026-10-20T02:00:00Z", { venue_name: "WeWork", address: "One-North" })), "one_north");
    assert.equal(eventVenueCluster(event("n", "2026-10-20T02:00:00Z", { venue_name: "Neighbourhood Hall" })), "other");
    assert.equal(eventVenueCluster(event("n", "2026-10-20T02:00:00Z", { venue_name: "TBA" })), null);
    assert.equal(eventVenueCluster(event("n", "2026-10-20T02:00:00Z", { venue_name: "Zoom", address: "Suntec" })), null);
  });
  test("cluster drilldowns include all matching venues with shared source/category/date scope", () => {
    const rows = [event("first", "2026-10-20T02:00:00Z", { venue_name: "Fusionopolis" }), event("second", "2026-10-20T02:00:00Z", { venue_name: "Biopolis", additional_links: { meetup: "https://meetup.com/e" } }), event("third", "2026-10-20T02:00:00Z", { venue_name: "Lorong AI", category: "Finance" }), event("outside", "2026-10-20T02:00:00Z", { venue_name: "Suntec" })];
    const points = venueClusterPoints(rows);
    assert.deepEqual(points.find((p) => p.id === "one_north")?.eventIds, ["first", "second", "third"]);
    assert.equal(points.find((p) => p.id === "one_north")?.percentage, 75);
    assert.deepEqual(filterAnalyticsScope(rows, { window: "all", now, cluster: "one_north", category: "AI", source: "meetup" }).map((e) => e.id), ["second"]);
    assert.equal(venueClusterPoints(filterAnalyticsDateRange(rows, { from: "2026-10-21", to: "2026-10-21" })).reduce((sum, p) => sum + p.value, 0), 0);
  });
  test("multi-select scope ORs within a dimension and ANDs across dimensions", () => {
    const rows = [
      event("ai-luma", "2026-10-20T02:00:00Z", { category: "AI" }),
      event("tech-meetup", "2026-10-20T02:00:00Z", { category: "Tech", additional_links: { meetup: "https://meetup.com/e" } }),
      { ...event("fin-mice", "2026-10-20T02:00:00Z", { category: "Finance" }), primary_source: "mice" as const },
      event("ai-meetup", "2026-10-20T02:00:00Z", { category: "AI", additional_links: { meetup: "https://meetup.com/e2" } }),
    ];
    assert.deepEqual(filterAnalyticsScope(rows, { window: "all", now, category: ["AI", "Tech"] }).map((e) => e.id), ["ai-luma", "tech-meetup", "ai-meetup"]);
    assert.deepEqual(filterAnalyticsScope(rows, { window: "all", now, category: ["AI", "Tech"], source: ["meetup", "mice"] }).map((e) => e.id), ["tech-meetup", "ai-meetup"]);
    assert.deepEqual(filterAnalyticsScope(rows, { window: "all", now, cluster: ["one_north", "city_hall"], venue: ["fusionopolis"] }).map((e) => e.id), []);
    assert.deepEqual(filterAnalyticsScope(rows, { window: "all", now, category: [] }).length, 4);
  });
  test("venue labels strip trailing Singapore and postcode redundancy", () => {
    for (const venue_name of ["Shared Hall, Singapore", "Shared Hall, Singapore 123456", "Shared Hall, Singapore, Singapore 123456", "Shared Hall, 123456"]) assert.equal(eventVenue(event("clean", "2026-10-20T02:00:00Z", { venue_name })), "Shared Hall");
  });
  test("Google Developer Space variants have one venue identity and retain raw addresses", () => {
    const row = event("google", "2026-10-20T02:00:00Z", { venue_name: "Google Developer Space, 80 Pasir Panjang Rd, Singapore 117372", address: "80 Pasir Panjang Rd, Singapore 117372" });
    assert.equal(eventVenue(row), "Google Developer Space");
    assert.equal(eventVenueKey(row), "google developer space");
    assert.equal(row.address, "80 Pasir Panjang Rd, Singapore 117372");
    assert.ok(rawVenueLabel(row).includes("80 Pasir Panjang Rd, Singapore 117372"));
    assert.ok(analyticsPanels([row], now).top_venues[0]?.tooltip?.includes(row.address ?? "missing"));
  });
  test("Lorong AI One-North variants collapse to their canonical location", () => {
    for (const venue_name of ["Lorong AI @ One-North, Singapore", "Lorong AI (One-North)"]) assert.equal(eventVenue(event("lorong", "2026-10-20T02:00:00Z", { venue_name })), "Lorong AI (One-North)");
  });
  test("AWS Capital Square variants collapse without merging other AWS offices", () => {
    assert.equal(eventVenue(event("aws", "2026-10-20T02:00:00Z", { venue_name: "AWS Singapore / Capital Square, Singapore" })), "AWS Office (Capital Square)");
    assert.equal(eventVenue(event("other", "2026-10-20T02:00:00Z", { venue_name: "AWS Office (Other Building)" })), "AWS Office (Other Building)");
  });
  test("venue shares use every announced physical event, including venues below the top six", () => {
    const rows = Array.from({ length: 8 }, (_, i) => event(String(i), "2026-10-20T02:00:00Z", { venue_name: `Hall ${i}` }));
    rows.push(event("tba", rows[0]?.start_time ?? "", { venue_name: "TBA" }), event("online", "2026-10-20T02:00:00Z", { venue_name: "Online" }));
    const points = analyticsPanels(rows, now).top_venues;
    assert.equal(points.length, 6);
    assert.equal(points[0]?.percentage, 12.5);
    assert.equal(points.reduce((n, p) => n + p.percentage, 0), 75);
  });
  test("coverage excludes online-only events and keeps private/TBA missing venues drillable", () => {
    const rows = [event("physical", "2026-10-20T02:00:00Z"), event("hybrid", "2026-10-20T02:00:00Z", { tags: ["hybrid"] }), ...[null, "Venue unannounced", "TBD", "TBA", "Private venue"].map((venue_name, i) => event(`missing${i}`, "2026-10-20T02:00:00Z", { venue_name })), event("online", "2026-10-20T02:00:00Z", { venue_name: "Zoom" })];
    const coverage = venueCoverage(rows);
    assert.equal(coverage.total, 7);
    assert.equal(coverage.announced, 2);
    assert.equal(coverage.percentage, 2 / 7 * 100);
    assert.equal(coverage.unannounced.percentage, 5 / 7 * 100);
    assert.deepEqual(coverage.unannounced.eventIds, ["missing0", "missing1", "missing2", "missing3", "missing4"]);
    assert.equal(analyticsPanels(rows, now).top_venues.length, 1);
  });
  test("coverage and unannounced drilldown respect inclusive Singapore panel dates", () => {
    const rows = [event("before", "2026-10-19T15:59:59Z", { venue_name: "TBA" }), event("inside", "2026-10-19T16:00:00Z", { venue_name: "TBA" }), event("after", "2026-10-20T16:00:00Z", { venue_name: "TBA" })];
    const coverage = venueCoverage(filterAnalyticsDateRange(rows, { from: "2026-10-20", to: "2026-10-20" }));
    assert.equal(coverage.total, 1);
    assert.deepEqual(coverage.unannounced.eventIds, ["inside"]);
    assert.equal(venueCoverage([]).percentage, 0);
  });
  test("online location markers identify virtual attendance rather than physical venues", () => {
    for (const venue_name of ["Online event", "Virtual", "Zoom", "Google Meet", "Livestream", "https://meet.google.com/abc-def-ghi"]) {
      const row = event("virtual", "2026-10-20T02:00:00Z", { venue_name, address: "12 Science Park Drive" });
      assert.equal(eventFormat(row), "online");
      assert.equal(eventVenueKey(row), null);
    }
  });
  test("format buckets count in-person, online and hybrid once with truthful percentages", () => {
    const rows = [event("physical", "2026-10-20T02:00:00Z"), event("online", "2026-10-20T02:00:00Z", { venue_name: "Google Meet" }), event("hybrid", "2026-10-20T02:00:00Z", { tags: ["Hybrid"] }), event("unknown", "2026-10-20T02:00:00Z", { venue_name: "Singapore" })];
    assert.deepEqual(analyticsPanels(rows, now).event_format.map((p) => [p.id, p.value, p.percentage]), [["in-person", 1, 25], ["online", 1, 25], ["hybrid", 1, 25], ["unknown", 1, 25]]);
  });
  test("venue drilldowns exclude online-only rows at the same physical address", () => {
    const rows = [event("physical", "2026-10-20T02:00:00Z"), event("online", "2026-10-20T02:00:00Z", { tags: ["Virtual"] }), event("hybrid", "2026-10-20T02:00:00Z", { description: "Join in-person or online." }), event("generic", "2026-10-20T02:00:00Z", { venue_name: "Singapore" })];
    assert.deepEqual(analyticsPanels(rows, now).top_venues[0]?.eventIds, ["physical", "hybrid"]);
    assert.deepEqual(filterAnalyticsScope(rows, { window: "all", now, venue: "sginnovate" }).map((e) => e.id), ["physical", "hybrid"]);
  });
  test("incidental virtual topics do not override physical venues or invent unknown formats", () => {
    assert.equal(eventFormat(event("topic", "2026-10-20T02:00:00Z", { description: "Discuss virtual reality and Zoom product design." })), "in-person");
    assert.equal(eventFormat(event("missing", "2026-10-20T02:00:00Z", { venue_name: null })), "unknown");
    assert.equal(eventFormat(event("remote", "2026-10-20T02:00:00Z", { venue_name: null, description: "This event is held online." })), "online");
  });
  const allSources = () => [
    event("archived", "2026-10-01T10:00:00Z", { category: "Tech", rsvp_count: 49, ticket_price: "Free" }),
    event("meetup-future", "2026-10-20T02:00:00Z", { primary_source: "meetup", category: "Finance", rsvp_count: 100, ticket_price: "$25" }),
    event("eventbrite-future", "2026-10-21T13:00:00Z", { primary_source: "eventbrite", category: "AI", rsvp_count: 0 }),
  ];
  test("platform buckets include merged links exactly once and source filters find them", () => {
    const row = event("merged", "2026-10-20T02:00:00Z", { additional_links: { meetup: "https://meetup.com/e", eventbrite: "https://eventbrite.com/e" } });
    const rows = [...allSources(), row];
    const points = analyticsPanels(rows, now).source_platforms;
    assert.equal(points.reduce((sum, p) => sum + p.value, 0), 4);
    assert.deepEqual(points.find((p) => p.id === "luma+meetup+eventbrite")?.eventIds, ["merged"]);
    assert.deepEqual(filterAnalyticsScope(rows, { window: "all", now, source: "meetup" }).map((e) => e.id), ["meetup-future", "merged"]);
  });
  test("all-source category totals retain history and count each event once", () => {
    const points = analyticsPanels(allSources(), now).domain_breakdown;
    assert.deepEqual(points.map((p) => p.value), [1, 1, 1]);
    assert.deepEqual(points.find((p) => p.id === "Tech")?.eventIds, ["archived"]);
  });
  test("all-source networking buckets use Singapore starts and retain history", () => {
    const points = analyticsPanels(allSources(), now).time_slots;
    assert.deepEqual(points.map((p) => p.value), [1, 0, 1, 1, 0]);
    assert.deepEqual(points.find((p) => p.id === "evening")?.eventIds, ["archived"]);
  });
  test("all-source weekday buckets use Singapore dates and retained history", () => {
    const points = analyticsPanels(allSources(), now).peak_days;
    assert.equal(points.find((p) => p.label === "Thursday")?.value, 1);
    assert.equal(points.find((p) => p.label === "Tuesday")?.value, 1);
    assert.equal(points.find((p) => p.label === "Wednesday")?.value, 1);
  });
  test("all-source access buckets distinguish published prices from unknown", () => {
    const points = analyticsPanels(allSources(), now).ticket_access;
    for (const id of ["free", "paid", "unknown"]) assert.equal(points.find((p) => p.id === id)?.value, 1);
  });
  test("all-source crowd buckets do not interpret legacy missing zeroes as intimate", () => {
    const points = analyticsPanels(allSources(), now).crowd_tiers;
    for (const id of ["intimate", "large", "unknown"]) assert.equal(points.find((p) => p.id === id)?.value, 1);
    assert.deepEqual(audienceStats(allSources()), { total: 149, reported: 2, average: 74.5 });
    assert.equal(audienceStats([event("missing", "2026-10-20T02:00:00Z", { rsvp_count: 0 })]).average, null);
  });
  test("momentum includes every source but only future starts", () => {
    const points = analyticsPanels(allSources(), now).weekly_momentum;
    assert.deepEqual(points.map((p) => p.value), [0, 2, 0, 0]);
    assert.deepEqual(points[1]?.eventIds, ["meetup-future", "eventbrite-future"]);
  });
  test("archive canonicalization preserves links and published missing fields without adding overlapping RSVPs", () => {
    const first = event("first", "2026-10-20T02:00:00Z", { title: "Same Event", venue_name: null, rsvp_count: 0 });
    const second = event("second", first.start_time, { title: first.title, primary_source: "meetup", venue_name: "Shared Hall", rsvp_count: 100, ticket_price: "$25" });
    const rows = analyticsEvents([first, second, second, event("outside", first.start_time, { city: "London" })]);
    assert.equal(rows.length, 1);
    const merged = rows[0];
    assert.ok(merged);
    assert.deepEqual(eventSources(merged), ["luma", "meetup"]);
    assert.equal(merged.venue_name, "Shared Hall");
    assert.equal(merged.ticket_price, "$25");
    assert.equal(audienceStats(rows).total, 100);
    assert.equal(first.venue_name, null);
    const panels = analyticsPanels(rows, now);
    for (const points of Object.values(panels)) assert.equal(points.reduce((sum, p) => sum + p.value, 0), 1);
  });
  test("every chart drilldown matches its count and available RSVP total", () => {
    for (const points of Object.values(analyticsPanels(allSources(), now))) {
      for (const point of points) {
        const rows = allSources().filter((e) => point.eventIds.includes(e.id));
        assert.equal(rows.length, point.value);
        assert.equal(audienceStats(rows).total, point.secondaryValue);
      }
    }
  });
  test("unknown starts stay in the archive without being labeled night or past", () => {
    const row = event("undated", "invalid");
    assert.equal(filterTimeWindow([row], "all", now).length, 1);
    assert.equal(filterTimeWindow([row], "past", now).length, 0);
    assert.equal(timeSlot(row.start_time), "unknown");
    assert.equal(analyticsPanels([row], now).time_slots.find((p) => p.id === "unknown")?.value, 1);
  });
  test("price text dates and limits are not ticket prices", () => {
    const access = (ticket_price: string) => ticketAccess({ ticket_price, is_approval_required: false });
    assert.equal(access("Free until 2026"), "free");
    assert.equal(access("Limited to 50 guests"), "unknown");
    assert.equal(access("SGD 1,000"), "paid");
    assert.equal(access("Free / SGD 35"), "paid");
  });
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
});test("month and week buckets use Singapore calendar boundaries", () => {
  const rows = [
    event("sat-night", "2026-10-31T16:30:00Z"),
    event("sun-morning", "2026-11-01T01:00:00Z"),
    event("sun-late", "2026-11-01T15:59:59Z"),
  ];
  const panels = analyticsPanels(rows, Date.parse("2026-10-24T00:00:00Z"));
  assert.deepEqual(panels.by_month.map((p) => [p.id, p.value]), [["2026-11", 3]]);
  assert.deepEqual(panels.by_week.map((p) => [p.id, p.value]), [["2026-10-26", 3]]);
});

const miceEvent = (id: string, extra: Partial<MiceEvent> = {}): MiceEvent => ({
  id, title: `Tech Expo ${id}`, start_time: "2026-10-19T16:00:00Z", end_time: null,
  date_only: true, category: "Tech", venue_name: "Singapore EXPO", address: null,
  description: null, image_url: null, source_url: `https://example.com/${id}`, source_links: [],
  ticket_price: null, created_at: "2026-10-01T00:00:00Z", updated_at: "2026-10-01T00:00:00Z", ...extra,
});
test("MICE contributes to all analytics dimensions without fabricated audience or times", () => {
  const rows = combineAnalyticsArchive([], [miceEvent("future"), miceEvent("past", { start_time: "2026-09-01T16:00:00Z", category: null })]);
  const panels = analyticsPanels(rows, now);
  for (const id of ["source_platforms", "domain_breakdown", "time_slots", "peak_days", "ticket_access", "top_venues", "event_format", "crowd_tiers", "by_month", "by_week"] as const) {
    assert.equal(panels[id].reduce((sum, p) => sum + p.value, 0), 2, id);
  }
  assert.equal(panels.weekly_momentum.reduce((sum, p) => sum + p.value, 0), 1);
  assert.equal(panels.time_slots.find((p) => p.id === "early")?.value, 0);
  assert.equal(panels.time_slots.find((p) => p.id === "unknown")?.value, 2);
  assert.equal(panels.crowd_tiers.find((p) => p.id === "unknown")?.value, 2);
  assert.deepEqual(audienceStats(rows), { total: 0, reported: 0, average: null });
  assert.equal(filterAnalyticsScope(rows, { window: "all", now, source: "mice", category: "Other" }).length, 1);
});
test("MICE counts toward physical venue coverage and cluster drilldowns", () => {
  const rows = combineAnalyticsArchive([event("private", "2026-10-20T01:00:00Z", { venue_name: "TBA" })], [miceEvent("expo"), miceEvent("sands", { venue_name: "Sands Expo & Convention Centre" }), miceEvent("suntec", { venue_name: "Suntec Singapore" })]);
  const coverage = venueCoverage(rows);
  assert.equal(coverage.total, 4);
  assert.equal(coverage.announced, 3);
  assert.equal(coverage.percentage, 75);
  assert.equal(coverage.unannounced.percentage, 25);
  assert.ok(Math.abs((analyticsPanels(rows, now).top_venues[0]?.percentage ?? 0) - 100 / 3) < 1e-10);
  const clusters = venueClusterPoints(rows);
  for (const id of ["east", "downtown", "city_hall"]) assert.equal(clusters.find((p) => p.id === id)?.value, 1);
  assert.deepEqual(filterAnalyticsScope(rows, { window: "all", now, cluster: "east" }).map((e) => e.id), ["mice:expo"]);
});
test("main and MICE overlaps count once and keep main IDs and both source memberships", () => {
  const main = event("main", "2026-10-20T02:00:00Z", { title: "Tech Expo overlap", venue_name: null });
  const rows = combineAnalyticsArchive([main], [miceEvent("overlap", { title: "Tech Expo overlap 2026" })]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.id, "main");
  assert.deepEqual(eventSources(rows[0] ?? main), ["luma", "mice"]);
  assert.equal(venueCoverage(rows).announced, 1);
  assert.deepEqual(analyticsPanels(rows, now).source_platforms.find((p) => p.id === "luma+mice")?.eventIds, ["main"]);
  assert.equal(rows[0]?.date_only, false);
  assert.equal(main.venue_name, null);
});
test("date-only MICE remains upcoming through the Singapore day without excluding history", () => {
  const rows = combineAnalyticsArchive([], [miceEvent("day")]);
  assert.equal(filterTimeWindow(rows, "upcoming", Date.parse("2026-10-20T15:59:59Z")).length, 1);
  assert.equal(filterTimeWindow(rows, "past", Date.parse("2026-10-20T16:00:00Z")).length, 1);
  assert.equal(filterTimeWindow(rows, "all", Date.parse("2026-10-20T16:00:00Z")).length, 1);
  assert.equal(filterAnalyticsDateRange(rows, { from: "2026-10-20", to: "2026-10-20" }).length, 1);
});
