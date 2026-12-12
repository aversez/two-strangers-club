import { describe, it, expect } from "vitest";
import { approvedRounds, displayTime, presets } from "./brief";
describe("shared room game", () => {
  it("starts with the intended group sizes", () =>
    expect(Object.values(presets).map((p) => p[0])).toEqual([1, 2, 4, 8, 6]));
  it("waits for all players", () =>
    expect(approvedRounds([["yes"]], 2, 1)).toEqual([]));
  it("excludes missing, negative and unresolved votes", () =>
    expect(
      approvedRounds(
        [
          ["yes", "yes", "yes", "yes"],
          ["yes", "talk", "no"],
        ],
        2,
        4,
      ),
    ).toEqual([0]));
  it("accepts solo decisions", () =>
    expect(approvedRounds([["no", "yes"]], 1, 2)).toEqual([1]));
  it("uses the full seconds and clamps expiry", () =>
    expect([60100, -1, 610000].map(displayTime)).toEqual([
      "01:01",
      "00:00",
      "10:10",
    ]));
});
