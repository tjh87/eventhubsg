import { test } from "node:test";
import { strict as assert } from "node:assert";
import { countEventsOnDay, isEventToday, singaporeDayKey } from "./event-today";

test("today follows Singapore midnight daily across all sources", () => {
  for (const primary_source of ["luma", "eventbrite", "meetup"]) {
    const event = { primary_source, start_time: "2026-10-20T16:00:00Z", end_time: null };
    assert.equal(isEventToday(event, Date.parse("2026-10-20T15:59:59Z")), false);
    assert.equal(isEventToday(event, Date.parse("2026-10-20T16:00:00Z")), true);
    assert.equal(isEventToday(event, Date.parse("2026-10-21T16:00:00Z")), false);
  }
});

test("today includes explicitly ongoing multi-day events but not yesterday or tomorrow", () => {
  const now = Date.parse("2026-10-20T03:02:00Z");
  assert.equal(isEventToday({ start_time: "2026-10-19T23:00:00Z", end_time: null }, now), true);
  assert.equal(isEventToday({ start_time: "2026-10-19T10:00:00Z", end_time: null }, now), false);
  assert.equal(
    isEventToday({ start_time: "2026-10-19T10:00:00Z", end_time: "2026-10-20T08:00:00Z" }, now),
    true,
  );
  assert.equal(isEventToday({ start_time: "2026-10-21T00:00:00Z", end_time: null }, now), false);
  assert.equal(isEventToday({ start_time: "invalid", end_time: null }, now), false);
});

test("a day counter counts every event running during that Singapore day", () => {
  const events = [
    { start_time: "2026-10-19T10:00:00Z", end_time: "2026-10-20T08:00:00Z" }, // spans into the 20th
    { start_time: "2026-10-20T01:00:00Z", end_time: null }, // starts on the 20th
    { start_time: "2026-10-21T01:00:00Z", end_time: null }, // tomorrow
    { start_time: "2026-10-18T01:00:00Z", end_time: null }, // two days ago
  ];
  assert.equal(countEventsOnDay(events, "2026-10-20"), 2);
  assert.equal(countEventsOnDay(events, "2026-10-21"), 1);
  assert.equal(countEventsOnDay(events, "2026-10-19"), 1);
  assert.equal(countEventsOnDay(events, "not-a-day"), 0);
});

test("the day counter follows Singapore midnight, not UTC midnight", () => {
  const events = [{ start_time: "2026-10-20T16:30:00Z", end_time: null }]; // 00:30 SGT on the 21st
  assert.equal(countEventsOnDay(events, "2026-10-20"), 0);
  assert.equal(countEventsOnDay(events, "2026-10-21"), 1);
  assert.equal(singaporeDayKey(Date.parse("2026-10-20T16:00:00Z")), "2026-10-21");
  assert.equal(singaporeDayKey(Date.parse("2026-10-20T15:59:59Z")), "2026-10-20");
});
