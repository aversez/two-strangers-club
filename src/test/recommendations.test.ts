import { describe, expect, it } from "vitest";

import type { EventSummary } from "@/domain/events";
import { EMPTY_PLANS, type Dismissal, type MemberPlans } from "@/domain/recommendations";
import type { MemberCard } from "@/domain/types";
import {
  aiUsage,
  aiErrorCode,
  cosine,
  describeMember,
  describeQuery,
  eligibleEvents,
  eligibleMembers,
  hasPlans,
  parsePlanVisibility,
  parseReasons,
  parseStoredResult,
  rankBySimilarity,
  rankMembers,
  sharedPlans,
  suggestEvents,
  withoutDismissed,
  type SuggestionProfile,
} from "@/lib/recommendations";

const NOW = new Date("2027-01-01T12:00:00Z").getTime();

const me: SuggestionProfile = {
  account_type: "individual",
  intentions: ["friendship", "events"],
  interests: ["jazz", "wine", "hiking"],
  personal_values: [],
  travel_styles: ["mountains"],
  lifestyle: [],
  languages: ["en"],
  city: "Vienna",
  country: "AT",
};

function event(overrides: Partial<EventSummary>): EventSummary {
  return {
    id: "00000000-0000-4000-8000-000000000001",
    title: "Evening",
    summary: "",
    category: "cultural",
    is_signature: false,
    cover_image: null,
    city: "Munich",
    area: null,
    starts_at: "2027-02-01T18:00:00Z",
    ends_at: null,
    registration_deadline: null,
    capacity: 10,
    seats_taken: 0,
    price_cents: 0,
    audience: "everyone",
    booking_mode: "instant",
    status: "published",
    is_demo: false,
    my_status: null,
    my_booking_id: null,
    member_discount_percent: 0,
    my_price_cents: 0,
    early_access_until: null,
    is_exclusive: false,
    plan_lock: null,
    ...overrides,
  };
}

function card(overrides: Partial<MemberCard>): MemberCard {
  return {
    id: "m",
    account_type: "individual",
    display_name: "Clara Secret",
    partner_name: null,
    age: 34,
    partner_age: null,
    gender: "woman",
    city: "Vienna",
    country: "AT",
    languages: ["en"],
    profession: "Surgeon",
    bio: "My private story",
    relationship_status: "single",
    personality: [],
    interests: ["jazz"],
    lifestyle: [],
    travel_styles: [],
    personal_values: [],
    intentions: ["friendship"],
    avatar_url: "photo.jpg",
    photos: [],
    is_demo: false,
    liked: false,
    saved: false,
    connection_state: "none",
    request_id: null,
    ...overrides,
  };
}

describe("profile-based suggestions", () => {
  it("offers only experiences the member can still join", () => {
    const list = [
      event({ id: "open" }),
      event({ id: "booked", my_status: "confirmed" }),
      event({ id: "couples", audience: "couples" }),
      event({ id: "past", starts_at: "2026-12-01T18:00:00Z" }),
      event({ id: "closed", registration_deadline: "2026-12-31T00:00:00Z" }),
      event({ id: "cancelled", status: "cancelled" }),
    ];
    expect(eligibleEvents(list, "individual", NOW).map((e) => e.id)).toEqual(["open"]);
    expect(eligibleEvents(list, "couple", NOW).map((e) => e.id)).toEqual(["open", "couples"]);
  });

  it("ranks experiences by what the member chose on the profile and says why", () => {
    const list = [event({ id: "network", category: "networking" }), event({ id: "hike", category: "adventure" }), event({ id: "cocktail", category: "cocktail_evening", city: "vienna" })];
    const result = suggestEvents(me, list, 4, NOW);
    // cocktail: jazz + wine (4) + friendship + events (4) + same city (2); hike: hiking (2) + mountains (1); networking: no fit, left out
    expect(result.map((entry) => entry.event.id)).toEqual(["cocktail", "hike"]);
    expect(result[0]?.reasons[0]).toEqual({ kind: "interests", items: ["jazz", "wine"] });
  });

  it("does not suggest members already connected or already asked", () => {
    const cards = [card({ id: "new" }), card({ id: "asked", connection_state: "pending_out" }), card({ id: "friend", connection_state: "connected" }), card({ id: "wants", connection_state: "pending_in" })];
    expect(eligibleMembers(cards).map((c) => c.id)).toEqual(["new", "wants"]);
  });
});

