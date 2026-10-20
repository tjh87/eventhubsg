import { test } from "node:test";
import { strict as assert } from "node:assert";
import { isEventToday } from "./event-today";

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
  assert.equal(isEventToday({ start_time: "2026-10-19T10:00:00Z", end_time: "2026-10-20T08:00:00Z" }, now), true);
  assert.equal(isEventToday({ start_time: "2026-10-21T00:00:00Z", end_time: null }, now), false);
  assert.equal(isEventToday({ start_time: "invalid", end_time: null }, now), false);
});