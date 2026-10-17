import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { eventUpdate, hasEventChanges } from "./event-changes";

const before = "2026-10-14T23:00:00Z";
const now = "2026-10-17T00:18:00Z";
const current = {
  title: "Singapore AI meetup", start_time: "2026-10-20T10:00:00Z",
  venue_name: "Singapore", tickets_remaining: 12, updated_at: before,
  additional_links: { meetup: "https://www.meetup.com/events/123" },
  image_url: null, tags: ["AI", "Tech"], confidence: 0.9,
};

describe("actual event changes", () => {
  test("an identical daily scrape does not mark the event updated", () => {
    assert.equal(eventUpdate(current, { ...current, updated_at: now, confidence: 0.95 }, now), null);
    assert.equal(current.updated_at, before);
  });
  test("a real time, venue or ticket change receives the new update date", () => {
    for (const change of [{ start_time: "2026-10-20T11:00:00Z" }, { venue_name: "Marina Bay" }, { tickets_remaining: 11 }]) {
      assert.equal(eventUpdate(current, change, now)?.updated_at, now);
    }
  });
  test("a new merged source link counts once; repeating the merge is unchanged", () => {
    const change = { additional_links: { ...current.additional_links, eventbrite: "https://www.eventbrite.com/e/456" } };
    const updated = eventUpdate(current, change, now);
    assert.equal(updated?.updated_at, now);
    assert.equal(eventUpdate({ ...current, ...updated }, change, now), null);
  });
  test("equivalent time formats, tags and link key orders are not changes", () => {
    assert.equal(hasEventChanges(current, { start_time: "2026-10-20T18:00:00+08:00", tags: ["Tech", "AI"] }), false);
    assert.equal(hasEventChanges({ additional_links: { a: "a", b: "b" } }, { additional_links: { b: "b", a: "a" } }), false);
  });
  test("cover backfills count only when a new image is added", () => {
    const change = { image_url: "https://example.com/cover.jpg" };
    assert.equal(eventUpdate(current, change, now)?.updated_at, now);
    assert.equal(eventUpdate({ ...current, ...change }, change, now), null);
  });
});