import { strict as assert } from "node:assert";
import { test } from "node:test";
import { externalEventHref } from "./event-urls";
import { fetchProviderPage, providerEventUrl, readPageText } from "./provider-pages.server";

test("accepts ordinary HTTPS listings and preserves their query parameters", () => {
  const listing = "https://www.eventbrite.sg/e/example-tickets-123?aff=community";
  assert.equal(externalEventHref(listing), listing);
  assert.equal(providerEventUrl(listing, "eventbrite")?.href, listing);
  assert.equal(providerEventUrl(listing, "meetup"), undefined);
  assert.equal(externalEventHref("not a URL"), undefined);
  assert.equal(externalEventHref("http://example.com/event"), undefined);
});

test("provider requests validate redirect destinations before requesting them", async (t) => {
  const requested: string[] = [];
  const responses = [
    Response.redirect("https://www.meetup.com/group/events/123/"),
    Response.redirect("https://example.com/organiser"),
  ];
  const requester = t.mock.method(globalThis, "fetch", async (url: URL, init: RequestInit) => {
    assert.equal(init.redirect, "manual");
    requested.push(url.href);
    const response = responses.shift();
    assert.ok(response);
    return response;
  });

  try {
    assert.equal(
      await fetchProviderPage("https://meetup.com/group/events/123", "meetup"),
      undefined,
    );
    assert.deepEqual(requested, [
      "https://meetup.com/group/events/123",
      "https://www.meetup.com/group/events/123/",
    ]);
  } finally {
    requester.mock.restore();
  }
});

test("a normal provider document is read up to its byte budget", async () => {
  const document = new Response("Example event description");
  assert.equal(await readPageText(document, 7), "Example");
  assert.equal(await readPageText(new Response("欢迎"), 8), "欢迎");
});
