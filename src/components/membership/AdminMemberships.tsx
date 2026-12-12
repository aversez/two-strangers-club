import {AwardDesk} from "./Awards"
import {LiveContest} from "@/components/admin/LiveContest"
import { Crown, Plus } from "lucide-react";
import { useState } from "react";

import { DemoBadge, EmptyState } from "@/components/common/controls";
import { GrantPlanDialog } from "@/components/membership/GrantPlanDialog";
import { PlanEditorDialog } from "@/components/membership/PlanEditorDialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { AdminMembership, MembershipPlan } from "@/domain/membership";
import type { AdminMember } from "@/domain/types";
import { useAdminMemberships, usePlans } from "@/hooks/use-membership";
import { useI18n } from "@/i18n";
import { formatPrice } from "@/lib/events";
import { planGaps, planState } from "@/lib/membership";

type Open = { kind: "new" } | { kind: "edit"; id: string } | { kind: "grant"; memberId: string } | null;

/** Command Center: edit the plans and give members a plan without payment. */
export function AdminMemberships({ members, membersPending }: { members: AdminMember[]; membersPending: boolean }) {
  const { t, locale, formatDate } = useI18n();
  const plans = usePlans();
  const current = useAdminMemberships(true);
  const [open, setOpen] = useState<Open>(null);

  const allPlans = plans.data ?? [];
  const byProfile = new Map<string, AdminMembership>((current.data ?? []).map((row) => [row.profile_id, row]));
  const basePlan = (member: AdminMember): MembershipPlan | undefined => allPlans.find((plan) => plan.audience === member.account_type && plan.tier_rank === 0);
  const editing = open?.kind === "edit" ? allPlans.find((plan) => plan.id === open.id) : undefined;
  const granting = open?.kind === "grant" ? members.find((member) => member.id === open.memberId) : undefined;
  const grantingPlanId = granting ? (byProfile.get(granting.id)?.plan_id ?? basePlan(granting)?.id) : undefined;

  return (
    <div className="space-y-10">
      <LiveContest/><AwardDesk members={members}/>
      <section aria-labelledby="plans-title">
        <div className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4">
          <div className="min-w-0">
            <h2 id="plans-title" className="text-2xl">
              {t("madm.plans_title")}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("madm.plans_text")}</p>
          </div>
          <Button type="button" className="rounded-full" onClick={() => setOpen({ kind: "new" })}>
            <Plus /> {t("madm.new_plan")}
          </Button>
        </div>
        {plans.isPending ? (
          <Skeleton className="h-64 rounded-3xl" />
        ) : plans.isError ? (
          <EmptyState icon={<Crown />} title={t("common.error")} />
        ) : (
          <div className="overflow-x-auto rounded-3xl border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("madm.col_plan")}</TableHead>
                  <TableHead>{t("madm.col_for")}</TableHead>
                  <TableHead className="text-right">{t("madm.col_monthly")}</TableHead>
                  <TableHead className="text-right">{t("madm.col_yearly")}</TableHead>
                  <TableHead className="text-right">{t("madm.col_points")}</TableHead>
                  <TableHead className="text-right">{t("madm.col_ai")}</TableHead>
                  <TableHead>{t("madm.col_active")}</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {allPlans.map((plan) => (
                  <TableRow key={plan.id}>
                    <TableCell className="font-medium whitespace-nowrap">{plan.name}</TableCell>
                    <TableCell>{t(plan.audience === "couple" ? "onb.couple" : "onb.individual")}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {plan.tier_rank === 0 ? t("mem.free") : plan.price_monthly_cents === 0 ? <span className="text-destructive">{t("madm.not_set")}</span> : formatPrice(plan.price_monthly_cents, locale)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {plan.tier_rank === 0 ? "—" : plan.price_yearly_cents === 0 ? t("madm.not_offered") : <span className="text-foreground">{formatPrice(plan.price_yearly_cents, locale)}</span>}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{plan.monthly_points === 0 ? "—" : plan.monthly_points}</TableCell>
                    <TableCell className="text-right tabular-nums" data-testid={`plan-ai-${plan.slug}`}>
                      {plan.limits["ai.daily_recommendation_limit"] ?? <span className="text-muted-foreground">{t("madm.club_default")}</span>}
                    </TableCell>
                    <TableCell data-testid={`plan-state-${plan.slug}`} className={planState(plan) === "offered" ? undefined : "text-muted-foreground"}>
                      {t(`madm.state.${planState(plan)}`)}
                      {planGaps(plan).length > 0 && (
                        <span className="block text-xs text-destructive">
                          {planGaps(plan)
                            .map((gap) => t(`madm.gap.${gap}`))
                            .join(" · ")}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button type="button" size="sm" variant="ghost" aria-label={`${t("madm.edit")}: ${plan.name}`} onClick={() => setOpen({ kind: "edit", id: plan.id })}>
                        {t("madm.edit")}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      <section aria-labelledby="member-plans-title">
        <h2 id="member-plans-title" className="text-2xl">
          {t("madm.members_title")}
        </h2>
        <p className="mt-1 mb-4 text-sm text-muted-foreground">{t("madm.members_text")}</p>
        {membersPending || current.isPending || plans.isPending ? (
          <Skeleton className="h-64 rounded-3xl" />
        ) : current.isError ? (
          <EmptyState icon={<Crown />} title={t("common.error")} />
        ) : members.length === 0 ? (
          <EmptyState icon={<Crown />} title={t("admin.members_empty")} />
        ) : (
          <div className="overflow-x-auto rounded-3xl border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("admin.col_member")}</TableHead>
                  <TableHead>{t("admin.col_type")}</TableHead>
                  <TableHead>{t("madm.col_current")}</TableHead>
                  <TableHead>{t("madm.col_valid")}</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {members.map((member) => {
                  const held = byProfile.get(member.id);
                  return (
                    <TableRow key={member.id}>
                      <TableCell className="font-medium">
                        <span className="flex items-center gap-2 whitespace-nowrap">
                          {member.display_name || "—"} {member.is_demo && <DemoBadge />}
                        </span>
                        <span className="text-xs font-normal text-muted-foreground">{member.email ?? ""}</span>
                      </TableCell>
                      <TableCell>{t(member.account_type === "couple" ? "onb.couple" : "onb.individual")}</TableCell>
                      <TableCell>
                        <span className="whitespace-nowrap">{held?.plan_name ?? basePlan(member)?.name ?? "—"}</span>
                        {held && (
                          <span className="block text-xs text-muted-foreground">
                            {t(held.source === "payment" ? "madm.source_payment" : "madm.source_staff")}
                            {held.cancel_at_period_end && ` · ${t("madm.not_continuing")}`}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">{held ? (held.current_period_end ? formatDate(held.current_period_end) : t("madm.no_end")) : "—"}</TableCell>
                      <TableCell className="text-right">
                        <Button type="button" size="sm" variant="outline" aria-label={`${t("madm.change")}: ${member.display_name}`} onClick={() => setOpen({ kind: "grant", memberId: member.id })}>
                          {t("madm.change")}
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      {open?.kind === "new" && <PlanEditorDialog plan={null} onClose={() => setOpen(null)} />}
      {editing && <PlanEditorDialog plan={editing} onClose={() => setOpen(null)} />}
      {granting && grantingPlanId && (
        <GrantPlanDialog member={granting} plans={allPlans.filter((plan) => plan.audience === granting.account_type && (plan.is_active || plan.id === grantingPlanId))} currentPlanId={grantingPlanId} onClose={() => setOpen(null)} />
      )}
    </div>
  );
}
