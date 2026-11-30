import { test } from "node:test";
import { strict as assert } from "node:assert";
import { eventImageCandidates } from "./event-images";

test("preserves signed images and falls back to the Eventbrite original", () => {
  const url = "https://img.evbuc.com/https%3A%2F%2Fcdn.evbuc.com%2Fimages%2F123%2Foriginal.jpg?w=640&s=signature";
  assert.deepEqual(eventImageCandidates(url), [url, "https://cdn.evbuc.com/images/123/original.jpg"]);
});
test("Meetup high-resolution failures can use the smaller source image", () => {
  assert.deepEqual(eventImageCandidates("https://secure.meetupstatic.com/photos/event/a/highres_123.jpeg?w=3840"), [
    "https://secure.meetupstatic.com/photos/event/a/highres_123.jpeg?w=3840",
    "https://secure.meetupstatic.com/photos/event/a/600_123.jpeg",
  ]);
});
test("missing and unsafe image URLs do not create image requests", () => {
  assert.deepEqual(eventImageCandidates(null), []);
  assert.deepEqual(eventImageCandidates("javascript:alert(1)"), []);
});

test("keeps a valid CDN image when it has no accessible original", () => {
  const url = "https://img.evbuc.com/image.jpg?w=640";
  assert.deepEqual(eventImageCandidates(url), [url]);
});
