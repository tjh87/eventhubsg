import { test } from "node:test";
import { strict as assert } from "node:assert";
import {
  MAX_DAYS_AHEAD,
  daysAheadCount,
  daysAheadLabel,
  daysAheadOffset,
  daysAheadPreset,
  typedDaysToOffset,
} from "./days-ahead";

const today = "2026-12-01";

test("daysAheadOffset reads a from-today window as a day offset", () => {
  assert.equal(daysAheadOffset(today, today, today), 0);
  assert.equal(daysAheadOffset(today, "2026-12-07", today), 6);
  assert.equal(daysAheadOffset(today, "2026-12-21", today), 20);
});

test("daysAheadOffset rejects windows that do not start today, are empty, or run past 3 weeks", () => {
  assert.equal(daysAheadOffset("2026-11-30", "2026-12-07", today), null);
  assert.equal(daysAheadOffset(today, "", today), null);
  assert.equal(daysAheadOffset(today, "2026-12-22", today), null);
  assert.equal(daysAheadOffset(today, "2026-11-29", today), null);
});

test("typed days clamp to 1..21 and map back to the matching quick pill", () => {
  assert.equal(typedDaysToOffset("7"), 6);
  assert.equal(typedDaysToOffset("1"), 0);
  assert.equal(typedDaysToOffset("0"), 0);
  assert.equal(typedDaysToOffset("99"), MAX_DAYS_AHEAD - 1);
  assert.equal(typedDaysToOffset(""), null);
  assert.equal(typedDaysToOffset("abc"), null);
  assert.equal(daysAheadPreset(0), "today");
  assert.equal(daysAheadPreset(6), "week");
  assert.equal(daysAheadPreset(13), "14d");
  assert.equal(daysAheadPreset(20), "21d");
  assert.equal(daysAheadPreset(3), "");
});

test("the typed box shows the same number the label names", () => {
  assert.equal(daysAheadCount(0), 1);
  assert.equal(daysAheadCount(6), 7);
  assert.equal(daysAheadCount(null), null);
  assert.equal(daysAheadLabel(0), "Today only");
  assert.equal(daysAheadLabel(6), "Next 7 days");
  assert.equal(daysAheadLabel(null), "Any");
});
