import { CircleDashed, CreditCard, Plus } from "lucide-react";
import { useState } from "react";

import { DemoBadge, EmptyState } from "@/components/common/controls";
import { PaymentStatusBadge } from "@/components/membership/PaymentStatusBadge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ONLINE_PAYMENT_AVAILABLE, type BillingInterval, type MembershipPlan, type PaymentAction } from "@/domain/membership";
import type { AdminMember } from "@/domain/types";
import { useAdminPayments, usePlans, useSettlePayment, useStartPlanPayment } from "@/hooks/use-membership";
import { useI18n } from "@/i18n";
import type { TranslationKey } from "@/i18n/en";
import { formatPrice } from "@/lib/events";
import { offersYearly, paymentActions, planPrice, planState } from "@/lib/membership";

const SETUP_STEPS: TranslationKey[] = ["pay.setup_step_enable", "pay.setup_step_prices", "pay.setup_step_test", "pay.setup_step_live"];

/** Opens a payment for a plan the member pays outside the app. */
function PlanPaymentDialog({ members, plans, onClose }: { members: AdminMember[]; plans: MembershipPlan[]; onClose: () => void }) {
  const { t, locale } = useI18n();
  const start = useStartPlanPayment();
  // One key per opened form: pressing the button twice opens a single payment.
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [profileId, setProfileId] = useState("");
  const [planId, setPlanId] = useState("");
  const [interval, setInterval] = useState<BillingInterval>("month");
  const member = members.find((candidate) => candidate.id === profileId);
  const choices = member ? plans.filter((plan) => plan.audience === member.account_type && plan.tier_rank > 0 && planState(plan) === "offered") : [];
  const plan = choices.find((candidate) => candidate.id === planId);
  const period: BillingInterval = plan && interval === "year" && offersYearly(plan) ? "year" : "month";

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("pay.new_title")}</DialogTitle>
          <DialogDescription>{t("pay.new_text")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="pay-member">{t("admin.col_member")}</Label>
            <Select
              value={profileId}
              onValueChange={(value) => {
                setProfileId(value);
                setPlanId("");
              }}
            >
              <SelectTrigger id="pay-member" className="w-full">
                <SelectValue placeholder={t("common.select")} />
              </SelectTrigger>
              <SelectContent>
                {members.map((candidate) => (
                  <SelectItem key={candidate.id} value={candidate.id}>
                    {candidate.display_name || candidate.email || "—"}
                    {candidate.is_demo ? ` (${t("common.demo")})` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pay-plan">{t("madm.grant_plan")}</Label>
            <Select value={planId} onValueChange={setPlanId} disabled={!member || choices.length === 0}>
              <SelectTrigger id="pay-plan" className="w-full">
                <SelectValue placeholder={t("common.select")} />
              </SelectTrigger>
              <SelectContent>
                {choices.map((choice) => (
                  <SelectItem key={choice.id} value={choice.id}>
                    {choice.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {member && choices.length === 0 && <p className="text-sm text-destructive">{t("pay.no_plans")}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pay-interval">{t("mem.interval_label")}</Label>
            <Select value={period} onValueChange={(value) => setInterval(value === "year" ? "year" : "month")} disabled={!plan}>
              <SelectTrigger id="pay-interval" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="month">{t("mem.interval_month")}</SelectItem>
                {plan && offersYearly(plan) && <SelectItem value="year">{t("mem.interval_year")}</SelectItem>}
              </SelectContent>
            </Select>
          </div>
          {plan && (
            <p className="rounded-xl bg-accent px-4 py-3 text-sm" data-testid="pay-amount">
              {t("pay.amount")}: <span className="font-medium tabular-nums">{formatPrice(planPrice(plan, period), locale)}</span>
            </p>
          )}
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button type="button" className="rounded-full" disabled={!plan || start.isPending} onClick={() => plan && start.mutate({ profileId, planId: plan.id, interval: period, idempotencyKey }, { onSuccess: onClose })}>
            {t("pay.new_submit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Command Center: what online payment still needs, and every payment with its state. */
export function AdminPayments({ members }: { members: AdminMember[] }) {
  const { t, locale, formatDate } = useI18n();
  const payments = useAdminPayments(true);
  const plans = usePlans();
  const settle = useSettlePayment();
  const [creating, setCreating] = useState(false);
  const act = (paymentId: string, action: PaymentAction) => settle.mutate({ paymentId, action });

  return (
    <div className="space-y-10">
      {!ONLINE_PAYMENT_AVAILABLE && (
        <section aria-labelledby="pay-setup" className="rounded-3xl border border-champagne/50 bg-accent p-6">
          <h2 id="pay-setup" className="text-2xl">
            {t("pay.setup_title")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{t("pay.setup_text")}</p>
          <ol className="mt-5 space-y-3 text-sm">
            {SETUP_STEPS.map((step) => (
              <li key={step} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
                <CircleDashed className="mt-0.5 size-4 text-champagne" aria-hidden="true" />
                <span>{t(step)}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section aria-labelledby="pay-list">
        <div className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4">
          <div className="min-w-0">
            <h2 id="pay-list" className="text-2xl">
              {t("pay.list_title")}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("pay.list_text")}</p>
          </div>
          <Button type="button" className="rounded-full" onClick={() => setCreating(true)}>
            <Plus /> {t("pay.new")}
          </Button>
        </div>
        {payments.isPending ? (
          <Skeleton className="h-64 rounded-3xl" />
        ) : payments.isError ? (
          <EmptyState icon={<CreditCard />} title={t("common.error")} />
        ) : payments.data.length === 0 ? (
          <EmptyState icon={<CreditCard />} title={t("pay.empty_title")} text={t("pay.empty_text")} />
        ) : (
          <div className="overflow-x-auto rounded-3xl border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("pay.col_date")}</TableHead>
                  <TableHead>{t("admin.col_member")}</TableHead>
                  <TableHead>{t("pay.col_for")}</TableHead>
                  <TableHead className="text-right">{t("pay.amount")}</TableHead>
                  <TableHead>{t("admin.col_status")}</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.data.map((payment) => (
                  <TableRow key={payment.id} data-testid="payment-row">
                    <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(payment.created_at)}</TableCell>
                    <TableCell className="font-medium">
                      <span className="flex items-center gap-2 whitespace-nowrap">
                        {payment.profile_id === null ? t("pay.deleted_member") : payment.member_name || "—"} {payment.is_demo && <DemoBadge />}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className="whitespace-nowrap">{payment.description}</span>
                      <span className="block text-xs text-muted-foreground">
                        {t(`pay.purpose.${payment.purpose}`)}
                        {payment.billing_interval && ` · ${t(payment.billing_interval === "year" ? "mem.interval_year" : "mem.interval_month")}`}
                        {` · ${t(`pay.provider.${payment.provider}`)}`}
                      </span>
                    </TableCell>
                    <TableCell className="text-right tabular-nums whitespace-nowrap">{formatPrice(payment.amount_cents, locale)}</TableCell>
                    <TableCell>
                      <PaymentStatusBadge status={payment.status} />
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-2">
                        {paymentActions(payment.status, payment.provider).map((action) => (
                          <Button
                            key={action}
                            type="button"
                            size="sm"
                            variant={action === "paid" ? "default" : "outline"}
                            className="rounded-full"
                            disabled={settle.isPending}
                            aria-label={`${t(`pay.action.${action}`)}: ${payment.description}`}
                            onClick={() => act(payment.id, action)}
                          >
                            {t(`pay.action.${action}`)}
                          </Button>
                        ))}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      {creating && <PlanPaymentDialog members={members} plans={plans.data ?? []} onClose={() => setCreating(false)} />}
    </div>
  );
}
