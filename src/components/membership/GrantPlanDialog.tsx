import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { MembershipPlan } from "@/domain/membership";
import type { AdminMember } from "@/domain/types";
import { useSetMembership } from "@/hooks/use-membership";
import { useI18n } from "@/i18n";

/** Gives a member a plan without payment, or returns them to the free base plan. */
export function GrantPlanDialog({ member, plans, currentPlanId, onClose }: { member: AdminMember; plans: MembershipPlan[]; currentPlanId: string; onClose: () => void }) {
  const { t } = useI18n();
  const [planId, setPlanId] = useState(currentPlanId);
  const [until, setUntil] = useState("");
  const [note, setNote] = useState("");
  const grant = useSetMembership();
  const selected = plans.find((plan) => plan.id === planId);
  const isBase = selected?.tier_rank === 0;

  const submit = () => {
    // The chosen day counts in full: the plan runs until the end of that day on this device.
    const end = until && !isBase ? new Date(`${until}T23:59:59`).toISOString() : null;
    grant.mutate({ profileId: member.id, planId, until: end, note }, { onSuccess: onClose });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("madm.grant_title", { name: member.display_name })}</DialogTitle>
          <DialogDescription>{t("madm.grant_text")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="grant-plan">{t("madm.grant_plan")}</Label>
            <Select value={planId} onValueChange={setPlanId}>
              <SelectTrigger id="grant-plan" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {plans.map((plan) => (
                  <SelectItem key={plan.id} value={plan.id}>
                    {plan.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {!isBase && (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="grant-until">{t("madm.grant_until")}</Label>
                <Input id="grant-until" type="date" value={until} onChange={(changeEvent) => setUntil(changeEvent.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="grant-note">{t("madm.grant_note")}</Label>
                <Input id="grant-note" maxLength={300} value={note} onChange={(changeEvent) => setNote(changeEvent.target.value)} />
              </div>
            </>
          )}
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button type="button" className="rounded-full" disabled={grant.isPending || planId === currentPlanId} onClick={submit}>
            {t("common.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
