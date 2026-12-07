import { describe, expect, it } from "vitest";

import type { EventSummary } from "@/domain/events";
import type { MemberCard } from "@/domain/types";
import { aiErrorCode, cosine, describeMember, eligibleEvents, eligibleMembers, parseReasons, parseStoredResult, rankBySimilarity, suggestEvents, type SuggestionProfile } from "@/lib/recommendations";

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
