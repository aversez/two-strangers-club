import {TrialPanel} from "@/components/membership/Trials"
import { createFileRoute } from "@tanstack/react-router";
import { Crown, Info } from "lucide-react";
import { useState } from "react";

import { EmptyState, PageHeader } from "@/components/common/controls";
import { PaymentStatusBadge } from "@/components/membership/PaymentStatusBadge";
import { ConciergePanel } from "@/components/membership/ConciergePanel";
import { PlanCard } from "@/components/membership/PlanCard";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ONLINE_PAYMENT_AVAILABLE, PLAN_LIMIT_KEYS, type BillingInterval, type PlanLimitKey } from "@/domain/membership";
import { useSettings } from "@/hooks/use-club";
import { useCancelMembership, useMyEntitlements, useMyMembership, useMyPayments, usePlans, useResumeMembership } from "@/hooks/use-membership";
import { useI18n } from "@/i18n";
import { formatPrice } from "@/lib/events";
import { effectiveLimit, hasRight, offersYearly, planRelation, planRights, plansFor, rightState } from "@/lib/membership";

export const Route = createFileRoute("/_authenticated/_app/membership")({
  head: () => ({ meta: [{ title: "Membership — TWO STRANGERS" }, { name: "robots", content: "noindex" }] }),
  component: MembershipPage,
});

