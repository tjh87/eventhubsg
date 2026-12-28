import { afterEach, expect, it, vi } from "vitest";
import { redactContacts, redactListing } from "./privacy";
import { errorLabel, reportLovableError } from "./lovable-error-reporting";
import { createNonce, protectResponse } from "./security-headers";
import { importFailureReason } from "./import-failure";

afterEach(() => vi.unstubAllGlobals());

it("redacts common contact details from listing text and generated copy without altering metadata", () => {
  const source = {
    title: "Singapore meetup 2027",
    description: "Write to host+meetup@example.org or call +65 9123 4567.",
    address: "Hall B, 10 Bayfront Avenue, 018956",
    start_time: "2027-03-08T12:00:00+08:00",
    source_url: "https://example.org/events/91234567",
    why_go: ["Contact host@example.org", "Open to all"],
    tags: ["Public", "S1234567A"],
    host_name: "Group 8123-4567",
    ticket_price: "$6.50",
    rsvp_count: 8,
  };
  const result = redactListing(source);
  expect(result).toEqual({
    ...source,
    description: "Write to [email] or call [phone].",
    why_go: ["Contact [email]", "Open to all"],
    tags: ["Public", "[id]"],
    host_name: "Group [phone]",
  });
  expect(source.description).toContain("@");
  expect(redactListing(result)).toEqual(result);
});

it("covers missing MICE details and leaves venue, price and date intact", () => {
  const item = {
    description: null,
    address: null,
    venue_name: "Suntec Singapore",
    date_only: true,
  };
  expect(redactListing(item)).toEqual(item);
  expect(redactContacts("2027-02-13 10:30 • Hall 3 • $12.50")).toBe(
    "2027-02-13 10:30 • Hall 3 • $12.50",
  );
});

it("does not send raw messages, stacks, URLs, route IDs or error causes to either hook", () => {
  const captureException = vi.fn();
  const preview = vi.fn();
  vi.stubGlobal("window", {
    location: { pathname: "/events/private-id" },
    __lovableEvents: { captureException },
    __lovableReportRuntimeError: preview,
  });
  reportLovableError(new Error("private-data", { cause: new Error("private-cause") }));
  reportLovableError({ message: "private-message", stack: "private-stack" });
  const response = new Response(null, { status: 403 });
  Object.defineProperty(response, "url", { value: "https://example.org/?secret=private" });
  reportLovableError(response);
  expect(errorLabel(response)).toBe("HTTP 403");
  expect(captureException).toHaveBeenCalledTimes(3);
  expect(preview).toHaveBeenCalledTimes(3);
  expect(JSON.stringify([captureException.mock.calls, preview.mock.calls])).not.toMatch(
    /private|secret|https:|stack/,
  );
});

it("keeps only stable, reusable failure descriptions in run history", () => {
  for (const message of [
    "timeout",
    "HTTP 429",
    "403",
    "SCRAPE_PROMPT_INJECTION_DETECTED",
    "unexpected",
  ]) {
    const result = importFailureReason(message + " https://example.org/?secret=hidden");
    expect(result).not.toContain("hidden");
    expect(importFailureReason(result)).toBe(result);
  }
});

it("requires a per-response script nonce for inline code and denies framing", async () => {
  const nonce = createNonce();
  expect(nonce).not.toBe(createNonce());
  const response = protectResponse(
    new Response("Page", { status: 500, headers: { "Content-Type": "text/html; charset=utf-8" } }),
    nonce,
    "https://catalog.example.org/",
  );
  expect(response.status).toBe(500);
  expect(await response.text()).toBe("Page");
  const csp = response.headers.get("Content-Security-Policy")!;
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).toContain(`script-src 'self' 'nonce-${nonce}'`);
  expect(csp).not.toMatch(/script-src[^;]*unsafe/);
  expect(csp).toContain("connect-src 'self' https://catalog.example.org");
  expect(response.headers.get("X-Frame-Options")).toBe("DENY");
  expect(response.headers.get("Cache-Control")).toContain("no-store");
});

it("preserves the retired calendar's cache, disposition and content rules", async () => {
  const calendar = protectResponse(
    new Response("BEGIN:VCALENDAR", {
      headers: {
        "Content-Type": "text/calendar",
        "Cache-Control": "private, no-store",
        "Referrer-Policy": "no-referrer",
      },
    }),
    createNonce(),
    "https://catalog.example.org",
  );
  expect(calendar.headers.get("Content-Type")).toBe("text/calendar");
  expect(calendar.headers.get("Referrer-Policy")).toBe("no-referrer");
  expect(calendar.headers.get("Cache-Control")).toBe("private, no-store");
  expect(await calendar.text()).toBe("BEGIN:VCALENDAR");
});
