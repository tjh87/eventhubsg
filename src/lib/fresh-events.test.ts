import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { freshBySource, freshEvents, freshSummary } from "./fresh-events";
import type { FeedEvent } from "./workspace-events";

const NOW = Date.parse("2026-11-12T00:00:00Z");
const IN_WINDOW = "2026-11-11T06:00:00Z";
const OUT_OF_WINDOW = "2026-11-09T06:00:00Z";

const row = (over: Partial<FeedEvent> = {}): FeedEvent => ({
  id: "e1",
  title: "Singapore AI meetup",
  summary: null,
  description: null,
  why_go: [],
  tags: [],
  category: "AI",
  start_time: "2026-11-20T10:00:00Z",
  end_time: "2026-11-20T12:00:00Z",
  city: "Singapore",
  venue_name: "One-North",
  address: null,
  host_name: null,
  host_followers: null,
  host_event_count: null,
  primary_source: "luma",
  source_url: "https://luma.com/e1",
  image_url: null,
  additional_links: {},
  is_approval_required: false,
  ticket_price: null,
  tickets_sold: null,
  tickets_remaining: null,
  rsvp_count: 0,
  confidence: null,
  created_at: IN_WINDOW,
  updated_at: null,
  ...over,
});

describe("new & updated counting", () => {
  test("an event first seen in the window counts once as new", () => {
    const fresh = freshEvents([row()], Infinity, NOW);
    assert.equal(fresh.length, 1);
    assert.equal(fresh[0]?.kind, "new");
  });

  test("an unchanged event first seen before the window is not counted", () => {
    assert.equal(freshEvents([row({ created_at: OUT_OF_WINDOW })], Infinity, NOW).length, 0);
  });

  test("a later change inside the window counts as updated, not new", () => {
    const fresh = freshEvents(
      [row({ created_at: OUT_OF_WINDOW, updated_at: IN_WINDOW })],
      Infinity,
      NOW,
    );
    assert.equal(fresh.length, 1);
    assert.equal(fresh[0]?.kind, "updated");
  });

  test("an expired event is never counted, however fresh its stamps", () => {
    assert.equal(
      freshEvents(
        [row({ start_time: "2026-11-01T10:00:00Z", end_time: "2026-11-01T12:00:00Z" })],
        Infinity,
        NOW,
      ).length,
      0,
    );
  });

  test("per-source totals match the headline count", () => {
    const rows = [
      row({ id: "a", primary_source: "luma" }),
      row({
        id: "b",
        primary_source: "eventbrite",
        created_at: OUT_OF_WINDOW,
        updated_at: IN_WINDOW,
      }),
      row({ id: "c", primary_source: "eventbrite" }),
      row({ id: "d", primary_source: "meetup" }),
    ];
    const fresh = freshEvents(rows, Infinity, NOW);
    const totals = freshBySource(fresh).reduce((n, s) => n + s.total, 0);
    assert.equal(totals, fresh.length);
    assert.equal(
      freshSummary(rows, NOW),
      "New & updated by source: Eventbrite 2 · Luma 1 · Meetup 1.",
    );
  });
});
