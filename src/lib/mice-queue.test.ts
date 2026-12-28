import { afterEach, expect, it, vi } from "vitest";
import { runMiceIngestion } from "./mice-ingest.server";
import { MICE_SOURCES } from "./mice";
import { fire, collectDetails } from "./firecrawl.server";

vi.mock("./firecrawl.server", () => ({ fire: vi.fn(), collectDetails: vi.fn(), safety: {} }));
const db = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: db }));

afterEach(() => {
  vi.useRealTimers();
});

it("retires abandoned jobs, skips timeouts and lets the next venue finish", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-31T23:00:00Z"));
  const jobs = MICE_SOURCES.slice(0, 2).map((s, i) => ({
    id: String(i),
    source_url: s.url,
    status: "queued",
    started_at: "2026-01-01",
  }));
  const stale = { ...jobs[0]!, id: "old", status: "running" };
  const rows = [stale, ...jobs];
  db.from.mockImplementation((table: string) => {
    let matches = rows;
    let patch: object | undefined;
    const execute = () => {
      if (patch) matches.forEach((r) => Object.assign(r, patch));
      return { data: matches[0] ?? null, error: null };
    };
    const query = {
      select: () => (table === "mice_events" ? { data: [], error: null } : query),
      update: (p: object) => {
        patch = p;
        return query;
      },
      in: (k: keyof typeof stale, v: string[]) => {
        matches = matches.filter((r) => v.includes(r[k]));
        return query;
      },
      lt: (k: keyof typeof stale, v: string) => {
        matches = matches.filter((r) => r[k] < v);
        return query;
      },
      eq: (k: keyof typeof stale, v: string) => {
        matches = matches.filter((r) => r[k] === v);
        return query;
      },
      order: () => query,
      limit: () => query,
      maybeSingle: execute,
      then: (resolve: (r: unknown) => void) => resolve(execute()),
    };
    return query;
  });
  vi.mocked(fire)
    .mockRejectedValueOnce(Error("timeout"))
    .mockResolvedValueOnce({ data: { json: { events: [] } } });
  vi.mocked(collectDetails).mockResolvedValue([]);
  expect(await runMiceIngestion(MICE_SOURCES[0].id)).toMatchObject({ skipped: true });
  expect(fire).toHaveBeenCalledWith(
    "scrape",
    expect.objectContaining({
      formats: [
        "markdown",
        expect.objectContaining({
          prompt: expect.stringContaining("Today is 2027-01-01 in Singapore"),
        }),
      ],
    }),
    expect.any(Number),
  );
  expect(collectDetails).not.toHaveBeenCalled();
  expect(stale.status).toBe("error");
  expect(jobs[0]?.status).toBe("error");
  await runMiceIngestion(MICE_SOURCES[1].id);
  expect(jobs[1]?.status).toBe("ok");
});
