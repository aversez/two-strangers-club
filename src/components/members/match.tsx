import { Sparkles } from "lucide-react";

import type { MemberCard, Me } from "@/domain/types";
import { useI18n } from "@/i18n";
import { computeMatch, type MatchProfile, type MatchReason, type MatchResult } from "@/lib/matching";
import type { PlatformSettings } from "@/services/platform";

export function toMatchProfile(source: Pick<MemberCard, "intentions" | "interests" | "personal_values" | "travel_styles" | "lifestyle" | "languages" | "city" | "country">): MatchProfile {
  return {
    intentions: source.intentions,
    interests: source.interests,
    personal_values: source.personal_values,
    travel_styles: source.travel_styles,
    lifestyle: source.lifestyle,
    languages: source.languages,
    city: source.city,
    country: source.country,
  };
}

export function matchFor(me: Me, card: MemberCard, settings: PlatformSettings | undefined): MatchResult {
  return computeMatch(toMatchProfile(me.profile), toMatchProfile(card), settings?.matchWeights, settings?.matchMinSignals);
}

export function useReasonText(): (reason: MatchReason) => string {
  const { t, opt, list } = useI18n();
  return (reason) => {
    switch (reason.kind) {
      case "shared_interests":
        return reason.count >= 3
          ? t("reason.shared_interests", { count: reason.count })
          : t("reason.shared_interest_one", { items: list(reason.items.map((i) => opt("interests", i).toLowerCase())) });
      case "shared_intentions":
        return t("reason.shared_intentions", { items: list(reason.items.map((i) => opt("intentions", i).toLowerCase())) });
      case "shared_travel":
        return t("reason.shared_travel", { items: list(reason.items.map((i) => opt("travel", i).toLowerCase())) });
      case "shared_values":
        return t("reason.shared_values", { items: list(reason.items.map((i) => opt("values", i).toLowerCase())) });
      case "same_city":
        return t("reason.same_city", { city: reason.city });
      case "same_country":
        return t("reason.same_country");
      case "shared_languages":
        return t("reason.shared_languages", { items: list(reason.items.map((i) => opt("language", i))) });
    }
  };
}

export function MatchReasons({ reasons, limit }: { reasons: MatchReason[]; limit?: number }) {
  const { t } = useI18n();
  const text = useReasonText();
  const shown = limit ? reasons.slice(0, limit) : reasons;
  if (shown.length === 0) return <p className="text-sm text-muted-foreground">{t("discover.no_reasons")}</p>;
  return (
    <ul className="space-y-1.5">
      {shown.map((reason) => (
        <li key={reason.kind} className="flex gap-2 text-sm text-muted-foreground">
          <Sparkles className="mt-0.5 size-3.5 shrink-0 text-champagne" aria-hidden="true" />
          <span>{text(reason)}</span>
        </li>
      ))}
    </ul>
  );
}
