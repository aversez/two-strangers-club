import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarHeart, Lock, Sparkles, Users } from "lucide-react";
import { useState } from "react";

import { EmptyState, PageHeader, Tag } from "@/components/common/controls";
import { EventCard } from "@/components/events/EventCard";
import { matchFor } from "@/components/members/match";
import { MemberTile } from "@/components/members/MemberTile";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import type { EventSummary } from "@/domain/events";
import { BRIEF_LIMITS, MAX_EVENT_PICKS, MAX_MEMBER_PICKS, type EventReason, type RecommendationBrief } from "@/domain/recommendations";
import type { MemberCard } from "@/domain/types";
import { useDiscoverCards, useMe, useSettings } from "@/hooks/use-club";
import { useEvents } from "@/hooks/use-events";
import { useAiAllowance, useBrief, useDeleteBrief, useSaveBrief, useSuggestedCards } from "@/hooks/use-recommendations";
import { useI18n } from "@/i18n";
import { rankMembers, suggestEvents } from "@/lib/recommendations";
import { timeAgo } from "@/lib/time";

export const Route = createFileRoute("/_authenticated/_app/for-you")({
  head: () => ({ meta: [{ title: "For you — TWO STRANGERS" }] }),
  component: ForYouPage,
});

function useEventReasonText(): (reason: EventReason) => string {
  const { t, opt, list } = useI18n();
  return (reason) => {
    switch (reason.kind) {
      case "interests":
        return t("foryou.event_reason.interests", { items: list(reason.items.map((slug) => opt("interests", slug))) });
      case "intentions":
        return t("foryou.event_reason.intentions", { items: list(reason.items.map((slug) => opt("intentions", slug))) });
      case "travel":
        return t("foryou.event_reason.travel", { items: list(reason.items.map((slug) => opt("travel", slug))) });
      case "same_city":
        return t("foryou.event_reason.same_city");
    }
  };
}

