// Suggestions of experiences and members. Two sources share this file's rules:
// - profile-based: free, computed from what the member chose on the profile and what is published;
// - AI: the member's notes compared by meaning with the same candidates.
// Membership plan and payment are never inputs to what is suggested.
import { z } from "zod";

import { EVENT_CATEGORIES, type EventCategory, type EventSummary } from "@/domain/events";
import {
  AI_ERROR_CODES,
  EMPTY_PLANS,
  PLAN_FIELDS,
  PLAN_VISIBILITY,
  type AiErrorCode,
  type AiRecommendations,
  type Dismissal,
  type EventReason,
  type MemberPlans,
  type MemberReason,
  type PlanField,
  type PlanVisibility,
  type RecommendationPick,
  type VisiblePlans,
} from "@/domain/recommendations";
import type { AiAllowance, AiUsage } from "@/domain/recommendations";
import type { AccountType, MemberCard } from "@/domain/types";
import { computeMatch, rankingScore, type MatchProfile, type MatchWeights } from "@/lib/matching";

export interface SuggestionProfile extends MatchProfile {
  account_type: AccountType;
}

interface Affinity {
  interests?: string[];
  intentions?: string[];
  travel?: string[];
}

/** Which profile choices speak for which kind of experience. */
export const CATEGORY_AFFINITY: Record<EventCategory, Affinity> = {
  private_dinner: { interests: ["fine_dining", "wine", "cooking"], intentions: ["conversations", "events"] },
  cocktail_evening: { interests: ["cocktails", "wine", "jazz", "music"], intentions: ["events", "friendship"] },
  exclusive_party: { interests: ["dancing", "music", "fashion", "cocktails"], intentions: ["events"] },
  singles_meetup: { intentions: ["dating", "friendship", "events"] },
  couples_experience: { intentions: ["couple_friendships", "events"] },
  secret_location: { intentions: ["events", "shared_activities"], travel: ["spontaneous", "adventure"] },
  wellness_retreat: { interests: ["wellness", "yoga"], travel: ["wellness_retreats"] },
  luxury_weekend: { interests: ["travel", "fine_dining"], intentions: ["travel_companions"], travel: ["luxury", "city_breaks"] },
  adventure: { interests: ["hiking", "skiing", "sailing", "running"], intentions: ["shared_activities"], travel: ["adventure", "mountains"] },
  cultural: { interests: ["art", "architecture", "theatre", "cinema", "literature", "music", "design", "photography"] },
  group_travel: { interests: ["travel"], intentions: ["travel_companions"], travel: ["city_breaks", "beach", "mountains", "road_trips"] },
  networking: { interests: ["entrepreneurship", "technology"], intentions: ["networking"] },
  private_celebration: { interests: ["dancing", "music"], intentions: ["events"] },
  curated_social: { intentions: ["friendship", "conversations", "shared_activities", "events"] },
};

function shared(a: readonly string[], b: readonly string[] | undefined): string[] {
  if (!b) return [];
  const set = new Set(b);
  return a.filter((x) => set.has(x));
}

function sameCity(a: string | null, b: string | null): boolean {
  return Boolean(a && b && a.trim().toLowerCase() === b.trim().toLowerCase());
}

/** Experiences the member could still join: open, not booked yet, meant for their account type. */
export function eligibleEvents(events: EventSummary[], accountType: AccountType, now: number = Date.now()): EventSummary[] {
  return events.filter(
    (event) =>
      event.status === "published" &&
      event.my_status === null &&
      (event.audience === "everyone" || event.audience === (accountType === "couple" ? "couples" : "individuals")) &&
      new Date(event.starts_at).getTime() > now &&
      (event.registration_deadline === null || new Date(event.registration_deadline).getTime() > now),
  );
}

/** Members worth suggesting: no connection and no introduction sent yet. */
export function eligibleMembers(cards: MemberCard[]): MemberCard[] {
  return cards.filter((card) => !card.is_demo && (card.connection_state === "none" || card.connection_state === "pending_in"));
}

