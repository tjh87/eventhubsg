import { test } from "node:test";
import { strict as assert } from "node:assert";
import { CLUSTER_MARKS } from "./Marks";
import { VENUE_CLUSTERS } from "../lib/analytics";

test("every venue district has its own mark and no mark is orphaned", () => {
  assert.deepEqual(Object.keys(CLUSTER_MARKS).sort(), VENUE_CLUSTERS.map((cluster) => cluster.id).sort());
  for (const cluster of VENUE_CLUSTERS) assert.equal(typeof CLUSTER_MARKS[cluster.id], "function");
});