function BriefForm({ brief, aiEnabled }: { brief: RecommendationBrief | null; aiEnabled: boolean }) {
  const me = useMe();
  const { t, opt } = useI18n();
  const allowance = useAiAllowance(aiEnabled);
  const save = useSaveBrief();
  const remove = useDeleteBrief();
  const [interestsText, setInterestsText] = useState(brief?.interestsText ?? "");
  const [plansText, setPlansText] = useState(brief?.plansText ?? "");
  const [consent, setConsent] = useState(Boolean(brief?.aiConsentAt));

  const hasText = interestsText.trim().length > 0 || plansText.trim().length > 0;
  const left = allowance.data ? Math.max(0, allowance.data.dailyLimit - allowance.data.used) : null;
  const limitReached = left === 0;
  const input = { interestsText, plansText, consent, consentedAt: brief?.aiConsentAt ?? null };
  const asking = save.isPending && save.variables.askAi;

  return (
    <section aria-labelledby="brief-title" className="rounded-3xl border bg-card p-6 sm:p-8">
      <h2 id="brief-title" className="text-2xl">
        {t("foryou.brief_title")}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">{t("foryou.brief_text")}</p>

      <div className="mt-6 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <p className="eyebrow">{t("foryou.profile_interests")}</p>
        <Link to="/profile" className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
          {t("foryou.edit_profile")}
        </Link>
      </div>
      {me.profile.interests.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">{t("foryou.profile_empty")}</p>
      ) : (
        <div className="mt-2 flex flex-wrap gap-2">
          {me.profile.interests.map((slug) => (
            <Tag key={slug}>{opt("interests", slug)}</Tag>
          ))}
        </div>
      )}

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="brief-interests">{t("foryou.interests_label")}</Label>
          <Textarea id="brief-interests" rows={4} maxLength={BRIEF_LIMITS.interests} placeholder={t("foryou.interests_placeholder")} value={interestsText} onChange={(event) => setInterestsText(event.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="brief-plans">{t("foryou.plans_label")}</Label>
          <Textarea id="brief-plans" rows={4} maxLength={BRIEF_LIMITS.plans} placeholder={t("foryou.plans_placeholder")} value={plansText} onChange={(event) => setPlansText(event.target.value)} />
        </div>
      </div>

      {aiEnabled ? (
        <div className="mt-5 grid grid-cols-[auto_minmax(0,1fr)] gap-3">
          <Checkbox id="brief-consent" className="mt-0.5" checked={consent} onCheckedChange={(value) => setConsent(value === true)} />
          <div className="min-w-0">
            <Label htmlFor="brief-consent" className="leading-snug">
              {t("foryou.consent")}
            </Label>
            <p className="mt-1 text-xs text-muted-foreground">{t("foryou.consent_hint")}</p>
          </div>
        </div>
      ) : (
        <p className="mt-5 text-sm text-muted-foreground">{t("foryou.ai_off")}</p>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-3">
        {aiEnabled && (
          <Button type="button" className="h-11 rounded-full px-6" disabled={save.isPending || !hasText || !consent || limitReached || left === null} onClick={() => save.mutate({ ...input, askAi: true })}>
            <Sparkles /> {t("foryou.ask_ai")}
          </Button>
        )}
        <Button type="button" variant="outline" className="h-11 rounded-full px-6" disabled={save.isPending || (!hasText && !brief)} onClick={() => save.mutate({ ...input, askAi: false })}>
          {t("foryou.save")}
        </Button>
        {brief && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button type="button" variant="ghost" className="h-11 rounded-full px-4 text-muted-foreground" disabled={save.isPending || remove.isPending}>
                {t("foryou.delete")}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t("foryou.delete_title")}</AlertDialogTitle>
                <AlertDialogDescription>{t("foryou.delete_text")}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
                <AlertDialogAction onClick={() => remove.mutate()}>{t("foryou.delete")}</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>

      {aiEnabled && (
        <p className="mt-3 text-sm text-muted-foreground" role="status">
          {asking ? (
            t("foryou.asking")
          ) : limitReached ? (
            <>
              {t("foryou.limit_reached")}{" "}
              <Link to="/membership" className="underline underline-offset-4 hover:text-foreground">
                {t("foryou.see_plans")}
              </Link>
            </>
          ) : left !== null && allowance.data ? (
            t("foryou.allowance", { left, limit: allowance.data.dailyLimit })
          ) : null}
        </p>
      )}
    </section>
  );
}

function Suggestion({ reason, children }: { reason: string | null; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-3">
      {children}
      {reason && <p className="px-1 text-sm text-muted-foreground">{reason}</p>}
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 3 }, (_, i) => (
        <Skeleton key={i} className="h-72 rounded-3xl" />
      ))}
    </div>
  );
}

