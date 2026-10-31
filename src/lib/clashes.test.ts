import { describe, expect, it } from "vitest";
import { findClashes } from "./clashes";

const ev = (id: string, s: string, e: string | null, date_only = false) => ({ id, title: id, start_time: s, end_time: e, date_only });

describe("findClashes", () => {
  it("flags overlapping saved events both ways", () => {
    const m = findClashes([ev("a", "2026-11-02T10:00:00Z", "2026-11-02T12:00:00Z"), ev("b", "2026-11-02T11:00:00Z", "2026-11-02T13:00:00Z")]);
    expect(m.get("a")?.map((x) => x.id)).toEqual(["b"]);
    expect(m.get("b")?.map((x) => x.id)).toEqual(["a"]);
  });
  it("back-to-back events do not clash", () => {
    const m = findClashes([ev("a", "2026-11-02T10:00:00Z", "2026-11-02T12:00:00Z"), ev("b", "2026-11-02T12:00:00Z", null)]);
    expect(m.size).toBe(0);
  });
  it("missing end assumes 2 hours", () => {
    const m = findClashes([ev("a", "2026-11-02T10:00:00Z", null), ev("b", "2026-11-02T11:59:00Z", null)]);
    expect(m.get("a")?.length).toBe(1);
  });
  it("date-only events never clash", () => {
    const m = findClashes([ev("a", "2026-11-02T00:00:00Z", null, true), ev("b", "2026-11-02T01:00:00Z", null)]);
    expect(m.size).toBe(0);
  });
});