describe("AI suggestions", () => {
  it("describes another member without name, age, gender, profession, story, status or photo", () => {
    const text = describeMember(card({}));
    for (const secret of ["Clara", "Secret", "34", "woman", "Surgeon", "private story", "single", "photo.jpg"]) expect(text).not.toContain(secret);
    expect(text).toContain("jazz");
    expect(text).toContain("Vienna");
  });

  it("ranks by closeness of meaning", () => {
    expect(cosine([1, 0], [1, 0])).toBeCloseTo(1);
    expect(cosine([1, 0], [0, 1])).toBeCloseTo(0);
    expect(cosine([1, 0], [0, 0])).toBe(0);
    expect(rankBySimilarity([1, 0], [{ id: "far", vector: [0, 1] }, { id: "near", vector: [0.9, 0.1] }, { id: "mid", vector: [0.5, 0.5] }], 2)).toEqual(["near", "mid"]);
  });

  it("keeps only reasons for the references that were sent", () => {
    const raw = JSON.stringify({ picks: [{ ref: "e1", reason: "  Fits   your jazz plans. " }, { ref: "x9", reason: "Injected" }, { ref: "m1", reason: "" }] });
    expect([...parseReasons(raw, ["e1", "m1"])]).toEqual([["e1", "Fits your jazz plans."]]);
    expect(parseReasons("not json", ["e1"]).size).toBe(0);
  });

  it("rejects stored suggestions that are not in the expected shape", () => {
    const ok = { version: 1, locale: "ro", events: [{ id: "00000000-0000-4000-8000-000000000001", reason: null }], members: [] };
    expect(parseStoredResult(ok)).toEqual(ok);
    expect(parseStoredResult({ ...ok, events: [{ id: "not-an-id", reason: null }] })).toBeNull();
    expect(parseStoredResult(null)).toBeNull();
  });

  it("reads the daily limit rule from a database error", () => {
    expect(aiErrorCode("AI_LIMIT_REACHED")).toBe("AI_LIMIT_REACHED");
    expect(aiErrorCode("permission denied")).toBeNull();
  });
});

