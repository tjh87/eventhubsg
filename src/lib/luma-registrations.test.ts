import assert from "node:assert/strict";
import test from "node:test";
import { parseLumaRegistrationFeed, registrationStatusForEvent } from "./luma-registrations";

const feed = (extra = "") => `BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nURL:https://lu.ma/robotics?ref=calendar\r\nDESCRIPTION:Hosted by Example\r\nSTATUS:CONFIRMED\r\n${extra}END:VEVENT\r\nEND:VCALENDAR`;

test("Luma calendar registrations are yellow unless approval is explicit", () => {
  assert.deepEqual(parseLumaRegistrationFeed(feed()), [{ source_url: "https://luma.com/robotics", status: "registered" }]);
});

test("an explicit Luma registration approval produces the approved state", () => {
  assert.deepEqual(parseLumaRegistrationFeed(feed("X-LUMA-REGISTRATION-STATUS:APPROVED\r\n")), [
    { source_url: "https://luma.com/robotics", status: "approved" },
  ]);
});

test("event STATUS:CONFIRMED is not misread as attendee approval", () => {
  assert.equal(parseLumaRegistrationFeed(feed())[0]?.status, "registered");
});

test("registration status follows primary and merged Luma links without matching other sources", () => {
  const rows = [{ source_url: "https://luma.com/robotics", status: "approved" as const }];
  assert.equal(registrationStatusForEvent({ source_url: "https://eventbrite.com/e/1", additional_links: { luma: "https://lu.ma/robotics/" } }, rows), "approved");
  assert.equal(registrationStatusForEvent({ source_url: "https://eventbrite.com/e/1" }, rows), null);
});
