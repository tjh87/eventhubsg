import { expect, it } from "vitest";
import { nextScheduledImport, importCountdown } from "./import-schedule";
import { MICE_SOURCES } from "./mice";

it("uses verified daily 07:00 SGT timing for all three main sources", () => {
  for (const source of ["luma", "eventbrite", "meetup"]) {
    expect(nextScheduledImport(source, Date.parse("2026-12-04T04:27:00Z"))).toBe(Date.parse("2026-12-04T23:00:00Z"));
    expect(nextScheduledImport(source, Date.parse("2026-12-04T23:00:00Z"))).toBe(Date.parse("2026-12-05T23:00:00Z"));
  }
});
it("uses Saturdays 07:00 SGT for the MICE batch, not the last manual run", () => {
  expect(nextScheduledImport("mice", Date.parse("2026-12-04T04:27:00Z"))).toBe(Date.parse("2026-12-04T23:00:00Z"));
  expect(nextScheduledImport("mice", Date.parse("2026-12-04T23:00:00Z"))).toBe(Date.parse("2026-12-11T23:00:00Z"));
});
it("keeps all 16 MICE schedules staggered at their verified minute", () => {
  MICE_SOURCES.forEach((source, minute) => {
    expect(nextScheduledImport(source.id, Date.parse("2026-12-04T04:27:00Z"))).toBe(Date.UTC(2026, 11, 4, 23, minute));
  });
});
it("does not invent schedules for unknown sources", () => {
  expect(nextScheduledImport("unknown", Date.now())).toBeNull();
});
it("counts down in whole minutes and handles days without negative values", () => {
  expect(importCountdown(90061000, 0)).toBe("1d 1h 01m");
  expect(importCountdown(90061000, 1000)).toBe("1d 1h 01m");
  expect(importCountdown(90061000, 61000)).toBe("1d 1h 00m");
  expect(importCountdown(0, 1000)).toBe("0h 00m");
});