/** True when the member declared at least one thing they want to do. */
export function hasPlans(plans: MemberPlans): boolean {
  return plans.activities.length > 0 || plans.eventCategories.length > 0 || plans.destinations.trim() !== "" || plans.periodFrom !== null || plans.periodTo !== null;
}

/** Experiences left after the member's "hide" and "not interested" choices; the second also removes the same kind. */
export function withoutDismissed(events: EventSummary[], dismissals: readonly Dismissal[]): EventSummary[] {
  const ids = new Set<string>();
  const kinds = new Set<string>();
  for (const dismissal of dismissals) {
    if (dismissal.targetKind !== "event") continue;
    ids.add(dismissal.targetId);
    if (dismissal.reason === "not_interested" && dismissal.category) kinds.add(dismissal.category);
  }
  return events.filter((event) => !ids.has(event.id) && !kinds.has(event.category));
}

function inPeriod(startsAt: string, plans: MemberPlans): boolean {
  if (!plans.periodFrom && !plans.periodTo) return false;
  const day = startsAt.slice(0, 10);
  return (!plans.periodFrom || day >= plans.periodFrom) && (!plans.periodTo || day <= plans.periodTo);
}

function namesCity(destinations: string, city: string | null): boolean {
  const name = (city ?? "").trim().toLowerCase();
  return name.length >= 3 && destinations.toLowerCase().includes(name);
}

/** How well an experience fits: declared plans count most, then the profile choices. Plan and payment are never inputs. */
export function scoreEvent(profile: SuggestionProfile, event: EventSummary, plans: MemberPlans = EMPTY_PLANS): { score: number; reasons: EventReason[] } {
  const affinity = CATEGORY_AFFINITY[event.category];
  const chosenKind = plans.eventCategories.includes(event.category);
  const destination = namesCity(plans.destinations, event.city);
  // The dates alone say nothing about fit; they count only together with a place or a kind the member named.
  const period = (chosenKind || destination) && inPeriod(event.starts_at, plans);
  const interests = shared([...new Set([...profile.interests, ...plans.activities])], affinity.interests);
  const intentions = shared(profile.intentions, affinity.intentions);
  const travel = shared(profile.travel_styles, affinity.travel);
  const local = sameCity(profile.city, event.city);
  const reasons: EventReason[] = [];
  if (chosenKind) reasons.push({ kind: "chosen_kind" });
  if (destination) reasons.push({ kind: "destination" });
  if (period) reasons.push({ kind: "period" });
  if (interests.length) reasons.push({ kind: "interests", items: interests });
  if (intentions.length) reasons.push({ kind: "intentions", items: intentions });
  if (travel.length) reasons.push({ kind: "travel", items: travel });
  if (local) reasons.push({ kind: "same_city" });
  return { score: (chosenKind ? 4 : 0) + (destination ? 3 : 0) + (period ? 1 : 0) + interests.length * 2 + intentions.length * 2 + travel.length + (local ? 2 : 0), reasons };
}

export interface SuggestionInput {
  plans?: MemberPlans;
  dismissals?: readonly Dismissal[];
}

