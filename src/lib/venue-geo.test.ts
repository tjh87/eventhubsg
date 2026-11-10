import { test } from "node:test";
import { strict as assert } from "node:assert";
import { venuePosition, CLUSTER_CENTRES } from "./venue-geo";

test("known venues land on their fixed spot", () => {
  const r = venuePosition("suntec singapore", "Suntec Singapore", "city_hall");
  assert.equal(r.approximate, false);
  assert.deepEqual(r.pos, { lat: 1.2937, lng: 103.8572 });
});
test("unknown venues stay stable and close to their district", () => {
  const a = venuePosition("block 71", "Block 71", "one_north");
  assert.deepEqual(a, venuePosition("block 71", "Block 71", "one_north"));
  assert.equal(a.approximate, true);
  const c = CLUSTER_CENTRES.one_north;
  assert.ok(Math.hypot(a.pos.lat - c.lat, a.pos.lng - c.lng) < 0.01);
});
