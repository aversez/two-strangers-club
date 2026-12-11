import type { AccountType } from "@/domain/types";
import type { Locale } from "@/i18n";

/** Text the club team writes per language; English is the fallback. */
export type Localized<T> = Partial<Record<Locale, T>>;

export type BillingInterval = "month" | "year";
export type SubscriptionInterval = BillingInterval | "complimentary";
export type SubscriptionSource = "staff" | "payment";

/** Daily limits a plan can set for its members; a plan without a value uses the club-wide setting. */
export const PLAN_LIMIT_KEYS = ["connections.daily_request_limit", "messages.daily_request_limit", "ai.daily_recommendation_limit"] as const;
export type PlanLimitKey = (typeof PLAN_LIMIT_KEYS)[number];
export type PlanLimits = Partial<Record<PlanLimitKey, number>>;

/**
 * Rights a plan can switch on. Safety, privacy, blocking and reporting are never among them:
 * they are the same on every plan.
 */
export const ENTITLEMENT_KEYS = [
  "discovery.extended",
  "discovery.advanced_filters",
  "matching.insights",
  "events.priority_booking",
  "events.discounts",
  "events.early_access",
  "events.exclusive",
  "events.host",
  "concierge.requests",
] as const;
export type EntitlementKey = (typeof ENTITLEMENT_KEYS)[number];
export type Entitlements = Partial<Record<EntitlementKey, boolean>>;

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
  /** 0 on a paid plan means "not set yet"; such a plan cannot be offered. */
  price_monthly_cents: number;
  /** 0 means yearly billing is not offered. */
  price_yearly_cents: number;
  monthly_points: number;
  limits: PlanLimits;
  entitlements: Entitlements;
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
  cancel_at_period_end: boolean;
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
  limits: PlanLimits;
  entitlements: Entitlements;
  is_active: boolean;
}

export interface MembershipGrant {
  profileId: string;
  planId: string;
  /** ISO date-time, or null for no end date. */
  until: string | null;
  note: string;
}

export const PAYMENT_STATUSES = ["initiated", "succeeded", "failed", "cancelled", "refunded"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];
export type PaymentPurpose = "membership" | "event_booking";
/** "manual" payments are settled by the club team; provider payments only by the provider. */
export type PaymentProvider = "manual" | "stripe";
export type PaymentAction = "paid" | "failed" | "cancel" | "refund";

export interface MemberPayment {
  id: string;
  created_at: string;
  purpose: PaymentPurpose;
  /** Plan name or experience title at the time of payment. */
  description: string;
  billing_interval: BillingInterval | null;
  amount_cents: number;
  status: PaymentStatus;
  settled_at: string | null;
  is_demo: boolean;
}

export interface AdminPayment extends MemberPayment {
  /** Null once the member's account was deleted. */
  profile_id: string | null;
  member_name: string | null;
  provider: PaymentProvider;
}

export interface PlanPaymentInput {
  profileId: string;
  planId: string;
  interval: BillingInterval;
  /** Created once per form; sending it twice opens one payment only. */
  idempotencyKey: string;
}

export const CONCIERGE_STATUSES = ["open", "in_progress", "answered", "closed"] as const;
export type ConciergeStatus = (typeof CONCIERGE_STATUSES)[number];

/** A request a member sent to the club's concierge team. */
export interface ConciergeRequest {
  id: string;
  subject: string;
  details: string;
  status: ConciergeStatus;
  staff_reply: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminConciergeRequest extends ConciergeRequest {
  profile_id: string;
  member_name: string | null;
}
