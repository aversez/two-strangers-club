import type { AccountType } from "@/domain/types";
import type { Locale } from "@/i18n";

/** Text the club team writes per language; English is the fallback. */
export type Localized<T> = Partial<Record<Locale, T>>;

export type BillingInterval = "month" | "year";
export type SubscriptionInterval = BillingInterval | "complimentary";
export type SubscriptionSource = "staff" | "payment";

/** Online checkout is not connected yet; paid plans are shown but cannot be bought. */
export const ONLINE_PAYMENT_AVAILABLE = false;

export interface MembershipPlan {
  id: string;
  slug: string;
  name: string;
  audience: AccountType;
  /** 0 is the free base plan; a higher number is a higher plan. */
  tier_rank: number;
  tagline: Localized<string>;
  benefits: Localized<string[]>;
  price_monthly_cents: number;
  price_yearly_cents: number;
  monthly_points: number;
  is_active: boolean;
}

/** The plan the signed-in member (or couple) holds now. Interval and source are null on the free base plan. */
export interface MyMembership {
  plan_id: string;
  slug: string;
  name: string;
  audience: AccountType;
  tier_rank: number;
  billing_interval: SubscriptionInterval | null;
  source: SubscriptionSource | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
}

export interface AdminMembership {
  profile_id: string;
  plan_id: string;
  plan_name: string;
  billing_interval: SubscriptionInterval;
  source: SubscriptionSource;
  current_period_end: string | null;
}

export interface PlanInput {
  /** Only read when a plan is created. */
  slug: string;
  audience: AccountType;
  tier_rank: number;
  name: string;
  tagline: Localized<string>;
  benefits: Localized<string[]>;
  price_monthly_cents: number;
  price_yearly_cents: number;
  monthly_points: number;
  is_active: boolean;
}

export interface MembershipGrant {
  profileId: string;
  planId: string;
  /** ISO date-time, or null for no end date. */
  until: string | null;
  note: string;
}
