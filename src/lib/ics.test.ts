import { strict as assert } from "node:assert";
import { test } from "node:test";
import { generateIcs, type IcsEvent } from "./ics.server";

const event: IcsEvent = {
  id: "example",
  title: "Singapore Tech Meetup",
  summary: "Talks\rWorkshop\r\nNetworking",
  why_go: null,
  start_time: "2026-12-10T18:00:00+08:00",
  end_time: "2026-12-10T20:00:00+08:00",
  city: "Singapore",
  venue_name: "Community Hall",
  address: null,
  source_url: "https://example.com/events/meetup?source=calendar",
  category: "Tech",
  updated_at: "2026-11-20T12:00:00Z",
};

test("serializes calendar text and URLs as separate RFC 5545 properties", () => {
  const body = generateIcs([event]).replace(/\r\n /g, "");
  assert.ok(
    body.includes("DESCRIPTION:Talks\\nWorkshop\\nNetworking\\n\\nRSVP: " + event.source_url),
  );
  assert.ok(body.includes(`URL:${event.source_url}\r\n`));
  assert.ok(body.includes("DTSTART:20261210T100000Z\r\n"));
});

test("preserves the valid listings when a row has an unreadable start time", () => {
  const body = generateIcs([
    { ...event, id: "undated", start_time: "" },
    { ...event, end_time: "", source_url: "Event site pending" },
  ]);
  assert.equal(body.match(/BEGIN:VEVENT/g)?.length, 1);
  assert.ok(body.includes("DTEND:20261210T120000Z\r\n"));
  assert.ok(!body.includes("\r\nURL:"));
});
