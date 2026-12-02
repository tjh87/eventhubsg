import { test } from "node:test";
import { strict as assert } from "node:assert";
import { miceEndDay } from "./mice-dates";

test("shows the inclusive final date for a date-only exhibition", () => {
  assert.equal(miceEndDay({ start_time: "2026-12-03T00:00:00+08:00", end_time: "2026-12-06T00:00:00+08:00", date_only: true }), "2026-12-05");
});
test("preserves the Singapore end date for timed events", () => {
  assert.equal(miceEndDay({ start_time: "2026-12-03T09:00:00+08:00", end_time: "2026-12-05T18:00:00+08:00", date_only: false }), "2026-12-05");
});
test("does not invent a missing end date", () => {
  assert.equal(miceEndDay({ start_time: "2026-12-03T00:00:00+08:00", end_time: null, date_only: true }), null);
});
test("keeps a timed midnight end on its published date", () => {
  assert.equal(miceEndDay({ start_time: "2026-12-03T09:00:00+08:00", end_time: "2026-12-04T00:00:00+08:00" }), "2026-12-04");
});