function MembershipPage() {
  const { t, locale, formatDate } = useI18n();
  const plans = usePlans();
  const mine = useMyMembership();
  const payments = useMyPayments();
  const settings = useSettings();
  const myRights = useMyEntitlements();
  const cancel = useCancelMembership();
  const resume = useResumeMembership();
  const [interval, setInterval] = useState<BillingInterval>("month");

  if (plans.isPending || mine.isPending) {
    return (
      <div>
        <PageHeader title={t("mem.title")} subtitle={t("mem.subtitle")} />
        <Skeleton className="h-40 rounded-3xl" />
        <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-96 rounded-3xl" />
          ))}
        </div>
      </div>
    );
  }

  const current = mine.data;
  if (plans.isError || mine.isError || !current) {
    return (
      <div>
        <PageHeader title={t("mem.title")} subtitle={t("mem.subtitle")} />
        <EmptyState icon={<Crown />} title={t("mem.error_title")} text={t("common.error")} />
      </div>
    );
  }

  const offered = plansFor(plans.data, current.audience, current.plan_id);
  const currentPlan = plans.data.find((plan) => plan.id === current.plan_id);
  const anyYearly = offered.some(offersYearly);
  const hasPaidPlan = current.source !== null;
  const endDate = current.current_period_end ? formatDate(current.current_period_end) : null;
  const details = [
    current.source === null ? t("mem.current_free") : current.source === "staff" ? t("mem.current_complimentary") : t("mem.current_paid"),
    endDate ? t(current.cancel_at_period_end ? "mem.current_ends" : "mem.current_until", { date: endDate }) : null,
    current.audience === "couple" ? t("mem.current_couple") : null,
  ].filter((line): line is string => line !== null);
  const clubDefaults: Record<PlanLimitKey, number | undefined> = {
    "connections.daily_request_limit": settings.data?.dailyRequestLimit,
    "messages.daily_request_limit": settings.data?.dailyMessageRequestLimit,
    "ai.daily_recommendation_limit": settings.data?.aiDailyRecommendationLimit,
  };

  return (
    <div>
      <PageHeader title={t("mem.title")} subtitle={t("mem.subtitle")} />

      <TrialPanel/>
      <section aria-labelledby="current-plan" className="rounded-3xl bg-primary p-6 text-primary-foreground sm:p-8">
        <Crown className="size-5 text-champagne" aria-hidden="true" />
        <h2 id="current-plan" className="mt-4 text-sm uppercase tracking-[0.2em] opacity-70">
          {t("mem.current_label")}
        </h2>
        <p className="mt-1 font-display text-5xl" data-testid="current-plan-name">
          {current.name}
        </p>
        <p className="mt-4 text-sm opacity-70">{details.join(" · ")}</p>
        {hasPaidPlan && (
          <div className="mt-6">
            {current.cancel_at_period_end ? (
              <Button type="button" variant="secondary" className="rounded-full" disabled={resume.isPending} onClick={() => resume.mutate(undefined)}>
                {t("mem.resume")}
              </Button>
            ) : (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button type="button" variant="secondary" className="rounded-full" disabled={cancel.isPending}>
                    {t("mem.cancel")}
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>{t("mem.cancel_title", { plan: current.name })}</AlertDialogTitle>
                    <AlertDialogDescription>{endDate ? t("mem.cancel_text_later", { date: endDate }) : t("mem.cancel_text_now")}</AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>{t("mem.cancel_keep")}</AlertDialogCancel>
                    <AlertDialogAction onClick={() => cancel.mutate(undefined)}>{t("mem.cancel_confirm")}</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </div>
        )}
      </section>

      {currentPlan && settings.data && (
        <section aria-labelledby="plan-limits" className="mt-6 rounded-3xl border bg-card p-6">
          <h2 id="plan-limits" className="text-xl">
            {t("mem.limits_title")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{t("mem.limits_text")}</p>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2">
            {PLAN_LIMIT_KEYS.map((key) => (
              <div key={key} className="rounded-2xl bg-accent/50 px-4 py-3">
                <dt className="text-sm text-muted-foreground">{t(`mem.limit.${key}`)}</dt>
                <dd className="mt-1 font-display text-3xl tabular-nums" data-testid={`limit-${key}`}>
                  {effectiveLimit(currentPlan, key, clubDefaults[key] ?? 0)}
                </dd>
              </div>
            ))}
          </dl>
          <h3 className="mt-6 text-sm font-medium">{t("mem.rights_title")}</h3>
          {planRights(currentPlan).length === 0 ? (
            <p className="mt-1 text-sm text-muted-foreground">{t("mem.rights_none")}</p>
          ) : (
            <ul className="mt-2 grid gap-2 text-sm sm:grid-cols-2" data-testid="my-rights">
              {planRights(currentPlan).map((key) => (
                <li key={key} className="rounded-2xl border px-4 py-2.5">
                  {t(`right.${key}`)}
                  {rightState(key, { discoveryBaseLimit: settings.data.discoveryBaseLimit }) === "needs_setup" && <span className="text-muted-foreground"> — {t("mem.right_needs_setup")}</span>}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 text-xs text-muted-foreground">{t("mem.safety_note")}</p>
        </section>
      )}

      {hasRight(myRights.data, "concierge.requests") && settings.data && <ConciergePanel maxOpen={settings.data.conciergeMaxOpen} />}

      {!ONLINE_PAYMENT_AVAILABLE && (
        <aside className="mt-6 grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-2xl border border-champagne/50 bg-accent px-5 py-4">
          <Info className="mt-0.5 size-4 text-champagne" aria-hidden="true" />
          <div>
            <p className="font-medium">{t("mem.payment_notice_title")}</p>
            <p className="mt-1 text-sm text-muted-foreground">{t("mem.payment_notice_text")}</p>
          </div>
        </aside>
      )}

      <div className="mt-10 mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl">{t("mem.plans_title")}</h2>
        {anyYearly && (
          <Tabs value={interval} onValueChange={(value) => setInterval(value === "year" ? "year" : "month")}>
            <TabsList aria-label={t("mem.interval_label")} className="h-auto rounded-full p-1">
              <TabsTrigger value="month" className="rounded-full px-4 py-1.5">
                {t("mem.interval_month")}
              </TabsTrigger>
              <TabsTrigger value="year" className="rounded-full px-4 py-1.5">
                {t("mem.interval_year")}
              </TabsTrigger>
            </TabsList>
          </Tabs>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {offered.map((plan) => (
          <PlanCard key={plan.id} plan={plan} interval={anyYearly ? interval : "month"} relation={planRelation(current.tier_rank, plan)} discoveryBaseLimit={settings.data?.discoveryBaseLimit ?? 0} aiDailyDefault={settings.data?.aiDailyRecommendationLimit ?? 0} />
        ))}
      </div>
      {offered.length <= 1 && <p className="mt-6 rounded-2xl border border-dashed px-5 py-4 text-sm text-muted-foreground">{t("mem.more_plans_soon")}</p>}
      <p className="mt-6 text-sm text-muted-foreground">{t("mem.benefits_note")}</p>

      {(payments.data ?? []).length > 0 && (
        <section aria-labelledby="my-payments" className="mt-12">
          <h2 id="my-payments" className="text-2xl">
            {t("pay.mine_title")}
          </h2>
          <p className="mt-1 mb-4 text-sm text-muted-foreground">{t("pay.mine_text")}</p>
          <ul className="divide-y rounded-3xl border bg-card px-5">
            {(payments.data ?? []).map((payment) => (
              <li key={payment.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-4">
                <div className="min-w-0">
                  <p className="truncate font-medium">{payment.description}</p>
                  <p className="text-sm text-muted-foreground">
                    {t(`pay.purpose.${payment.purpose}`)} · {formatDate(payment.created_at)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="tabular-nums">{formatPrice(payment.amount_cents, locale)}</p>
                  <PaymentStatusBadge status={payment.status} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
