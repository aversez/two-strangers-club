import { Link } from "@tanstack/react-router";
import { Lock, Sparkles } from "lucide-react";

import type { MemberCard, Me } from "@/domain/types";
import { useI18n } from "@/i18n";
import { useMyEntitlements } from "@/hooks/use-membership";
import type { TranslationKey } from "@/i18n/en";
import { computeMatch, type MatchCategory, type MatchProfile, type MatchReason, type MatchResult } from "@/lib/matching";
import { hasRight } from "@/lib/membership";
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

const CATEGORY_LABEL: Record<MatchCategory, TranslationKey> = {
  intentions: "onb.intentions_title",
  interests: "onb.interests_label",
  values: "onb.values_label",
  travel: "onb.travel_label",
  lifestyle: "onb.lifestyle_label",
  languages: "onb.languages",
  location: "opt.field.location",
};

/**
 * Compatibility insights: how each compared area contributes to the match. Shown to plans with the insights right;
 * other plans see what it is and where to find it. Uses only fields the other member made visible.
 */
export function MatchInsights({ match }: { match: MatchResult }) {
  const { t,locale } = useI18n();
  const caveat={en:"Shared stated preferences are not a psychological assessment or a prediction of relationship success.",de:"Gemeinsame angegebene Vorlieben sind kein psychologischer Test und keine Vorhersage für eine Beziehung.",ro:"Preferințele declarate în comun nu reprezintă un test psihologic sau o predicție a succesului unei relații."}[locale];
  const rights = useMyEntitlements();
  if (rights.isPending || match.breakdown.length === 0) return null;
  if (!hasRight(rights.data, "matching.insights")) {
    return (
      <p className="mt-5 flex items-start gap-2 border-t pt-4 text-sm text-muted-foreground" data-testid="insights-locked">
        <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        <span>
          {t("insights.locked")}{" "}
          <Link to="/membership" className="underline underline-offset-4 hover:text-foreground">
            {t("nav.membership")}
          </Link>
        </span>
      </p>
    );
  }
  return (
    <div className="mt-5 border-t pt-4" data-testid="insights">
      <h3 className="text-sm font-medium">{t("insights.title")}</h3>
      <dl className="mt-3 space-y-2.5">
        {match.breakdown.map(({ category, percent }) => (
          <div key={category} className="grid grid-cols-[8rem_minmax(0,1fr)_3rem] items-center gap-3 text-sm">
            <dt className="truncate text-muted-foreground">{t(CATEGORY_LABEL[category])}</dt>
            <dd className="h-1.5 overflow-hidden rounded-full bg-accent">
              <span className="block h-full rounded-full bg-champagne" style={{ width: `${percent}%` }} />
            </dd>
            <dd className="text-right tabular-nums">{percent}%</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs text-muted-foreground">{t("insights.note")} {caveat}</p>
    </div>
  );
}
