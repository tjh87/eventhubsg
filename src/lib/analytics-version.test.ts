import { describe, expect, it } from "vitest";
import { latestTimestamp } from "./analytics-version";

describe("latestTimestamp", () => {
  it("returns the newest finished-import timestamp across sources", () => {
    expect(latestTimestamp(["2026-10-31T23:14:00Z", "2026-11-01T00:07:00Z"])).toBe("2026-11-01T00:07:00Z");
  });
  it("a later import always bumps the version so analytics refreshes", () => {
    const before = latestTimestamp(["2026-11-01T00:07:00Z", null]);
    const after = latestTimestamp(["2026-11-01T00:07:00Z", "2026-11-01T00:08:00Z"]);
    expect(after).not.toBe(before);
  });
  it("ignores missing timestamps and returns empty when none exist", () => {
    expect(latestTimestamp([null, undefined])).toBe("");
  });
});