/** Profile-based experience suggestions: best fit first, sooner first on a tie; experiences with no fit are left out. */
export function suggestEvents(profile: SuggestionProfile, events: EventSummary[], limit: number, now: number = Date.now(), input: SuggestionInput = {}): { event: EventSummary; reasons: EventReason[] }[] {
  return withoutDismissed(eligibleEvents(events, profile.account_type, now), input.dismissals ?? [])
    .map((event) => ({ event, ...scoreEvent(profile, event, input.plans) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || new Date(a.event.starts_at).getTime() - new Date(b.event.starts_at).getTime())
    .slice(0, limit)
    .map(({ event, reasons }) => ({ event, reasons }));
}

/** What both members declared, as far as the other one's visibility shows it. */
export function sharedPlans(mine: MemberPlans, theirs: VisiblePlans | undefined): MemberReason[] {
  if (!theirs) return [];
  const activities = shared(mine.activities, theirs.activities);
  const kinds = shared(mine.eventCategories, theirs.eventCategories);
  const reasons: MemberReason[] = [];
  if (activities.length) reasons.push({ kind: "activities", items: activities });
  if (kinds.length) reasons.push({ kind: "event_kinds", items: kinds });
  return reasons;
}

export interface MemberRanking {
  /** Members the database allows to be suggested (both sides eligible and visible to each other); others are dropped. */
  allowedIds?: ReadonlySet<string>;
  plans?: MemberPlans;
  theirPlans?: ReadonlyMap<string, VisiblePlans>;
}

/** Members ordered by the transparent profile match plus shared declared plans, best first. */
export function rankMembers(profile: MatchProfile, cards: MemberCard[], weights: MatchWeights | undefined, limit: number, ranking: MemberRanking = {}): MemberCard[] {
  const { allowedIds, plans, theirPlans } = ranking;
  return eligibleMembers(cards)
    .filter((card) => !allowedIds || allowedIds.has(card.id))
    .map((card) => {
      const common = plans ? sharedPlans(plans, theirPlans?.get(card.id)).reduce((sum, reason) => sum + reason.items.length, 0) : 0;
      return { card, score: rankingScore(computeMatch(profile, card, weights, 1)) + Math.min(common, 4) * 5 };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.card);
}

// ---------- Text sent to the AI service ----------

const words = (slugs: readonly string[]) => slugs.map((slug) => slug.replaceAll("_", " ")).join(", ");
const line = (label: string, value: string) => (value ? `${label}: ${value}.` : "");
const clip = (text: string | null, max: number) => (text ?? "").replace(/\s+/g, " ").trim().slice(0, max);

function choices(source: MatchProfile): string {
  return [
    line("Looking for", words(source.intentions)),
    line("Interests", words(source.interests)),
    line("Travel style", words(source.travel_styles)),
    line("Values", words(source.personal_values)),
    line("Lifestyle", words(source.lifestyle)),
    line("Languages", source.languages.join(", ")),
    line("Based in", [clip(source.city, 60), source.country ?? ""].filter(Boolean).join(", ")),
  ]
    .filter(Boolean)
    .join(" ");
}

/** The asking member: profile choices, declared plans and their own notes. */
export function describeQuery(profile: SuggestionProfile, interestsText: string, plansText: string, plans: MemberPlans = EMPTY_PLANS): string {
  const period = plans.periodFrom || plans.periodTo ? `${plans.periodFrom ?? "open"} to ${plans.periodTo ?? "open"}` : "";
  return [
    `A ${profile.account_type} member of a private social club.`,
    choices(profile),
    line("Wants to do", words(plans.activities)),
    line("Wants experiences of kind", words(plans.eventCategories)),
    line("Plans to go to", clip(plans.destinations, 300)),
    line("Approximate period", period),
    line("Currently into", clip(interestsText, 600)),
    line("Plans", clip(plansText, 1200)),
  ]
    .filter(Boolean)
    .join(" ");
}

/**
 * Another member, as far as the asking member may already see them. Only catalogue choices and the city:
 * no name, age, gender, relationship status, profession, story, photo or free-text plan leaves the app.
 */
export function describeMember(card: MemberCard, plans?: VisiblePlans): string {
  return [`A ${card.account_type} member.`, choices(card), line("Wants to do", words(plans?.activities ?? [])), line("Wants experiences of kind", words(plans?.eventCategories ?? []))].filter(Boolean).join(" ");
}

export function describeEvent(event: EventSummary): string {
  return [
    `${clip(event.title, 120)}.`,
    line("Kind", words([event.category]) + (event.is_signature ? ", signature experience" : "")),
    clip(event.summary, 400),
    line("Where", clip(event.city, 60)),
    line("When", event.starts_at.slice(0, 10)),
    line("For", event.audience),
  ]
    .filter(Boolean)
    .join(" ");
}

// ---------- Ranking by meaning ----------

export function cosine(a: readonly number[], b: readonly number[]): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i += 1) {
    const x = a[i] ?? 0;
    const y = b[i] ?? 0;
    dot += x * y;
    normA += x * x;
    normB += y * y;
  }
  return normA === 0 || normB === 0 ? 0 : dot / Math.sqrt(normA * normB);
}

/** The ids whose vectors are closest to the query, closest first. */
export function rankBySimilarity(query: readonly number[], items: { id: string; vector: readonly number[] }[], limit: number): string[] {
  return items
    .map((item) => ({ id: item.id, score: cosine(query, item.vector) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.id);
}

// ---------- Reading what the AI service and the database return ----------

const reasonsSchema = z.object({ picks: z.array(z.object({ ref: z.string(), reason: z.string() })) });

/** Reasons by reference; anything that is not one of the references we sent is dropped. */
export function parseReasons(text: string, allowedRefs: readonly string[]): Map<string, string> {
  const out = new Map<string, string>();
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return out;
  }
  const parsed = reasonsSchema.safeParse(json);
  if (!parsed.success) return out;
  const allowed = new Set(allowedRefs);
  for (const pick of parsed.data.picks) {
    const reason = pick.reason.replace(/\s+/g, " ").trim().slice(0, 240);
    if (allowed.has(pick.ref) && reason && !out.has(pick.ref)) out.set(pick.ref, reason);
  }
  return out;
}

const pickSchema = z.object({ id: z.string().uuid(), reason: z.string().max(240).nullable() });
const resultSchema = z.object({ version: z.literal(1), locale: z.enum(["en", "de", "ro"]), events: z.array(pickSchema).max(20), members: z.array(pickSchema).max(20) });

/** Stored suggestions, or null when the stored value is missing or not in the expected shape. */
export function parseStoredResult(value: unknown): AiRecommendations | null {
  const parsed = resultSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export function toPicks(ids: string[], reasons: Map<string, string>, refOf: (id: string) => string): RecommendationPick[] {
  return ids.map((id) => ({ id, reason: reasons.get(refOf(id)) ?? null }));
}

const isVisibility = (value: unknown): value is PlanVisibility => typeof value === "string" && (PLAN_VISIBILITY as readonly string[]).includes(value);

/** Visibility per group as stored; anything missing or unknown is private. */
export function parsePlanVisibility(value: unknown): Record<PlanField, PlanVisibility> {
  const source: Record<string, unknown> = value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  const out = { ...EMPTY_PLANS.visibility };
  for (const field of PLAN_FIELDS) {
    const level = source[field];
    if (isVisibility(level)) out[field] = level;
  }
  return out;
}

export function isEventCategory(value: string): value is EventCategory {
  return (EVENT_CATEGORIES as readonly string[]).includes(value);
}

/** The rule code inside a database or service error, when it is one of the AI suggestion codes. */
export function aiErrorCode(message: string): AiErrorCode | null {
  const code = /[A-Z][A-Z_]{3,}/.exec(message)?.[0];
  return (AI_ERROR_CODES as readonly string[]).includes(code ?? "") ? (code as AiErrorCode) : null;
}

/** The AI allowance is counted over a rolling 24 hours. */
export const AI_WINDOW_MS = 24 * 60 * 60 * 1000;

/** What the member is shown about their AI updates: used, limit, and when the next one frees up once the limit is reached. */
export function aiUsage(allowance: AiAllowance): AiUsage {
  const limit = Math.max(0, allowance.dailyLimit);
  const used = Math.max(0, allowance.used);
  const left = Math.max(0, limit - used);
  const percent = limit === 0 ? 100 : Math.min(100, Math.round((used / limit) * 100));
  const nextAt = left === 0 && allowance.oldestAt ? new Date(new Date(allowance.oldestAt).getTime() + AI_WINDOW_MS).toISOString() : null;
  return { used, limit, left, percent, nextAt };
}
