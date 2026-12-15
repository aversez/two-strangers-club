// Transparent, explainable matching. Uses only what members stated themselves; membership tier and
// payment are never inputs. Weights come from platform settings (matching.weights).

export interface MatchProfile {
  intentions: string[];
  interests: string[];
  personal_values: string[];
  travel_styles: string[];
  lifestyle: string[];
  languages: string[];
  city: string | null;
  country: string | null;
}

export type MatchCategory = "intentions" | "interests" | "values" | "travel" | "lifestyle" | "languages" | "location";
export type MatchWeights = Record<MatchCategory, number>;

export const DEFAULT_MATCH_WEIGHTS: MatchWeights = {
  intentions: 30,
  interests: 25,
  values: 15,
  travel: 10,
  lifestyle: 8,
  languages: 7,
  location: 5,
};

export type MatchReason =
  | { kind: "shared_interests"; count: number; items: string[] }
  | { kind: "shared_intentions"; items: string[] }
  | { kind: "shared_travel"; items: string[] }
  | { kind: "shared_values"; items: string[] }
  | { kind: "shared_languages"; items: string[] }
  | { kind: "same_city"; city: string }
  | { kind: "same_country" };

export interface MatchResult {
  /** null when too little comparable information exists to show an honest percentage */
  percent: number | null;
  reasons: MatchReason[];
  /** Score per category that could be compared (0-100), strongest weight first. Shown as compatibility insights. */
  breakdown: { category: MatchCategory; percent: number }[];
}

function shared(a: string[], b: string[]): string[] {
  const set = new Set(b);
  return [...new Set(a)].filter((x) => set.has(x));
}

function overlapScore(a: string[], b: string[]): number | null {
  const left=[...new Set(a)],right=[...new Set(b)];
  if (left.length === 0 || right.length === 0) return null;
  // Symmetric overlap: a single shared preference cannot cover an otherwise broad list.
  return (2*shared(left,right).length)/(left.length+right.length);
}

function locationScore(me: MatchProfile, other: MatchProfile): number | null {
  if (!me.country || !other.country) return null;
  if (me.country !== other.country) return 0;
  if (me.city && other.city && me.city.trim().toLowerCase() === other.city.trim().toLowerCase()) return 1;
  return 0.5;
}

export function computeMatch(me: MatchProfile, other: MatchProfile, weights: MatchWeights = DEFAULT_MATCH_WEIGHTS, minSignals = 3): MatchResult {
  const langScore = me.languages.length && other.languages.length ? (shared(me.languages, other.languages).length > 0 ? 1 : 0) : null;
  const scores: Record<MatchCategory, number | null> = {
    intentions: overlapScore(me.intentions, other.intentions),
    interests: overlapScore(me.interests, other.interests),
    values: overlapScore(me.personal_values, other.personal_values),
    travel: overlapScore(me.travel_styles, other.travel_styles),
    lifestyle: overlapScore(me.lifestyle, other.lifestyle),
    languages: langScore,
    location: locationScore(me, other),
  };

  let total = 0;
  let weightSum = 0;
  let signals = 0;
  for (const category of Object.keys(scores) as MatchCategory[]) {
    const score = scores[category];
    if (score === null || !Number.isFinite(weights[category]) || weights[category]<=0) continue;
    signals += 1;
    total += score * weights[category];
    weightSum += weights[category];
  }
  const percent = signals >= minSignals && weightSum > 0 ? Math.round((total / weightSum) * 100) : null;

  const reasons: MatchReason[] = [];
  const intentions = shared(me.intentions, other.intentions);
  if (intentions.length) reasons.push({ kind: "shared_intentions", items: intentions });
  const interests = shared(me.interests, other.interests);
  if (interests.length) reasons.push({ kind: "shared_interests", count: interests.length, items: interests });
  const travel = shared(me.travel_styles, other.travel_styles);
  if (travel.length) reasons.push({ kind: "shared_travel", items: travel });
  const values = shared(me.personal_values, other.personal_values);
  if (values.length) reasons.push({ kind: "shared_values", items: values });
  if (scores.location === 1 && other.city) reasons.push({ kind: "same_city", city: other.city });
  else if (scores.location === 0.5) reasons.push({ kind: "same_country" });
  const languages = shared(me.languages, other.languages);
  if (languages.length) reasons.push({ kind: "shared_languages", items: languages });

  const breakdown = (Object.keys(scores) as MatchCategory[])
    .flatMap((category) => {
      const score = scores[category];
      return score === null ? [] : [{ category, percent: Math.round(score * 100) }];
    })
    .sort((a, b) => weights[b.category] - weights[a.category]);

  return { percent, reasons, breakdown };
}

export function parseMatchWeights(value: unknown): MatchWeights {
  const result = { ...DEFAULT_MATCH_WEIGHTS };
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    for (const key of Object.keys(result) as MatchCategory[]) {
      const candidate = record[key];
      if (typeof candidate === "number" && Number.isFinite(candidate) && candidate >= 0 && candidate <= 1000) result[key] = candidate;
    }
  }
  return result;
}

/** Ranking heuristic, not a probability of relationship success. Sparse profiles carry less evidence. */
export function rankingScore(match:MatchResult):number {
  if(match.percent===null)return -1;
  return match.percent*(0.6+0.4*Math.min(7,match.breakdown.length)/7);
}
/** Age in whole years on a given day; used for the 18+ rule in the sign-up form. */
export function ageOn(dateOfBirth: string, today: Date = new Date()): number {
  const dob = new Date(`${dateOfBirth}T00:00:00`);
  let age = today.getFullYear() - dob.getFullYear();
  const beforeBirthday = today.getMonth() < dob.getMonth() || (today.getMonth() === dob.getMonth() && today.getDate() < dob.getDate());
  if (beforeBirthday) age -= 1;
  return age;
}
