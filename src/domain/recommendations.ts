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

/** A member's own notes for suggestions. */
export interface RecommendationBrief {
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
}

export const AI_ERROR_CODES = ["AI_DISABLED", "AI_CONSENT_REQUIRED", "AI_LIMIT_REACHED", "AI_BRIEF_EMPTY", "AI_NO_CANDIDATES", "AI_CREDITS", "AI_BUSY", "AI_UNAVAILABLE", "MEMBER_UNAVAILABLE"] as const;
export type AiErrorCode = (typeof AI_ERROR_CODES)[number];

export type AiOutcome = { ok: true; result: AiRecommendations } | { ok: false; code: AiErrorCode };

/** Why the profile-based (non-AI) suggestion lists an experience. */
export type EventReason = { kind: "interests"; items: string[] } | { kind: "intentions"; items: string[] } | { kind: "travel"; items: string[] } | { kind: "same_city" };
