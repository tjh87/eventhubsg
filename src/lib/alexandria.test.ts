import { describe, it, expect, vi } from "vitest";
import { allEventsRows, lumaRows, discoverLuma, discoverAllEvents } from "./alexandria.server";
import { companyFacts } from "./context-cache.server";
import { hostFor, topicsFor, verifiedLink } from "./event-context";
import { fire } from "./firecrawl.server";

vi.mock("./firecrawl.server", async (load) => ({
  ...(await load<typeof import("./firecrawl.server")>()),
  fire: vi.fn(),
}));

const luma = {
  name: "Singapore Tech",
  url: "https://lu.ma/sgtech?utm_source=test",
  visibility: "public",
  start_at: "2030-01-02T09:30:00Z",
  guest_count: 0,
  ticket_count: 42,
  location: { country_code: "SG", location_type: "offline" },
};
const listing = {
  name: "Cloud Summit",
  venue_name: "Suntec Singapore",
  country: "SG",
  start_date: "2030-01-02",
  url: "https://allevents.in/singapore/cloud-summit/123",
};
const now = Date.parse("2030-01-01");
describe("Alexandria ingestion", () => {
  it("restricts public Luma results to SG venues, deduplicates and never infers attendance from tickets", () => {
    expect(
      lumaRows([
        luma,
        luma,
        { ...luma, visibility: "private" },
        { ...luma, url: "https://luma.com.evil.org/abc" },
        { ...luma, location: { country_code: "SG", location_type: "online" } },
        { ...luma, location: { country_code: "US", location_type: "offline" } },
      ]),
    ).toMatchObject([{ source_url: "https://luma.com/sgtech", rsvp_count: 0 }]);
    expect(lumaRows([{ ...luma, guest_count: null }])[0]?.rsvp_count).toBeUndefined();
  });
  it("rejects per-tool failures wrapped in HTTP success", async () => {
    vi.mocked(fire).mockResolvedValueOnce({
      data: { alexandria: [{ error: { code: "denied" } }] },
    });
    await expect(discoverLuma()).rejects.toThrow("unavailable");
  });
  it("keeps only dated, active Singapore listings with real source links", () => {
    expect(
      allEventsRows(
        [
          listing,
          { ...listing, start_date: "2020-01-01" },
          { ...listing, country: "GB" },
          { ...listing, url: "https://allevents.in/london/cloud/23" },
          { ...listing, event_status: "EventCancelled" },
          { ...listing, attendance_mode: "OnlineEventAttendanceMode" },
        ],
        now,
      ),
    ).toMatchObject([
      {
        date_only: true,
        end_time: null,
        start_time: "2030-01-01T16:00:00.000Z",
        source_url: listing.url,
      },
    ]);
  });
  it("looks up only one new detail and drops cancelled listings", async () => {
    const mock = (capability: string, data: object) => ({
      data: {
        alexandria: [
          { provider: "allevents-in", capability: "events-catalog/" + capability, data },
        ],
      },
    });
    const fresh = { ...listing, url: listing.url + "4" };
    vi.mocked(fire)
      .mockClear()
      .mockResolvedValueOnce(mock("list_city_events", { items: [listing, fresh] }))
      .mockResolvedValueOnce(
        mock("get_event", { source_url: fresh.url, event_status: "cancelled" }),
      );
    const records = await discoverAllEvents(new Set([listing.url]));
    expect(records.map((e) => e.source_url)).toEqual([listing.url]);
    expect(fire).toHaveBeenCalledTimes(2);
  });
});
describe("read-only event context", () => {
  it("does not turn people or community hosts into vendor profiles", () => {
    expect(hostFor("AWS User Group Singapore")?.domain).toBeUndefined();
    expect(hostFor("Someone from n8n")).toBeUndefined();
    expect(hostFor(" N8N ")?.domain).toBe("n8n.io");
  });
  it("drops mismatched companies, addresses and inconsistent employee figures", () => {
    const record = {
      domain: "n8n.io",
      headcount: 1340,
      headcount_range: "51-200",
      locations: { headquarters: { city: "Berlin", country: "Germany", line1: "hidden" } },
    };
    expect(companyFacts("wrong.com", record)).toBeUndefined();
    expect(companyFacts("n8n.io", record)).toEqual({ hq: "Berlin, Germany", size: null });
    expect(companyFacts("n8n.io", { ...record, headcount: 125 })?.size).toBe(125);
  });
  it("keeps links on official sites and release pages of matching repositories", () => {
    const topics = topicsFor({
      title: "n8n + Kubernetes",
      description: "Python",
      tags: [],
      host_name: null,
    });
    expect(topics.map((t) => t.name)).toEqual(["n8n", "Kubernetes"]);
    expect(verifiedLink(topics[0]!, "https://docs.n8n.io.evil.org/")).toBeUndefined();
    expect(verifiedLink(topics[0]!, "https://docs.n8n.io/workflows/")).toBeTruthy();
    expect(
      verifiedLink(topics[1]!, "https://github.com/example/kubernetes/releases/tag/1"),
    ).toBeUndefined();
    expect(
      verifiedLink(topics[1]!, "https://github.com/kubernetes/kubernetes/releases/tag/v1.35.11"),
    ).toBeTruthy();
  });
});

it("caches only public fields, caps provider spend and serves repeat reads without lookups", async () => {
  const { publicContext, refreshContext } = await import("./context-cache.server");
  let file = "";
  const table = {
    select: () => table,
    eq: () => table,
    gte: () => table,
    order: () => table,
    limit: () => ({
      data: ["Antler", "Supabase", "Cloudflare", "Somebody"].map((host_name) => ({
        host_name,
        title: "Kubernetes and n8n",
        tags: [],
        description: null,
      })),
    }),
  };
  const storage = {
    getBucket: () => ({ data: { public: false } }),
    from: () => ({
      list: () => ({ data: file ? [{ name: "context-v1.json" }] : [] }),
      upload: (_: string, body: string) => {
        file = body;
        return {};
      },
      download: () => ({ data: new Blob([file]) }),
    }),
  };
  vi.doMock("@/integrations/supabase/client.server", () => ({
    supabaseAdmin: { from: () => table, storage },
  }));
  vi.mocked(fire)
    .mockClear()
    .mockImplementation(async (_, body) => {
      const { provider, capability, options } = (
        body as {
          alexandria: { provider: string; capability: string; options: { domain: string } };
        }
      ).alexandria;
      const data =
        provider === "fullenrich"
          ? { companies: [{ domain: options.domain, headcount: 35, secret: "discard me" }] }
          : provider === "firecrawl-developer-index"
            ? { results: [{ url: "https://docs.n8n.io/workflows/" }] }
            : {
                records: [
                  {
                    fields: { is_prerelease: false },
                    sourceUrl: "https://github.com/kubernetes/kubernetes/releases/tag/v1",
                  },
                ],
              };
      return { data: { alexandria: [{ provider, capability, data }] } };
    });
  expect(await refreshContext()).toEqual({ companies: 2, projects: 2, refreshed: 4 });
  expect(file).not.toContain("discard me");
  expect(file).not.toContain("Somebody");
  expect((await publicContext()).find((r) => r.key === "Kubernetes")?.url).toContain(
    "releases/tag/v1",
  );
  expect(fire).toHaveBeenCalledTimes(4);
  expect((await refreshContext()).companies).toBe(1);
  expect(fire).toHaveBeenCalledTimes(5);
  vi.doUnmock("@/integrations/supabase/client.server");
});
