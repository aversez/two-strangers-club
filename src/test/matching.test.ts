import { describe, expect, it } from "vitest";

import { ageOn, computeMatch, type MatchProfile } from "@/lib/matching";

const base: MatchProfile = {
  intentions: ["friendship", "events"],
  interests: ["wine", "art", "travel", "jazz", "cooking"],
  personal_values: ["honesty", "curiosity"],
  travel_styles: ["spontaneous"],
  lifestyle: ["social"],
  languages: ["en", "de"],
  city: "Munich",
  country: "DE",
};
const empty: MatchProfile = { intentions: [], interests: [], personal_values: [], travel_styles: [], lifestyle: [], languages: [], city: null, country: null };

describe("matching", () => {
  it("gives 100% to identical stated preferences", () => {
    expect(computeMatch(base, { ...base }).percent).toBe(100);
  });

  it("shows no percentage when too little information exists", () => {
    expect(computeMatch(base, empty).percent).toBeNull();
    expect(computeMatch(base, { ...empty, interests: ["wine"], languages: ["en"] }).percent).toBeNull();
  });

  it("explains a match with the number of shared interests", () => {
    const { reasons } = computeMatch(base, { ...base, city: "Berlin" });
    expect(reasons).toContainEqual({ kind: "shared_interests", count: 5, items: base.interests });
    expect(reasons).toContainEqual({ kind: "same_country" });
  });

  it("scores nothing in common as 0%", () => {
    const other: MatchProfile = { intentions: ["dating"], interests: ["skiing"], personal_values: ["family"], travel_styles: ["planned"], lifestyle: ["homebody"], languages: ["ro"], city: "Cluj", country: "RO" };
    expect(computeMatch(base, other).percent).toBe(0);
  });
});

describe("18+ rule", () => {
  const today = new Date("2026-12-07T12:00:00");
  it("treats the day before the 18th birthday as 17", () => {
    expect(ageOn("2008-12-08", today)).toBe(17);
  });
  it("treats the 18th birthday as 18", () => {
    expect(ageOn("2008-12-07", today)).toBe(18);
  });
});
