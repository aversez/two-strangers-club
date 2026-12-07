// Suggestions of experiences and members. Two sources share this file's rules:
// - profile-based: free, computed from what the member chose on the profile and what is published;
// - AI: the member's notes compared by meaning with the same candidates.
// Membership plan and payment are never inputs to what is suggested.
import { z } from "zod";

import type { EventCategory, EventSummary } from "@/domain/events";
import { AI_ERROR_CODES, type AiErrorCode, type AiRecommendations, type EventReason, type RecommendationPick } from "@/domain/recommendations";
import type { AccountType, MemberCard } from "@/domain/types";
import { computeMatch, type MatchProfile, type MatchWeights } from "@/lib/matching";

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
  return cards.filter((card) => card.connection_state === "none" || card.connection_state === "pending_in");
}

export function scoreEvent(profile: SuggestionProfile, event: EventSummary): { score: number; reasons: EventReason[] } {
  const affinity = CATEGORY_AFFINITY[event.category];
  const interests = shared(profile.interests, affinity.interests);
  const intentions = shared(profile.intentions, affinity.intentions);
  const travel = shared(profile.travel_styles, affinity.travel);
  const local = sameCity(profile.city, event.city);
  const reasons: EventReason[] = [];
  if (interests.length) reasons.push({ kind: "interests", items: interests });
  if (intentions.length) reasons.push({ kind: "intentions", items: intentions });
  if (travel.length) reasons.push({ kind: "travel", items: travel });
  if (local) reasons.push({ kind: "same_city" });
  return { score: interests.length * 2 + intentions.length * 2 + travel.length + (local ? 2 : 0), reasons };
}

/** Profile-based experience suggestions: best fit first, sooner first on a tie; experiences with no fit are left out. */
export function suggestEvents(profile: SuggestionProfile, events: EventSummary[], limit: number, now: number = Date.now()): { event: EventSummary; reasons: EventReason[] }[] {
  return eligibleEvents(events, profile.account_type, now)
    .map((event) => ({ event, ...scoreEvent(profile, event) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || new Date(a.event.starts_at).getTime() - new Date(b.event.starts_at).getTime())
    .slice(0, limit)
    .map(({ event, reasons }) => ({ event, reasons }));
}

/** Members ordered by the transparent profile match, best first. */
export function rankMembers(profile: MatchProfile, cards: MemberCard[], weights: MatchWeights | undefined, limit: number): MemberCard[] {
  return eligibleMembers(cards)
    .map((card) => ({ card, percent: computeMatch(profile, card, weights, 1).percent ?? -1 }))
    .sort((a, b) => b.percent - a.percent)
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

/** The asking member: profile choices plus their own notes. */
export function describeQuery(profile: SuggestionProfile, interestsText: string, plansText: string): string {
  return [`A ${profile.account_type} member of a private social club.`, choices(profile), line("Currently into", clip(interestsText, 600)), line("Plans", clip(plansText, 1200))].filter(Boolean).join(" ");
}

/**
 * Another member, as far as the asking member may already see them. Only catalogue choices and the city:
 * no name, age, gender, relationship status, profession, story or photo leaves the app.
 */
export function describeMember(card: MemberCard): string {
  return [`A ${card.account_type} member.`, choices(card)].filter(Boolean).join(" ");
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

/** The rule code inside a database or service error, when it is one of the AI suggestion codes. */
export function aiErrorCode(message: string): AiErrorCode | null {
  const code = /[A-Z][A-Z_]{3,}/.exec(message)?.[0];
  return (AI_ERROR_CODES as readonly string[]).includes(code ?? "") ? (code as AiErrorCode) : null;
}
