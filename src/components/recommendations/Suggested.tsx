import { Link } from "@tanstack/react-router";
import { Sparkles } from "lucide-react";
import type { ReactNode } from "react";

import { EventCard } from "@/components/events/EventCard";
import { matchFor } from "@/components/members/match";
import { MemberTile } from "@/components/members/MemberTile";
import { Button } from "@/components/ui/button";
import type { EventSummary } from "@/domain/events";
import type { MemberCard } from "@/domain/types";
import { useMe, useSettings } from "@/hooks/use-club";
import { useDismissSuggestion, useSuggestions, type Suggestions } from "@/hooks/use-recommendations";
import { useI18n } from "@/i18n";
import { timeAgo } from "@/lib/time";

/** Says where the suggestions come from; standard (non-AI) suggestions are always named as such. */
export function SuggestionSource({ suggestions }: { suggestions: Suggestions }) {
  const { t, locale } = useI18n();
  const text =
    suggestions.source === "ai" && suggestions.resultAt
      ? t("foryou.source_ai", { when: timeAgo(suggestions.resultAt, locale) })
      : suggestions.aiEnabled
        ? t("foryou.source_standard")
        : t("foryou.source_standard_ai_off");
  return (
    <p className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-2 text-sm text-muted-foreground" data-testid="suggestion-source">
      <Sparkles className="mt-0.5 size-4 text-champagne" />
      <span>{text}</span>
    </p>
  );
}

function Frame({ reason, actions, children }: { reason: string; actions: ReactNode; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="flex min-w-0 flex-col gap-3" data-testid="suggestion">
      {children}
      <div className="rounded-2xl bg-secondary/60 p-4">
        <p className="eyebrow">{t("foryou.why_title")}</p>
        <p className="mt-1 text-sm">{reason}</p>
        <div className="mt-3 flex flex-wrap gap-2">{actions}</div>
      </div>
    </div>
  );
}

export function SuggestedEvent({ event, reason }: { event: EventSummary; reason: string }) {
  const { t } = useI18n();
  const dismiss = useDismissSuggestion();
  return (
    <Frame
      reason={reason}
      actions={
        <>
          <Button type="button" variant="outline" size="sm" className="rounded-full" disabled={dismiss.isPending} onClick={() => dismiss.mutate({ targetKind: "event", targetId: event.id, reason: "hidden", category: null })}>
            {t("foryou.hide")}
          </Button>
          <Button type="button" variant="ghost" size="sm" className="rounded-full text-muted-foreground" disabled={dismiss.isPending} onClick={() => dismiss.mutate({ targetKind: "event", targetId: event.id, reason: "not_interested", category: event.category })}>
            {t("foryou.not_interested_kind")}
          </Button>
        </>
      }
    >
      <EventCard event={event} />
    </Frame>
  );
}

export function SuggestedMember({ card, reason }: { card: MemberCard; reason: string }) {
  const me = useMe();
  const { t } = useI18n();
  const { data: settings } = useSettings();
  const dismiss = useDismissSuggestion();
  return (
    <Frame
      reason={reason}
      actions={
        <Button type="button" variant="outline" size="sm" className="rounded-full" disabled={dismiss.isPending} onClick={() => dismiss.mutate({ targetKind: "member", targetId: card.id, reason: "not_interested", category: null })}>
          {t("foryou.not_interested")}
        </Button>
      }
    >
      <MemberTile card={card} match={matchFor(me, card, settings)} />
    </Frame>
  );
}

/** A short row of suggestions on Discover ("members") or Experiences ("events"); nothing is shown when there is none. */
export function SuggestedStrip({ kind }: { kind: "members" | "events" }) {
  const { t } = useI18n();
  const suggestions = useSuggestions(true);
  const count = kind === "members" ? suggestions.members.length : suggestions.events.length;
  if (count === 0) return null;
  return (
    <section aria-labelledby={`suggested-${kind}`} className="mb-10 rounded-3xl border bg-card p-5 sm:p-6">
      <div className="mb-4 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <div className="min-w-0 space-y-2">
          <h2 id={`suggested-${kind}`} className="text-2xl">
            {t(kind === "members" ? "foryou.strip_members" : "foryou.strip_events")}
          </h2>
          <SuggestionSource suggestions={suggestions} />
        </div>
        <Link to="/for-you" className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground">
          {t("foryou.strip_more")}
        </Link>
      </div>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {kind === "members" ? suggestions.members.slice(0, 3).map(({ card, reason }) => <SuggestedMember key={card.id} card={card} reason={reason} />) : suggestions.events.slice(0, 3).map(({ event, reason }) => <SuggestedEvent key={event.id} event={event} reason={reason} />)}
      </div>
    </section>
  );
}
