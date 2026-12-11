import { describe, expect, it } from "vitest";

import type { MembershipPlan } from "@/domain/membership";
import { localized, parseBenefitLines, planPrice, planRelation, plansFor, yearlySavingPercent, effectiveLimit, paymentActions, planGaps, planState, shownInterval } from "@/lib/membership";

function plan(overrides: Partial<MembershipPlan>): MembershipPlan {
  return { id: "p", slug: "plus", name: "Plus", audience: "individual", tier_rank: 1, tagline: {}, benefits: {}, price_monthly_cents: 1990, price_yearly_cents: 19900, monthly_points: 0, limits: {}, entitlements: {}, is_active: true, ...overrides };
}

describe("membership plans", () => {
  it("charges the monthly or the yearly price depending on the chosen period", () => {
    expect(planPrice(plan({}), "month")).toBe(1990);
    expect(planPrice(plan({}), "year")).toBe(19900);
  });

  it("shows a yearly saving only when a year costs less than twelve months", () => {
    expect(yearlySavingPercent(plan({}))).toBe(17);
    expect(yearlySavingPercent(plan({ price_yearly_cents: 1990 * 12 }))).toBe(0);
    expect(yearlySavingPercent(plan({ price_monthly_cents: 0, price_yearly_cents: 0 }))).toBe(0);
  });

  it("treats a higher plan as an upgrade and a lower one as a downgrade", () => {
    expect(planRelation(1, plan({ tier_rank: 3 }))).toBe("upgrade");
    expect(planRelation(2, plan({ tier_rank: 0 }))).toBe("downgrade");
    expect(planRelation(1, plan({ tier_rank: 1 }))).toBe("current");
  });

  it("offers individuals and couples only their own plans, and a hidden plan only to its holder", () => {
    const plans = [plan({ id: "black", tier_rank: 3 }), plan({ id: "plus" }), plan({ id: "couple", audience: "couple" }), plan({ id: "old", tier_rank: 2, is_active: false })];
    expect(plansFor(plans, "individual", null).map((p) => p.id)).toEqual(["plus", "black"]);
    expect(plansFor(plans, "individual", "old").map((p) => p.id)).toEqual(["plus", "old", "black"]);
    expect(plansFor(plans, "couple", null).map((p) => p.id)).toEqual(["couple"]);
  });

  it("falls back to English when a text is missing in the member's language", () => {
    expect(localized({ en: "Hello", de: "Hallo" }, "de", "")).toBe("Hallo");
    expect(localized({ en: "Hello" }, "ro", "")).toBe("Hello");
    expect(localized({}, "ro", "")).toBe("");
  });

  it("reads one benefit per line and ignores empty lines", () => {
    expect(parseBenefitLines(" Priority booking \n\n  Private memories\n")).toEqual(["Priority booking", "Private memories"]);
  });
});

describe("plan completeness", () => {
  const benefits = { en: ["Extended discovery"] };

  it("keeps a paid plan without a monthly price as a draft, even when switched on", () => {
    expect(planGaps({ tier_rank: 1, price_monthly_cents: 0, benefits })).toEqual(["price"]);
    expect(planState({ tier_rank: 1, price_monthly_cents: 0, benefits, is_active: true })).toBe("draft");
  });

  it("needs at least one benefit in English", () => {
    expect(planGaps({ tier_rank: 2, price_monthly_cents: 4990, benefits: { de: ["Vorteil"] } })).toEqual(["benefits"]);
  });

  it("offers a complete paid plan and never asks the free base plan for a price", () => {
    expect(planState({ tier_rank: 1, price_monthly_cents: 1990, benefits, is_active: true })).toBe("offered");
    expect(planState({ tier_rank: 1, price_monthly_cents: 1990, benefits, is_active: false })).toBe("hidden");
    expect(planGaps({ tier_rank: 0, price_monthly_cents: 0, benefits: {} })).toEqual([]);
  });

  it("shows the monthly price when a plan has no yearly price", () => {
    expect(shownInterval({ price_yearly_cents: 0 }, "year")).toBe("month");
    expect(shownInterval({ price_yearly_cents: 19900 }, "year")).toBe("year");
  });
});

describe("plan limits", () => {
  it("uses the plan's own limit when it has one, otherwise the club default", () => {
    expect(effectiveLimit({ limits: { "connections.daily_request_limit": 15 } }, "connections.daily_request_limit", 5)).toBe(15);
    expect(effectiveLimit({ limits: {} }, "connections.daily_request_limit", 5)).toBe(5);
    expect(effectiveLimit(undefined, "messages.daily_request_limit", 5)).toBe(5);
  });
});

describe("payment states", () => {
  it("lets the team settle an open payment once and refund only a paid one", () => {
    expect(paymentActions("initiated", "manual")).toEqual(["paid", "failed", "cancel"]);
    expect(paymentActions("succeeded", "manual")).toEqual(["refund"]);
    expect(paymentActions("failed", "manual")).toEqual([]);
    expect(paymentActions("cancelled", "manual")).toEqual([]);
    expect(paymentActions("refunded", "manual")).toEqual([]);
  });

  it("never lets the team settle a payment run by the payment provider", () => {
    expect(paymentActions("initiated", "stripe")).toEqual([]);
    expect(paymentActions("succeeded", "stripe")).toEqual([]);
  });
});

describe("launch plans", () => {
  const ai = "ai.daily_recommendation_limit" as const;

  it("gives each tier its own AI updates per day and keeps the plan's other limits", () => {
    const premium = plan({ tier_rank: 2, limits: { [ai]: 10, "connections.daily_request_limit": 15 } });
    expect(effectiveLimit(premium, ai, 1)).toBe(10);
    expect(effectiveLimit(premium, "connections.daily_request_limit", 5)).toBe(15);
    expect(effectiveLimit(plan({ limits: {} }), ai, 1)).toBe(1);
  });

  it("offers a couple its own priced plans, and never an individual's", () => {
    const benefits = { en: ["Everything in Couple Essential"] };
    const couplePlus = plan({ id: "cp", slug: "couple_plus", audience: "couple", price_monthly_cents: 1592, price_yearly_cents: 0, benefits });
    expect(planState(couplePlus)).toBe("offered");
    expect(plansFor([plan({ id: "plus" }), couplePlus], "couple", null).map((entry) => entry.id)).toEqual(["cp"]);
    expect(shownInterval(couplePlus, "year")).toBe("month");
  });

  it("stores the approved launch values: AI updates 1/3/10/30 merged into existing limits, couple price 80% of one individual price", async () => {
    const { readFileSync } = await import("node:fs");
    const sql = readFileSync("drizzle/migrations/0021_launch_plans_individual_and_couple.sql", "utf8");
    expect(sql).toContain("(0, 1), (1, 3), (2, 10), (3, 30)");
    expect(sql).toContain("coalesce(p.limits, '{}'::jsonb) ||");
    for (const [slug, individualCents] of [["couple_plus", 1990], ["couple_premium", 4990], ["couple_black", 9990]] as const) {
      expect(sql).toMatch(new RegExp(`'${slug}', '\\w+', ${Math.round(individualCents * 0.8)}\\)`));
    }
  });
});