function Suggestions({ brief }: { brief: RecommendationBrief | null }) {
  const me = useMe();
  const { t, locale } = useI18n();
  const { data: settings } = useSettings();
  const events = useEvents();
  const cards = useDiscoverCards(true);
  const ai = brief?.result ?? null;
  const aiCards = useSuggestedCards(ai?.members.map((pick) => pick.id) ?? []);
  const eventReason = useEventReasonText();

  const profile = { ...me.profile, account_type: me.profile.account_type };
  const byProfile = suggestEvents(profile, events.data ?? [], MAX_EVENT_PICKS);
  const profileReasons = new Map(byProfile.map((entry) => [entry.event.id, entry.reasons[0] ? eventReason(entry.reasons[0]) : null]));

  // AI picks are shown only while the experience is still listed and the member still visible to this member.
  const eventById = new Map((events.data ?? []).map((event) => [event.id, event]));
  const cardById = new Map((aiCards.data ?? []).map((card) => [card.id, card]));
  const eventList: { event: EventSummary; reason: string | null }[] = ai
    ? ai.events.flatMap((pick) => {
        const event = eventById.get(pick.id);
        return event ? [{ event, reason: pick.reason }] : [];
      })
    : byProfile.map((entry) => ({ event: entry.event, reason: profileReasons.get(entry.event.id) ?? null }));
  const memberList: { card: MemberCard; reason: string | null }[] = ai
    ? ai.members.flatMap((pick) => {
        const card = cardById.get(pick.id);
        return card ? [{ card, reason: pick.reason }] : [];
      })
    : rankMembers(me.profile, cards.data ?? [], settings?.matchWeights, MAX_MEMBER_PICKS).map((card) => ({ card, reason: null }));

  const eventsPending = events.isPending;
  const membersPending = ai ? aiCards.isPending && ai.members.length > 0 : cards.isPending;

  return (
    <div className="space-y-12">
      <p className="flex items-center gap-2 text-sm text-muted-foreground" data-testid="suggestion-source">
        <Sparkles className="size-4 text-champagne" />
        {ai && brief?.resultAt ? t("foryou.source_ai", { when: timeAgo(brief.resultAt, locale) }) : t("foryou.source_profile")}
      </p>

      <section aria-labelledby="foryou-events">
        <h2 id="foryou-events" className="mb-5 text-3xl">
          {t("foryou.events_title")}
        </h2>
        {eventsPending ? (
          <ListSkeleton />
        ) : events.isError ? (
          <EmptyState title={t("common.error")} action={<Button onClick={() => void events.refetch()}>{t("common.retry")}</Button>} />
        ) : eventList.length === 0 ? (
          <EmptyState
            icon={<CalendarHeart />}
            title={t("foryou.events_empty")}
            action={
              <Button asChild variant="outline" className="rounded-full">
                <Link to="/experiences">{t("foryou.all_events")}</Link>
              </Button>
            }
          />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {eventList.map(({ event, reason }) => (
              <Suggestion key={event.id} reason={reason}>
                <EventCard event={event} />
              </Suggestion>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="foryou-members">
        <h2 id="foryou-members" className="mb-5 text-3xl">
          {t("foryou.members_title")}
        </h2>
        {membersPending ? (
          <ListSkeleton />
        ) : (ai ? aiCards.isError : cards.isError) ? (
          <EmptyState title={t("common.error")} action={<Button onClick={() => void (ai ? aiCards.refetch() : cards.refetch())}>{t("common.retry")}</Button>} />
        ) : memberList.length === 0 ? (
          <EmptyState
            icon={<Users />}
            title={t("foryou.members_empty")}
            action={
              <Button asChild variant="outline" className="rounded-full">
                <Link to="/discover">{t("foryou.all_members")}</Link>
              </Button>
            }
          />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {memberList.map(({ card, reason }) => (
              <Suggestion key={card.id} reason={reason}>
                <MemberTile card={card} match={matchFor(me, card, settings)} />
              </Suggestion>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function ForYouPage() {
  const me = useMe();
  const { t } = useI18n();
  const approved = me.status === "approved";
  const settings = useSettings();
  const brief = useBrief(approved);

  return (
    <div>
      <PageHeader title={t("foryou.title")} subtitle={t("foryou.subtitle")} />
      {!approved ? (
        <EmptyState icon={<Lock />} title={t("foryou.locked_title")} text={t("foryou.locked_text")} />
      ) : brief.isPending || settings.isPending ? (
        <Skeleton className="h-80 rounded-3xl" />
      ) : brief.isError ? (
        <EmptyState title={t("common.error")} action={<Button onClick={() => void brief.refetch()}>{t("common.retry")}</Button>} />
      ) : (
        <div className="space-y-12">
          {/* Remounts when the notes are deleted, so the fields start empty again. */}
          <BriefForm key={brief.data ? "saved" : "empty"} brief={brief.data} aiEnabled={settings.data?.aiRecommendationsEnabled === true} />
          <Suggestions brief={brief.data} />
        </div>
      )}
    </div>
  );
}
