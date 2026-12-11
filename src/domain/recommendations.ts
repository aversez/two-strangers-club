import type { EventCategory } from "@/domain/events";
import type { Locale } from "@/i18n";

/** Longest text a member may write in each field of their notes. Mirrors the checks on `recommendation_briefs`. */
export const BRIEF_LIMITS = { interests: 600, plans: 1200 } as const;
export const MAX_EVENT_PICKS = 4;
export const MAX_MEMBER_PICKS = 6;
/** Members described to the AI service per request; chosen first by the transparent profile match. */
export const MEMBER_CANDIDATES = 40;
export const EVENT_CANDIDATES = 40;

export interface RecommendationPick {
  id: string;
  /** One sentence written by the AI service, or null when it gave none. */
  reason: string | null;
}

/** The last AI suggestions a member received, as stored with their notes. */
export interface AiRecommendations {
  version: 1;
  locale: Locale;
  events: RecommendationPick[];
  members: RecommendationPick[];
}

/** The three groups of declared plans; each has its own visibility. Mirrors the keys of `recommendation_briefs.field_visibility`. */
export const PLAN_FIELDS = ["activities", "event_categories", "travel"] as const;
export type PlanField = (typeof PLAN_FIELDS)[number];
/** Who may see a group of declared plans. "private" is the default: only the member (and their own suggestions). */
export const PLAN_VISIBILITY = ["private", "connections", "members"] as const;
export type PlanVisibility = (typeof PLAN_VISIBILITY)[number];
/** Mirrors the checks on `recommendation_briefs`. */
export const PLAN_LIMITS = { activities: 30, eventCategories: 20, destinations: 300 } as const;

/** What a member declared they want to do. Everything is optional. */
export interface MemberPlans {
  /** Slugs from the interests catalogue. */
  activities: string[];
  eventCategories: EventCategory[];
  /** Places the member plans to go, in their own words. */
  destinations: string;
  /** Approximate period (dates, yyyy-mm-dd); either end may be open. */
  periodFrom: string | null;
  periodTo: string | null;
  openToLocalInvites: boolean;
  visibility: Record<PlanField, PlanVisibility>;
}

export const EMPTY_PLANS: MemberPlans = {
  activities: [],
  eventCategories: [],
  destinations: "",
  periodFrom: null,
  periodTo: null,
  openToLocalInvites: false,
  visibility: { activities: "private", event_categories: "private", travel: "private" },
};

/** The part of another member's plans that their visibility lets this member see. Free text of others is not used. */
export interface VisiblePlans {
  activities: string[];
  eventCategories: string[];
}

/** A suggestion the member removed. "not_interested" on an experience also covers its kind (`category`). */
export interface Dismissal {
  targetKind: "event" | "member";
  targetId: string;
  reason: "hidden" | "not_interested";
  category: string | null;
}

/** A member's own notes for suggestions. */
export interface RecommendationBrief {
  plans: MemberPlans;
  interestsText: string;
  plansText: string;
  /** When the member agreed to AI processing; null means not agreed. */
  aiConsentAt: string | null;
  result: AiRecommendations | null;
  resultAt: string | null;
}

export interface AiAllowance {
  used: number;
  dailyLimit: number;
  /** When the oldest counted update was made; it frees up 24 hours later. Null when none is counted. */
  oldestAt: string | null;
}

export interface AiUsage {
  used: number;
  limit: number;
  left: number;
  percent: number;
  /** When the next update becomes possible; set only while the limit is reached. */
  nextAt: string | null;
}

export const AI_ERROR_CODES = ["AI_DISABLED", "AI_CONSENT_REQUIRED", "AI_LIMIT_REACHED", "AI_BRIEF_EMPTY", "AI_NO_CANDIDATES", "AI_CREDITS", "AI_BUSY", "AI_UNAVAILABLE", "MEMBER_UNAVAILABLE"] as const;
export type AiErrorCode = (typeof AI_ERROR_CODES)[number];

export type AiOutcome = { ok: true; result: AiRecommendations } | { ok: false; code: AiErrorCode };

/** Why the profile-based (non-AI) suggestion lists an experience. */
export type EventReason =
  | { kind: "chosen_kind" }
  | { kind: "destination" }
  | { kind: "period" }
  | { kind: "interests"; items: string[] }
  | { kind: "intentions"; items: string[] }
  | { kind: "travel"; items: string[] }
  | { kind: "same_city" };

/** Why the profile-based suggestion lists a member, from plans both declared and may see. */
export type MemberReason = { kind: "activities"; items: string[] } | { kind: "event_kinds"; items: string[] };
