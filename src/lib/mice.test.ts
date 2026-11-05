import { test } from "node:test";
import { strict as assert } from "node:assert";
import { MICE_SOURCES, isMiceTitle, miceActive, miceCategory, miceIdentity, miceSameEvent, miceStartingSoon, normalizeMiceEvents } from "./mice";
const now = Date.parse("2026-10-22T00:05:00Z");
const source = "https://www.singaporeexpo.com.sg/what-s-on/events-expo";
const raw = { title: "Trade Expo", start_time: "2026-10-23", end_time: null, venue_name: "Singapore EXPO", source_url: "https://www.singaporeexpo.com.sg/events/trade-expo", is_mice: true };
test("all sixteen requested venue and directory sources are covered", () => {
  assert.equal(MICE_SOURCES.length, 16);
  assert.equal(new Set(MICE_SOURCES.map((s) => s.url)).size, 16);
  assert.equal(MICE_SOURCES.find((s) => s.id === "suntec-2")?.url, "https://www.sunteccity.com.sg/events/2");
});
test("MICE imports reject past dates rather than inventing a future year", () => {
  assert.equal(normalizeMiceEvents([{ ...raw, start_time: "2025-10-23" }], source, now).length, 0);
  assert.equal(normalizeMiceEvents([raw], source, now)[0]?.start_time, "2026-10-22T16:00:00.000Z");
});
test("only Singapore convention events with published date and detail URL are accepted", () => {
  for (const changed of [{ venue_name: "London ExCeL" }, { is_mice: false }, { start_time: "October 23" }, { source_url: "javascript:alert(1)" }]) {
    assert.equal(normalizeMiceEvents([{ ...raw, ...changed }], source, now).length, 0);
  }
});
test("date-only listings do not invent event times or ticket prices and remain active through their Singapore day", () => {
  const event = normalizeMiceEvents([raw], source, now)[0]; assert.ok(event);
  assert.equal(event.date_only, true); assert.equal(event.end_time, null); assert.equal(event.ticket_price, null);
  assert.equal(miceActive(event, Date.parse("2026-10-23T15:59:59Z")), true);
  assert.equal(miceActive(event, Date.parse("2026-10-23T16:00:00Z")), false);
});
test("same convention on multiple sources has one venue-and-date identity", () => {
  const a = normalizeMiceEvents([raw], source, now)[0];
  const b = normalizeMiceEvents([{ ...raw, title: "Trade Expo!", source_url: "https://10times.com/trade-expo" }], "https://10times.com", now)[0];
  assert.ok(a); assert.ok(b); assert.equal(miceIdentity(a), miceIdentity(b));
});
test("year and acronym title variants of the same convention merge, unrelated titles do not", () => {
  const a = normalizeMiceEvents([raw], source, now)[0]; assert.ok(a);
  const yearVariant = { ...a, title: "Trade Expo 2026" };
  const acronym = { ...a, title: "ACES - Asia Clean Energy Summit 2026" };
  const acronymBase = { ...a, title: "Asia Clean Energy Summit" };
  const otherVenue = { ...acronymBase, venue_name: "Suntec Singapore" };
  const shortTitle = { ...a, title: "Expo" };
  assert.equal(miceSameEvent(a, yearVariant), true);
  assert.equal(miceSameEvent(acronym, acronymBase), true);
  assert.equal(miceSameEvent(acronym, otherVenue), false);
  assert.equal(miceSameEvent(a, shortTitle), false);
});
test("non-MICE venue activities and placeholder prices are not imported", () => {
  for (const title of ["Get Healthy at Home", "Lunchtime Workshops", "KpopX Fitness & Piloxing", "General Events - Week of 19 Oct"]) {
    assert.equal(normalizeMiceEvents([{ ...raw, title }], source, now).length, 0);
  }
  assert.equal(normalizeMiceEvents([{ ...raw, ticket_price: "null" }], source, now)[0]?.ticket_price, null);
});test("events starting within three days get the soon highlight, later ones do not", () => {
  const at = Date.parse("2026-10-24T00:00:00Z");
  assert.equal(miceStartingSoon({ start_time: "2026-10-26T01:00:00Z" }, at), true);
  assert.equal(miceStartingSoon({ start_time: "2026-10-26T23:00:00Z" }, at), true);
  assert.equal(miceStartingSoon({ start_time: "2026-10-27T01:00:00Z" }, at), false);
  assert.equal(miceStartingSoon({ start_time: "2026-10-20T01:00:00Z" }, at), false);
  assert.equal(miceStartingSoon({ start_time: "not-a-date" }, at), false);
});
test("MICE titles accept festivals, Conf abbreviations and tech/AI/finance names, and still reject venue fluff", () => {
  assert.equal(isMiceTitle("Singapore Fintech Festival 2026"), true);
  assert.equal(isMiceTitle("STRA Int Conf on Engineering & Technology, 27-28 Nov 2026"), true);
  assert.equal(isMiceTitle("EduTech Asia 2026"), true);
  assert.equal(isMiceTitle("Asia Pacific Food Expo"), true);
  assert.equal(isMiceTitle("KpopX Fitness & Piloxing"), false);
  assert.equal(isMiceTitle("General Events - Week of 19 Oct"), false);
});
test("imports classify Tech/AI/Finance from title and description, leaving other industries unclassified", () => {
  assert.equal(miceCategory("Asia AI Expo 2026", null), "AI");
  assert.equal(miceCategory("Healthcare Summit", "Machine learning in diagnostics"), "AI");
  assert.equal(miceCategory("Global Fintech Summit", "Payments and banking leaders"), "Finance");
  assert.equal(miceCategory("Financial Crime Summit Singapore", null), "Finance");
  assert.equal(miceCategory("IVAS-IVSC Business Valuation Conference", null), "Finance");
  assert.equal(miceCategory("Singapore Week of Innovation & Technology", null), "Tech");
  assert.equal(miceCategory("Red Hat Summit", null), "Tech");
  assert.equal(miceCategory("EduTech Asia 2026", null), "Tech");
  assert.equal(miceCategory("Asia Pacific Food Expo", "Food and beverage trade fair"), null);
  assert.equal(miceCategory("Teacher 2026 – International Teaching Conference", "A conference exploring innovative teaching methods and educational challenges."), null);
  assert.equal(miceCategory("Asia Biologicals Summit 2026", "A gathering of industry leaders in the field of biological sciences and innovation."), null);
  const classified = normalizeMiceEvents([{ ...raw, title: "AI Infrastructure Expo", description: "GPU clusters and agentic workflows" }], source, now)[0];
  assert.equal(classified?.category, "AI");
  const unclassified = normalizeMiceEvents([raw], source, now)[0];
  assert.equal(unclassified?.category, null);
});

test("a MICE listing published at midnight Singapore time is treated as date-only", () => {
  const [event] = normalizeMiceEvents([{ title: "Asia Tech Expo 2026", start_time: "2026-11-05T00:00:00+08:00", venue_name: "Singapore EXPO", source_url: "https://example.com/e", is_mice: true }], "https://example.com", now);
  assert.equal(event?.date_only, true);
});
