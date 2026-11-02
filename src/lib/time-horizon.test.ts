import { describe, expect, it } from "vitest";
import { liveState, sgDay, skyPhase } from "./time-horizon";

const now = Date.parse("2026-11-02T02:00:00Z"); // 10:00 SGT
describe("time horizon", () => {
  it("marks events starting within 3 hours as soon", () => {
    expect(liveState({ start_time: "2026-11-02T04:30:00Z", end_time: null }, now)).toBe("soon");
    expect(liveState({ start_time: "2026-11-02T05:30:00Z", end_time: null }, now)).toBe(null);
  });
  it("marks running events live and never pulses date-only ones", () => {
    expect(liveState({ start_time: "2026-11-02T01:00:00Z", end_time: "2026-11-02T03:00:00Z" }, now)).toBe("live");
    expect(liveState({ start_time: "2026-11-02T03:00:00Z", end_time: null, date_only: true }, now)).toBe(null);
  });
  it("uses Singapore hours for sky phase and day", () => {
    expect(skyPhase(now)).toBe("day");
    expect(skyPhase(Date.parse("2026-11-01T22:00:00Z"))).toBe("dawn");
    expect(sgDay("2026-11-01T17:00:00Z")).toBe("2026-11-02");
  });
});
