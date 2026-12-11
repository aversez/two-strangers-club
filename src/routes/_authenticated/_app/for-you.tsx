import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarHeart, Lock, MapPin, Sparkles, Users } from "lucide-react";
import { useState } from "react";

import { EmptyState, PageHeader, Tag } from "@/components/common/controls";
import { PlansFields } from "@/components/recommendations/PlansFields";
import { SuggestedEvent, SuggestedMember, SuggestionSource } from "@/components/recommendations/Suggested";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { BRIEF_LIMITS, EMPTY_PLANS, type RecommendationBrief } from "@/domain/recommendations";
import { useMe, useSettings } from "@/hooks/use-club";
import { useMyMembership } from "@/hooks/use-membership";
import { useAiAllowance, useBrief, useDeleteBrief, useDismissals, useRestoreDismissals, useSaveBrief, useSuggestions } from "@/hooks/use-recommendations";
import { useI18n } from "@/i18n";
import { formatTime } from "@/lib/events";
import { aiUsage, hasPlans } from "@/lib/recommendations";

export const Route = createFileRoute("/_authenticated/_app/for-you")({
  head: () => ({ meta: [{ title: "For you — TWO STRANGERS" }] }),
  component: ForYouPage,
});

function BriefForm({ brief, aiEnabled }: { brief: RecommendationBrief | null; aiEnabled: boolean }) {
  const me = useMe();
  const { t, opt, locale } = useI18n();
  const allowance = useAiAllowance(aiEnabled);
  const membership = useMyMembership();
  const save = useSaveBrief();
  const remove = useDeleteBrief();
  const [interestsText, setInterestsText] = useState(brief?.interestsText ?? "");
  const [plansText, setPlansText] = useState(brief?.plansText ?? "");
  const [consent, setConsent] = useState(Boolean(brief?.aiConsentAt));
  const [plans, setPlans] = useState(brief?.plans ?? EMPTY_PLANS);

  const periodInvalid = Boolean(plans.periodFrom && plans.periodTo && plans.periodFrom > plans.periodTo);
  const hasText = interestsText.trim().length > 0 || plansText.trim().length > 0 || hasPlans(plans);
  const usage = allowance.data ? aiUsage(allowance.data) : null;
  const limitReached = usage?.left === 0;
  const input = { plans, interestsText, plansText, consent, consentedAt: brief?.aiConsentAt ?? null };
  const aiFailed = save.isError && save.variables.askAi;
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

      <div className="mt-6">
        <PlansFields value={plans} onChange={setPlans} idPrefix="foryou" />
        {periodInvalid && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {t("plans.period_invalid")}
          </p>
        )}
      </div>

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
          <Button type="button" className="h-11 rounded-full px-6" disabled={save.isPending || periodInvalid || !hasText || !consent || limitReached || usage === null} onClick={() => save.mutate({ ...input, askAi: true })}>
            <Sparkles /> {t("foryou.ask_ai")}
          </Button>
        )}
        <Button type="button" variant="outline" className="h-11 rounded-full px-6" disabled={save.isPending || periodInvalid || (!hasText && !plans.openToLocalInvites && !brief)} onClick={() => save.mutate({ ...input, askAi: false })}>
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

      {aiEnabled && (asking || aiFailed) && (
        <p className="mt-3 text-sm text-muted-foreground" role="status">
          {asking ? t("foryou.asking") : t("foryou.ai_failed_standard")}
        </p>
      )}

      {aiEnabled && usage && (
        <div className="mt-5 rounded-2xl border bg-background p-4" data-testid="ai-usage">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3">
            <p className="min-w-0 text-sm font-medium">{t("foryou.usage_title")}</p>
            <p className="shrink-0 text-sm tabular-nums">{t("foryou.usage_count", { used: usage.used, limit: usage.limit })}</p>
          </div>
          <Progress value={usage.percent} className="mt-3 h-1.5" aria-label={t("foryou.usage_title")} />
          <p className="mt-3 text-sm text-muted-foreground">
            {limitReached
              ? usage.nextAt
                ? t("foryou.usage_next", { time: formatTime(usage.nextAt, locale) })
                : t("foryou.limit_reached")
              : t("foryou.allowance", { left: usage.left, limit: usage.limit })}{" "}
            {membership.data ? t("foryou.usage_plan", { plan: membership.data.name }) : null}{" "}
            <Link to="/membership" className="underline underline-offset-4 hover:text-foreground">
              {t("foryou.see_plans")}
            </Link>
          </p>
          <p className="mt-1 text-xs text-muted-foreground">{t("foryou.usage_note")}</p>
        </div>
      )}
    </section>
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

function SuggestionLists() {
  const { t } = useI18n();
  const suggestions = useSuggestions(true);

  return (
    <div className="space-y-12">
      <SuggestionSource suggestions={suggestions} />

      <section aria-labelledby="foryou-events">
        <h2 id="foryou-events" className="mb-5 text-3xl">
          {t("foryou.events_title")}
        </h2>
        {suggestions.eventsPending ? (
          <ListSkeleton />
        ) : suggestions.eventsError ? (
          <EmptyState title={t("common.error")} action={<Button onClick={suggestions.retry}>{t("common.retry")}</Button>} />
        ) : suggestions.events.length === 0 ? (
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
            {suggestions.events.map(({ event, reason }) => (
              <SuggestedEvent key={event.id} event={event} reason={reason} />
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="foryou-members">
        <h2 id="foryou-members" className="mb-5 text-3xl">
          {t("foryou.members_title")}
        </h2>
        {suggestions.membersPending ? (
          <ListSkeleton />
        ) : suggestions.membersError ? (
          <EmptyState title={t("common.error")} action={<Button onClick={suggestions.retry}>{t("common.retry")}</Button>} />
        ) : suggestions.members.length === 0 ? (
          <EmptyState
            icon={<Users />}
            title={t("foryou.members_empty")}
            action={
              <Button asChild variant="outline" className="rounded-full">
                <Link to="/discover" search={{}}>
                  {t("foryou.all_members")}
                </Link>
              </Button>
            }
          />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {suggestions.members.map(({ card, reason }) => (
              <SuggestedMember key={card.id} card={card} reason={reason} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

/** Shown only to members who switched "open to local invitations" on; invitations themselves happen on Members nearby. */
function LocalInvitations() {
  const { t } = useI18n();
  return (
    <section aria-labelledby="foryou-local" className="grid gap-4 rounded-3xl border bg-card p-6 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-8">
      <div className="min-w-0">
        <h2 id="foryou-local" className="text-2xl">
          {t("foryou.local_title")}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("foryou.local_text")}</p>
      </div>
      <Button asChild variant="outline" className="h-11 rounded-full px-6">
        <Link to="/nearby">
          <MapPin /> {t("foryou.local_open")}
        </Link>
      </Button>
    </section>
  );
}

/** How many suggestions the member removed, with the way to bring them back. */
function RemovedSuggestions() {
  const { t } = useI18n();
  const dismissals = useDismissals(true);
  const restore = useRestoreDismissals();
  const count = dismissals.data?.length ?? 0;
  if (count === 0) return null;
  return (
    <p className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
      {t("foryou.removed_count", { count })}
      <Button type="button" variant="outline" size="sm" className="rounded-full" disabled={restore.isPending} onClick={() => restore.mutate()}>
        {t("foryou.restore")}
      </Button>
    </p>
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
          {brief.data?.plans.openToLocalInvites && <LocalInvitations />}
          <RemovedSuggestions />
          <SuggestionLists />
        </div>
      )}
    </div>
  );
}
