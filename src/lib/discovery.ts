import type { MemberCard } from "@/domain/types";
import type { MatchResult } from "@/lib/matching";

/** Extra Discover filters for plans with advanced filters. Empty values filter nothing. */
export interface AdvancedFilters {
  interests: string[];
  languages: string[];
  city: string;
  /** Lowest compatibility percentage to show; 0 = any. */
  minMatch: number;
}

export const NO_FILTERS: AdvancedFilters = { interests: [], languages: [], city: "", minMatch: 0 };

export function activeFilterCount(filters: AdvancedFilters): number {
  return (filters.interests.length > 0 ? 1 : 0) + (filters.languages.length > 0 ? 1 : 0) + (filters.city.trim() ? 1 : 0) + (filters.minMatch > 0 ? 1 : 0);
}

type Row = { card: Pick<MemberCard, "interests" | "languages" | "city">; match: Pick<MatchResult, "percent"> };

/**
 * Keeps members who share at least one chosen interest and one chosen language, whose city contains the
 * typed text and whose compatibility reaches the minimum. Only fields the member made visible can match.
 */
export function applyAdvancedFilters<T extends Row>(rows: readonly T[], filters: AdvancedFilters): T[] {
  const city = filters.city.trim().toLowerCase();
  return rows.filter(({ card, match }) => {
    if (filters.interests.length > 0 && !filters.interests.some((slug) => card.interests.includes(slug))) return false;
    if (filters.languages.length > 0 && !filters.languages.some((slug) => card.languages.includes(slug))) return false;
    if (city && !(card.city ?? "").toLowerCase().includes(city)) return false;
    if (filters.minMatch > 0 && (match.percent === null || match.percent < filters.minMatch)) return false;
    return true;
  });
}
