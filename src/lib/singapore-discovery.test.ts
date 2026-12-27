import { describe, expect, it } from "vitest";
import { matchesAccessFilter, nearestMrt, relatedEvents, singaporeDayKey } from "./singapore-discovery";

describe("singapore-discovery helpers", () => {
  it("maps Singapore venues and addresses to nearest MRT stations", () => {
    expect(nearestMrt({ venue_name: "Singapore EXPO", address: "1 Expo Drive" })).toBe("Expo MRT");
    expect(nearestMrt({ venue_name: "Sands Expo & Convention Centre", address: "10 Bayfront Ave" })).toBe("Bayfront MRT");
    expect(nearestMrt({ venue_name: "Suntec Singapore", address: "1 Raffles Blvd" })).toBe("Promenade MRT");
    expect(nearestMrt({ venue_name: "Lorong AI", address: "Block 71 Ayer Rajah Crescent" })).toBe("one-north MRT");
    expect(nearestMrt({ venue_name: "AWS Office", address: "23 Church St, Capital Square" })).toBe("Raffles Place MRT");
    expect(nearestMrt({ venue_name: "Google Developer Space", address: "70 Pasir Panjang Rd" })).toBe("Labrador Park MRT");
    expect(nearestMrt({ venue_name: "Online via Zoom", address: null })).toBeNull();
    expect(nearestMrt({ venue_name: "TBA", address: null })).toBeNull();
  });

  it("prefers specific address clues over generic brand names", () => {
    expect(nearestMrt({ venue_name: "WeWork", address: "21 Collyer Quay, Raffles Place" })).toBe("Raffles Place MRT");
    expect(nearestMrt({ venue_name: "WeWork", address: "60 Anson Road, Tanjong Pagar" })).toBe("Tanjong Pagar MRT");
  });

  it("matches access and cost filters using ticketAccess semantics", () => {
    const freeOpen = { ticket_price: "Free", is_approval_required: false };
    const freeApproval = { ticket_price: "$0", is_approval_required: true };
    const paid = { ticket_price: "SGD 45", is_approval_required: false };
    const unknown = { ticket_price: null, is_approval_required: false };

    expect(matchesAccessFilter(freeOpen, ["free"])).toBe(true);
    expect(matchesAccessFilter(freeApproval, ["free"])).toBe(true);
    expect(matchesAccessFilter(paid, ["free"])).toBe(false);
    expect(matchesAccessFilter(paid, ["paid"])).toBe(true);
    expect(matchesAccessFilter(unknown, ["paid"])).toBe(false);
    expect(matchesAccessFilter(freeApproval, ["approval"])).toBe(true);
    expect(matchesAccessFilter(freeOpen, ["open"])).toBe(true);
    expect(matchesAccessFilter(freeApproval, ["open"])).toBe(false);
    expect(matchesAccessFilter(unknown, [])).toBe(true);
  });

  it("groups related events by same venue and same Singapore day without duplicates", () => {
    const base = {
      id: "a",
      start_time: "2026-12-28T10:00:00+08:00",
      venue_name: "Lorong AI (One-North)",
      address: "Block 71 Ayer Rajah Crescent",
    };
    const sameVenueSameDay = {
      id: "b",
      start_time: "2026-12-28T18:30:00+08:00",
      venue_name: "Lorong AI (One-North)",
      address: "Block 71 Ayer Rajah Crescent",
    };
    const sameDayOtherVenue = {
      id: "c",
      start_time: "2026-12-28T19:00:00+08:00",
      venue_name: "Suntec Singapore",
      address: "1 Raffles Blvd",
    };
    const nextDay = {
      id: "d",
      start_time: "2026-12-29T10:00:00+08:00",
      venue_name: "Suntec Singapore",
      address: "1 Raffles Blvd",
    };

    expect(singaporeDayKey("2026-12-27T17:00:00Z")).toBe("2026-12-28");
    const rel = relatedEvents(base, [base, sameVenueSameDay, sameDayOtherVenue, nextDay]);
    expect(rel.sameVenue.map((e) => e.id)).toEqual(["b"]);
    expect(rel.sameDay.map((e) => e.id)).toEqual(["c"]);
  });
});
