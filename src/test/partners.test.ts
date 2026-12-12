import { it, expect } from "vitest";
import { commission, proposal, stream, onAir } from "@/lib/partners";
const venue = {
  name: "Venue",
  city: "Mainz",
  source: "suggestion",
  kind: "hotel",
  stars: 4,
  terms: true,
  unit: "night",
  capacity: 20,
  cents: 14990,
  notes: "",
};
it("supports hotel tiers and rejects invalid declarations", () => {
  expect(proposal.safeParse(venue).success).toBe(true);
  for (const change of [
    { terms: false },
    { capacity: 0 },
    { stars: 6 },
    { kind: "privateHome" },
    { cents: -1 },
  ])
    expect(proposal.safeParse({ ...venue, ...change }).success).toBe(false);
});
it("splits amounts in integer cents", () => {
  const { fee, net } = commission(2999, 1000);
  expect(fee).toBe(300);
  expect(fee + net).toBe(2999);
});
it("only accepts explicit stream rights, safe identifiers and scheduled windows", () => {
  const s = stream.parse({
    title: "Club live",
    video: "12345678901",
    handle: "club",
    start: "2027-01-02T18:00:00Z",
    minutes: 60,
    rights: true,
  });
  expect(onAir(s, Date.parse(s.start))).toBe(true);
  expect(onAir(s, Date.parse(s.start) + 3600000)).toBe(false);
  expect(stream.safeParse({ ...s, rights: false }).success).toBe(false);
  expect(stream.safeParse({ ...s, video: "../redirect" }).success).toBe(false);
});
