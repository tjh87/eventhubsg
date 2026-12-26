import { describe, expect, it } from "vitest";
import { retryImport } from "./import-retry.server";
import { IMPORT_ATTEMPT_TIMEOUT_MS, IMPORT_RETRY_BUDGET_MS, IMPORT_RUN_STALE_MS, importAttemptTimeout } from "./import-budget";

describe("MICE transient import recovery without real requests", () => {
  it("recovers from the observed HTTP 500 failure", async () => {
    let calls = 0;
    const delays: number[] = [];
    const response = await retryImport(async () => new Response("", { status: ++calls === 1 ? 500 : 200 }), { sleep: async (ms) => { delays.push(ms); } });
    expect(response.status).toBe(200);
    expect(calls).toBe(2);
    expect(delays).toEqual([5000]);
  });
  it("stops after three retries when service errors persist", async () => {
    let calls = 0;
    const delays: number[] = [];
    const response = await retryImport(async () => { calls++; return new Response("", { status: 503 }); }, { sleep: async (ms) => { delays.push(ms); } });
    expect(response.status).toBe(503);
    expect(calls).toBe(4);
    expect(delays).toEqual([5000, 10000, 20000]);
  });
  it.each([400, 401, 402, 403, 404])("does not retry permanent HTTP %i failures", async (status) => {
    let calls = 0;
    await retryImport(async () => { calls++; return new Response("", { status }); }, { sleep: async () => { throw new Error("Must not wait"); } });
    expect(calls).toBe(1);
  });
  it("retains the rate-limit recovery window", async () => {
    let calls = 0;
    const delays: number[] = [];
    await retryImport(async () => new Response("", { status: ++calls === 1 ? 429 : 200 }), { sleep: async (ms) => { delays.push(ms); } });
    expect(delays).toEqual([62000]);
  });
  it("recovers from a network timeout", async () => {
    let calls = 0;
    const response = await retryImport(async () => { if (++calls === 1) throw new DOMException("Timeout", "TimeoutError"); return new Response("ok"); }, { sleep: async () => {} });
    expect(calls).toBe(2);
    expect(response.status).toBe(200);
  });
  it("caps every scrape attempt at 45 seconds", () => {
    expect(IMPORT_ATTEMPT_TIMEOUT_MS).toBe(45_000);
    expect(importAttemptTimeout(180_000)).toBe(45_000);
    expect(importAttemptTimeout(12_345)).toBe(12_345);
    expect(importAttemptTimeout(0)).toBe(1);
  });
  it("finishes retries within three minutes and marks stale runs after four", async () => {
    expect(IMPORT_RETRY_BUDGET_MS).toBe(180_000);
    expect(IMPORT_RUN_STALE_MS).toBe(240_000);
    let clock = 0;
    let calls = 0;
    const budgets: number[] = [];
    await expect(retryImport(async (remaining) => {
      calls++;
      budgets.push(remaining);
      clock += importAttemptTimeout(remaining);
      throw new DOMException("Timeout", "TimeoutError");
    }, { now: () => clock, sleep: async (ms) => { clock += ms; } })).rejects.toMatchObject({ name: "TimeoutError" });
    expect(calls).toBe(4);
    expect(budgets).toEqual([180_000, 130_000, 75_000, 10_000]);
    expect(clock).toBe(180_000);
  });
  it("retries AbortError and passes the attempt index for adaptive timeouts", async () => {
    const attempts: number[] = [];
    const response = await retryImport(async (_remaining, attempt) => {
      attempts.push(attempt);
      if (attempt === 0) throw new DOMException("Aborted", "AbortError");
      return new Response("ok");
    }, { sleep: async () => {} });
    expect(attempts).toEqual([0, 1]);
    expect(response.status).toBe(200);
  });
});