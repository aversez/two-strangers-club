import { ENTITLEMENT_KEYS, type BillingInterval, type EntitlementKey, type Localized, type MembershipPlan, type PaymentAction, type PaymentProvider, type PaymentStatus, type PlanLimitKey } from "@/domain/membership";
import type { Locale } from "@/i18n";

type Priced = Pick<MembershipPlan, "price_monthly_cents" | "price_yearly_cents">;

/** Yearly billing exists for a plan only when a yearly price was entered. */
export function offersYearly(plan: Pick<MembershipPlan, "price_yearly_cents">): boolean {
  return plan.price_yearly_cents > 0;
}

/** The period a plan is shown with: yearly only where the plan offers it. */
export function shownInterval(plan: Pick<MembershipPlan, "price_yearly_cents">, wanted: BillingInterval): BillingInterval {
  return wanted === "year" && offersYearly(plan) ? "year" : "month";
}

export function planPrice(plan: Priced, interval: BillingInterval): number {
  return interval === "year" ? plan.price_yearly_cents : plan.price_monthly_cents;
}

export type PlanGap = "price" | "benefits";

/** What a paid plan still needs before it can be offered to members. Mirrors `admin_save_plan`. */
export function planGaps(plan: Pick<MembershipPlan, "tier_rank" | "price_monthly_cents" | "benefits">): PlanGap[] {
  if (plan.tier_rank === 0) return [];
  const gaps: PlanGap[] = [];
  if (plan.price_monthly_cents <= 0) gaps.push("price");
  if ((plan.benefits.en ?? []).length === 0) gaps.push("benefits");
  return gaps;
}

export type PlanState = "offered" | "draft" | "hidden";

/** Offered to members, complete but switched off, or a draft that cannot be offered yet. */
export function planState(plan: Pick<MembershipPlan, "tier_rank" | "price_monthly_cents" | "benefits" | "is_active">): PlanState {
  if (planGaps(plan).length > 0) return "draft";
  return plan.is_active ? "offered" : "hidden";
}

/** A daily limit for a member: the plan's own value when it has one, otherwise the club-wide setting. Mirrors `plan_limit`. */
export function effectiveLimit(plan: Pick<MembershipPlan, "limits"> | undefined, key: PlanLimitKey, clubDefault: number): number {
  return plan?.limits[key] ?? clubDefault;
}

/** What the club team may do with a payment in this state. Mirrors `payment_transition` and `admin_settle_payment`. */
export function paymentActions(status: PaymentStatus, provider: PaymentProvider): PaymentAction[] {
  if (provider !== "manual") return [];
  if (status === "initiated") return ["paid", "failed", "cancel"];
  if (status === "succeeded") return ["refund"];
  return [];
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

/** The rights a plan switches on, in display order. */
export function planRights(plan: Pick<MembershipPlan, "entitlements">): EntitlementKey[] {
  return ENTITLEMENT_KEYS.filter((key) => plan.entitlements[key] === true);
}

export function hasRight(rights: readonly string[] | undefined, key: EntitlementKey): boolean {
  return rights?.includes(key) ?? false;
}

export type RightState = "working" | "needs_setup";

/**
 * Whether a right does something today. Extended discovery only has an effect once the club has set
 * how many members the base plan sees (0 = not set); every other right works as soon as it is switched on.
 */
export function rightState(key: EntitlementKey, config: { discoveryBaseLimit: number }): RightState {
  return key === "discovery.extended" && config.discoveryBaseLimit <= 0 ? "needs_setup" : "working";
}

/** Rights of a plan that can honestly be shown as available now. */
export function workingRights(plan: Pick<MembershipPlan, "entitlements">, config: { discoveryBaseLimit: number }): EntitlementKey[] {
  return planRights(plan).filter((key) => rightState(key, config) === "working");
}
