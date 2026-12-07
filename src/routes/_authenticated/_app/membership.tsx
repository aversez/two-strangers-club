import { createFileRoute } from "@tanstack/react-router";
import { Crown, Info } from "lucide-react";
import { useState } from "react";

import { EmptyState, PageHeader } from "@/components/common/controls";
import { PlanCard } from "@/components/membership/PlanCard";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ONLINE_PAYMENT_AVAILABLE, type BillingInterval } from "@/domain/membership";
import { useMyMembership, usePlans } from "@/hooks/use-membership";
import { useI18n } from "@/i18n";
import { planRelation, plansFor } from "@/lib/membership";

export const Route = createFileRoute("/_authenticated/_app/membership")({
  head: () => ({ meta: [{ title: "Membership — TWO STRANGERS" }, { name: "robots", content: "noindex" }] }),
  component: MembershipPage,
});

function MembershipPage() {
  const { t, formatDate } = useI18n();
  const plans = usePlans();
  const mine = useMyMembership();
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
  const details = [
    current.source === null ? t("mem.current_free") : current.source === "staff" ? t("mem.current_complimentary") : null,
    current.current_period_end ? t("mem.current_until", { date: formatDate(current.current_period_end) }) : null,
    current.audience === "couple" ? t("mem.current_couple") : null,
  ].filter((line): line is string => line !== null);

  return (
    <div>
      <PageHeader title={t("mem.title")} subtitle={t("mem.subtitle")} />

      <section aria-labelledby="current-plan" className="rounded-3xl bg-primary p-6 text-primary-foreground sm:p-8">
        <Crown className="size-5 text-champagne" aria-hidden="true" />
        <h2 id="current-plan" className="mt-4 text-sm uppercase tracking-[0.2em] opacity-70">
          {t("mem.current_label")}
        </h2>
        <p className="mt-1 font-display text-5xl" data-testid="current-plan-name">
          {current.name}
        </p>
        <p className="mt-4 text-sm opacity-70">{details.join(" · ")}</p>
      </section>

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
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {offered.map((plan) => (
          <PlanCard key={plan.id} plan={plan} interval={interval} relation={planRelation(current.tier_rank, plan)} />
        ))}
      </div>
      <p className="mt-6 text-sm text-muted-foreground">{t("mem.benefits_note")}</p>
    </div>
  );
}
