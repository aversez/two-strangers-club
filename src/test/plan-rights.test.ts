import { describe, expect, it } from "vitest";

import type { MemberCard } from "@/domain/types";
import { applyAdvancedFilters, NO_FILTERS } from "@/lib/discovery";
import { bookingOption, selfCheckInState } from "@/lib/events";
import { planRights, rightState, workingRights } from "@/lib/membership";
import { isPlaceValid, minutesLeft } from "@/lib/presence";

const now = new Date("2027-01-20T18:30:00Z").getTime();
const event = { status: "published", starts_at: "2027-01-25T19:00:00Z", registration_deadline: null, audience: "everyone", booking_mode: "instant", capacity: 8, seats_taken: 3 } as const;

describe("plan rights", () => {
  it("lists only the rights a plan switches on", () => {
    expect(planRights({ entitlements: { "discovery.advanced_filters": true, "events.discounts": false } })).toEqual(["discovery.advanced_filters"]);
  });

  it("does not show extended discovery as working until the club sets the base size", () => {
    expect(rightState("discovery.extended", { discoveryBaseLimit: 0 })).toBe("needs_setup");
    expect(rightState("discovery.extended", { discoveryBaseLimit: 12 })).toBe("working");
    expect(workingRights({ entitlements: { "discovery.extended": true, "matching.insights": true } }, { discoveryBaseLimit: 0 })).toEqual(["matching.insights"]);
  });

  it("keeps exclusive and early-access experiences closed to plans without the right", () => {
    expect(bookingOption({ ...event, plan_lock: "exclusive" }, "individual", now)).toBe("plan_exclusive");
    expect(bookingOption({ ...event, plan_lock: "early_access" }, "individual", now)).toBe("early_access");
    expect(bookingOption({ ...event, plan_lock: null }, "individual", now)).toBe("book");
  });
});

describe("self check-in at an experience", () => {
  const guest = { my_status: "confirmed", checked_in_at: null, checkin_opens_at: "2027-01-20T18:00:00Z", checkin_closes_at: "2027-01-20T22:00:00Z" } as const;

  it("is open only inside the experience's time window", () => {
    expect(selfCheckInState(guest, now)).toBe("open");
    expect(selfCheckInState(guest, new Date("2027-01-20T17:00:00Z").getTime())).toBe("not_open");
    expect(selfCheckInState(guest, new Date("2027-01-20T23:00:00Z").getTime())).toBe("closed");
  });

  it("needs a confirmed place and an arrival code on the experience", () => {
    expect(selfCheckInState({ ...guest, my_status: "awaiting_payment" }, now)).toBe("unavailable");
    expect(selfCheckInState({ ...guest, checkin_opens_at: null, checkin_closes_at: null }, now)).toBe("unavailable");
    expect(selfCheckInState({ ...guest, checked_in_at: "2027-01-20T18:10:00Z" }, now)).toBe("done");
  });
});

describe("check-in at a place", () => {
  it("ends by itself: two hours leave 120 minutes, then nothing", () => {
    expect(minutesLeft("2027-01-20T20:30:00Z", now)).toBe(120);
    expect(minutesLeft("2027-01-20T18:00:00Z", now)).toBe(0);
  });

  it("needs a place and a city typed by the member", () => {
    expect(isPlaceValid({ placeName: "Bar Lume", city: "Berlin" })).toBe(true);
    expect(isPlaceValid({ placeName: " ", city: "Berlin" })).toBe(false);
  });
});

describe("advanced discovery filters", () => {
  const row = (interests: string[], languages: string[], city: string | null, percent: number | null) => ({ card: { interests, languages, city } as Pick<MemberCard, "interests" | "languages" | "city">, match: { percent } });
  const rows = [row(["wine", "art"], ["en"], "Berlin", 82), row(["jazz"], ["de"], "Wien", 45), row([], [], null, null)];

  it("filters nothing when no filter is set", () => {
    expect(applyAdvancedFilters(rows, NO_FILTERS)).toHaveLength(3);
  });

  it("keeps members matching every chosen filter", () => {
    expect(applyAdvancedFilters(rows, { ...NO_FILTERS, interests: ["wine"] })).toEqual([rows[0]]);
    expect(applyAdvancedFilters(rows, { ...NO_FILTERS, city: "wie" })).toEqual([rows[1]]);
    expect(applyAdvancedFilters(rows, { ...NO_FILTERS, minMatch: 60 })).toEqual([rows[0]]);
  });
});
