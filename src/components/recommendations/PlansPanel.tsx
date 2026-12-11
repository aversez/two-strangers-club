import { Link } from "@tanstack/react-router";
import { useState } from "react";

import { PlansFields } from "@/components/recommendations/PlansFields";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EMPTY_PLANS, type MemberPlans } from "@/domain/recommendations";
import { useBrief, useSavePlans } from "@/hooks/use-recommendations";
import { useI18n } from "@/i18n";
import { hasPlans } from "@/lib/recommendations";

function PlansEditor({ initial, idPrefix, showForYouLink }: { initial: MemberPlans; idPrefix: string; showForYouLink: boolean }) {
  const { t } = useI18n();
  const save = useSavePlans();
  const [plans, setPlans] = useState(initial);
  const periodInvalid = Boolean(plans.periodFrom && plans.periodTo && plans.periodFrom > plans.periodTo);
  const clearAll = () => {
    setPlans(EMPTY_PLANS);
    save.mutate(EMPTY_PLANS);
  };
  return (
    <div className="space-y-5">
      <PlansFields value={plans} onChange={setPlans} idPrefix={idPrefix} />
      {periodInvalid && (
        <p role="alert" className="text-sm text-destructive">
          {t("plans.period_invalid")}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" className="h-11 rounded-full px-6" disabled={save.isPending || periodInvalid} onClick={() => save.mutate(plans)}>
          {t("plans.save")}
        </Button>
        <Button type="button" variant="ghost" className="h-11 rounded-full px-4 text-muted-foreground" disabled={save.isPending || (!hasPlans(plans) && !plans.openToLocalInvites)} onClick={clearAll}>
          {t("plans.clear_all")}
        </Button>
        {showForYouLink && (
          <Link to="/for-you" className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground">
            {t("plans.open_for_you")}
          </Link>
        )}
      </div>
    </div>
  );
}

/** Self-contained "interests and plans" editor for Profile and onboarding; saves on its own button. */
export function PlansPanel({ idPrefix, showForYouLink = false }: { idPrefix: string; showForYouLink?: boolean }) {
  const { t } = useI18n();
  const brief = useBrief(true);
  if (brief.isPending) return <Skeleton className="h-64 rounded-2xl" />;
  if (brief.isError)
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">{t("common.error")}</p>
        <Button type="button" variant="outline" className="rounded-full" onClick={() => void brief.refetch()}>
          {t("common.retry")}
        </Button>
      </div>
    );
  return <PlansEditor initial={brief.data?.plans ?? EMPTY_PLANS} idPrefix={idPrefix} showForYouLink={showForYouLink} />;
}
