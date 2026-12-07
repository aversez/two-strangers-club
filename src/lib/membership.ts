import type { BillingInterval, Localized, MembershipPlan } from "@/domain/membership";
import type { Locale } from "@/i18n";

type Priced = Pick<MembershipPlan, "price_monthly_cents" | "price_yearly_cents">;

export function planPrice(plan: Priced, interval: BillingInterval): number {
  return interval === "year" ? plan.price_yearly_cents : plan.price_monthly_cents;
}

/** Whole percent saved by paying yearly instead of twelve monthly payments; 0 when yearly is not cheaper. */
export function yearlySavingPercent(plan: Priced): number {
  const twelveMonths = plan.price_monthly_cents * 12;
  if (twelveMonths <= 0 || plan.price_yearly_cents <= 0 || plan.price_yearly_cents >= twelveMonths) return 0;
  return Math.round((1 - plan.price_yearly_cents / twelveMonths) * 100);
}

export type PlanRelation = "current" | "upgrade" | "downgrade";

/** How a plan compares with the one the member holds. */
export function planRelation(currentRank: number, plan: Pick<MembershipPlan, "tier_rank">): PlanRelation {
  if (plan.tier_rank === currentRank) return "current";
  return plan.tier_rank > currentRank ? "upgrade" : "downgrade";
}

/** Text in the member's language, falling back to English. */
export function localized<T>(value: Localized<T>, locale: Locale, fallback: T): T {
  return value[locale] ?? value.en ?? fallback;
}

/** One benefit per line; blank lines are dropped. */
export function parseBenefitLines(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

/** Plans a member of this account type can be shown, lowest first. A hidden plan is kept only while the member still holds it. */
export function plansFor(plans: readonly MembershipPlan[], audience: MembershipPlan["audience"], currentPlanId: string | null): MembershipPlan[] {
  return plans.filter((plan) => plan.audience === audience && (plan.is_active || plan.id === currentPlanId)).sort((a, b) => a.tier_rank - b.tier_rank);
}
