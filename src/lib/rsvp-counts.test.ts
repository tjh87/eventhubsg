import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { exactRsvpCount, meetupRsvpCount } from "./rsvp-counts";

describe("source-reported people going", () => {
  test("accepts exact counts and rejects estimates, negatives and missing values", () => {
    assert.equal(exactRsvpCount(37), 37);
    assert.equal(exactRsvpCount("1,234"), 1234);
    assert.equal(exactRsvpCount(0), 0);
    for (const value of [null, undefined, "", "500+", "1.2k", -1, 1.5, true]) assert.equal(exactRsvpCount(value), undefined);
  });
  test("only uses the requested Meetup event count, not group members or related events", () => {
    const html = `<script id="__NEXT_DATA__">${JSON.stringify({ group: { id: "5", members: 10000 }, related: { id: "123", going: 999 }, event: { id: "456", going: 42 } })}</script>`;
    assert.equal(meetupRsvpCount(html, "https://www.meetup.com/group/events/456/"), 42);
    assert.equal(meetupRsvpCount(html, "https://www.meetup.com/group/events/789/"), undefined);
  });
  test("does not substitute ticket sales or capacity for attendees", () => {
    const html = '<script id="__NEXT_DATA__">{"event":{"id":"456","tickets_sold":500,"capacity":1000}}</script>';
    assert.equal(meetupRsvpCount(html, "https://www.meetup.com/group/events/456/"), undefined);
  });
  test("uses Meetup goingCount rather than the empty unfiltered RSVP connection", () => {
    const html = '<script id="__NEXT_DATA__">{"event":{"id":"456","rsvps":{"totalCount":0},"goingCount":{"totalCount":35}}}</script>';
    assert.equal(meetupRsvpCount(html, "https://www.meetup.com/group/events/456/"), 35);
  });
});