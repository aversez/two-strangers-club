import { Check } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { BillingInterval, MembershipPlan } from "@/domain/membership";
import { ONLINE_PAYMENT_AVAILABLE } from "@/domain/membership";
import { useI18n } from "@/i18n";
import { formatPrice } from "@/lib/events";
import { localized, planPrice, shownInterval, yearlySavingPercent, type PlanRelation } from "@/lib/membership";
import { cn } from "@/lib/utils";

/** One plan with its price for the chosen period and its benefits. */
export function PlanCard({ plan, interval, relation }: { plan: MembershipPlan; interval: BillingInterval; relation: PlanRelation }) {
  const { t, locale } = useI18n();
  // A plan without a yearly price keeps showing its monthly price.
  const period = shownInterval(plan, interval);
  const price = planPrice(plan, period);
  const saving = period === "year" ? yearlySavingPercent(plan) : 0;
  const monthlyOnly = interval === "year" && period === "month" && price > 0;
  const benefits = localized(plan.benefits, locale, []);
  const tagline = localized(plan.tagline, locale, "");
  const isCurrent = relation === "current";
  const headingId = `plan-${plan.slug}`;

  return (
    <article aria-labelledby={headingId} className={cn("flex flex-col rounded-3xl border bg-card p-6", isCurrent && "border-champagne ring-1 ring-champagne")}>
      <div className="flex items-start justify-between gap-3">
        <h3 id={headingId} className="font-display text-3xl">
          {plan.name}
        </h3>
        {isCurrent && <span className="shrink-0 rounded-full bg-champagne px-2.5 py-1 text-[0.625rem] font-semibold uppercase tracking-widest text-background">{t("mem.your_plan")}</span>}
      </div>
      {tagline && <p className="mt-1 text-sm text-muted-foreground">{tagline}</p>}

      <p className="mt-6 flex flex-wrap items-baseline gap-x-2">
        <span className="font-display text-4xl tabular-nums">{price === 0 ? t("mem.free") : formatPrice(price, locale)}</span>
        {price > 0 && <span className="text-sm text-muted-foreground">{t(period === "year" ? "mem.per_year" : "mem.per_month")}</span>}
      </p>
      <p className="mt-1 min-h-5 text-xs font-medium text-champagne">{saving > 0 ? t("mem.save_percent", { percent: saving }) : monthlyOnly ? t("mem.monthly_only") : ""}</p>

      <ul className="mt-5 flex-1 space-y-2.5 text-sm">
        {benefits.map((benefit) => (
          <li key={benefit} className="grid grid-cols-[auto_minmax(0,1fr)] gap-2.5">
            <Check className="mt-0.5 size-4 text-champagne" aria-hidden="true" />
            <span>{benefit}</span>
          </li>
        ))}
      </ul>

      <div className="mt-6">
        {isCurrent ? null : plan.tier_rank === 0 ? (
          <p className="text-center text-sm text-muted-foreground">{t("mem.included")}</p>
        ) : (
          !ONLINE_PAYMENT_AVAILABLE && (
            <Button type="button" variant="outline" className="w-full rounded-full" disabled>
              {t("mem.unavailable")}
            </Button>
          )
        )}
      </div>
    </article>
  );
}