describe("declared interests and plans", () => {
  const plans: MemberPlans = { ...EMPTY_PLANS, activities: ["sailing"], eventCategories: ["networking"], destinations: "Lisbon and Munich", periodFrom: "2027-01-20", periodTo: "2027-02-10" };

  it("puts an experience of a chosen kind, in a planned place and period, first and says why", () => {
    const list = [event({ id: "cocktail", category: "cocktail_evening", city: "Vienna" }), event({ id: "network", category: "networking", city: "Munich", starts_at: "2027-02-01T18:00:00Z" })];
    const result = suggestEvents(me, list, 4, NOW, { plans });
    // cocktail: jazz + wine (4) + friendship + events (4) + same city (2) = 10; network: chosen kind (4) + planned place (3) + within period (1) = 8
    expect(result.map((entry) => entry.event.id)).toEqual(["cocktail", "network"]);
    expect(result[1]?.reasons.map((reason) => reason.kind)).toEqual(["chosen_kind", "destination", "period"]);
    // without plans the networking evening does not fit this profile at all
    expect(suggestEvents(me, list, 4, NOW).map((entry) => entry.event.id)).toEqual(["cocktail"]);
  });

  it("does not suggest an experience only because its date falls in the planned period", () => {
    const onlyPeriod: MemberPlans = { ...EMPTY_PLANS, periodFrom: "2027-01-20", periodTo: "2027-02-10" };
    expect(suggestEvents({ ...me, interests: [], intentions: [], travel_styles: [], city: null }, [event({ id: "network", category: "networking" })], 4, NOW, { plans: onlyPeriod })).toEqual([]);
  });

  it("counts a wanted activity like a profile interest", () => {
    const result = suggestEvents({ ...me, interests: [], intentions: [], travel_styles: [], city: null }, [event({ id: "sail", category: "adventure" })], 4, NOW, { plans: { ...EMPTY_PLANS, activities: ["sailing"] } });
    expect(result[0]?.reasons).toEqual([{ kind: "interests", items: ["sailing"] }]);
  });

  it("hide removes one experience; not interested also removes its kind", () => {
    const list = [event({ id: "a", category: "cultural" }), event({ id: "b", category: "cultural" }), event({ id: "c", category: "adventure" }), event({ id: "d", category: "adventure" })];
    const dismissals: Dismissal[] = [
      { targetKind: "event", targetId: "a", reason: "hidden", category: null },
      { targetKind: "event", targetId: "c", reason: "not_interested", category: "adventure" },
      { targetKind: "member", targetId: "b", reason: "not_interested", category: null },
    ];
    expect(withoutDismissed(list, dismissals).map((e) => e.id)).toEqual(["b"]);
  });

  it("suggests only members the database allows, and lifts those with shared visible plans", () => {
    const cards = [card({ id: "allowed" }), card({ id: "shared" }), card({ id: "not-allowed" })];
    const theirPlans = new Map([
      ["shared", { activities: ["sailing"], eventCategories: [] }],
      ["not-allowed", { activities: ["sailing"], eventCategories: ["networking"] }],
    ]);
    const ranked = rankMembers(me, cards, undefined, 10, { allowedIds: new Set(["allowed", "shared"]), plans, theirPlans });
    expect(ranked.map((c) => c.id)).toEqual(["shared", "allowed"]);
  });

  it("names only plans both members declared", () => {
    expect(sharedPlans(plans, { activities: ["sailing", "yoga"], eventCategories: ["cultural"] })).toEqual([{ kind: "activities", items: ["sailing"] }]);
    expect(sharedPlans(plans, undefined)).toEqual([]);
  });

  it("sends the member's own plans to the AI service, and of others only catalogue choices", () => {
    const query = describeQuery(me, "", "", plans);
    expect(query).toContain("sailing");
    expect(query).toContain("Lisbon");
    expect(query).toContain("2027-01-20");
    const other = describeMember(card({}), { activities: ["yoga"], eventCategories: ["cultural"] });
    expect(other).toContain("yoga");
    expect(other).toContain("cultural");
    for (const secret of ["Clara", "34", "Surgeon", "private story"]) expect(other).not.toContain(secret);
  });

  it("treats missing or unknown visibility as private", () => {
    expect(parsePlanVisibility({ activities: "members", travel: "everyone" })).toEqual({ activities: "members", event_categories: "private", travel: "private" });
    expect(parsePlanVisibility(null)).toEqual(EMPTY_PLANS.visibility);
    expect(hasPlans(EMPTY_PLANS)).toBe(false);
    expect(hasPlans({ ...EMPTY_PLANS, openToLocalInvites: true })).toBe(false);
  });
});

describe("AI update allowance shown to the member", () => {
  it("shows used and left against the plan limit (Plus: 3 per day)", () => {
    expect(aiUsage({ used: 1, dailyLimit: 3, oldestAt: "2026-12-11T10:00:00.000Z" })).toEqual({ used: 1, limit: 3, left: 2, percent: 33, nextAt: null });
  });

  it("names when the next update frees up once the limit is reached: 24 hours after the oldest counted one", () => {
    const usage = aiUsage({ used: 1, dailyLimit: 1, oldestAt: "2026-12-11T10:00:00.000Z" });
    expect(usage.left).toBe(0);
    expect(usage.nextAt).toBe("2026-12-12T10:00:00.000Z");
  });

  it("never shows a negative remainder after a plan change to a lower limit", () => {
    expect(aiUsage({ used: 5, dailyLimit: 3, oldestAt: null })).toMatchObject({ left: 0, percent: 100, nextAt: null });
  });
});
