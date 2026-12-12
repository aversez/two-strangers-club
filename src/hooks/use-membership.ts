import {useEffect,useRef} from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import type { MembershipGrant, PaymentAction, PlanInput, PlanPaymentInput } from "@/domain/membership";
import type { TranslationKey } from "@/i18n/en";
import { useErrorToast } from "@/hooks/use-club";
import { NOTIFIES } from "@/hooks/use-push";
import { useI18n } from "@/i18n";
import * as membership from "@/services/membership";

const KEY = ["membership"] as const;

export function usePlans() {
  return useQuery({ queryKey: [...KEY, "plans"], queryFn: membership.fetchPlans });
}

export function useMyMembership() {
  return useQuery({ queryKey: [...KEY, "mine"], queryFn: membership.fetchMyMembership,refetchInterval:30000,refetchOnWindowFocus:"always" });
}

export function useAdminMemberships(enabled: boolean) {
  return useQuery({ queryKey: [...KEY, "admin"], queryFn: membership.fetchAdminMemberships, enabled });
}

export function useMyPayments() {
  return useQuery({ queryKey: [...KEY, "payments", "mine"], queryFn: membership.fetchMyPayments });
}

export function useAdminPayments(enabled: boolean) {
  return useQuery({ queryKey: [...KEY, "payments", "admin"], queryFn: membership.fetchAdminPayments, enabled });
}

function useMembershipMutation<TInput>(mutationFn: (input: TInput) => Promise<unknown>, successKey: TranslationKey) {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const onError = useErrorToast();
  return useMutation({
    mutationFn,
    onSuccess: async () => {
      toast.success(t(successKey));
      await Promise.all([queryClient.invalidateQueries({ queryKey: KEY }), queryClient.invalidateQueries({ queryKey: ["admin", "audit"] }), queryClient.invalidateQueries({ queryKey: ["events"] })]);
    },
    onError,
  });
}

export function useSavePlan() {
  return useMembershipMutation((input: { planId: string | null; plan: PlanInput }) => membership.savePlan(input.planId, input.plan), "madm.plan_saved");
}

export function useSetMembership() {
  return useMembershipMutation((grant: MembershipGrant) => membership.setMembership(grant), "madm.granted");
}

export function useCancelMembership() {
  return useMembershipMutation(() => membership.cancelMyMembership(), "mem.cancelled");
}

export function useResumeMembership() {
  return useMembershipMutation(() => membership.resumeMyMembership(), "mem.resumed");
}

export function useStartPlanPayment() {
  return useMembershipMutation((input: PlanPaymentInput) => membership.startPlanPayment(input), "pay.started");
}

export function useSettlePayment() {
  return useMembershipMutation((input: { paymentId: string; action: PaymentAction }) => membership.settlePayment(input.paymentId, input.action), "pay.updated");
}

/** Rights of the member's current plan. Empty until loaded, so nothing is shown as unlocked by mistake. */
export function useMyEntitlements() {
  return useQuery({ queryKey: [...KEY, "rights"], queryFn: membership.fetchMyEntitlements, staleTime: 15_000,refetchInterval:30000,refetchOnWindowFocus:"always" });
}

export function useMyConciergeRequests(enabled: boolean) {
  return useQuery({ queryKey: [...KEY, "concierge", "mine"], queryFn: membership.fetchMyConciergeRequests, enabled });
}

export function useSubmitConciergeRequest() {
  return useMembershipMutation(membership.submitConciergeRequest, "concierge.sent");
}

export function useAdminConciergeRequests(enabled: boolean) {
  return useQuery({ queryKey: [...KEY, "concierge", "admin"], queryFn: membership.fetchAdminConciergeRequests, enabled });
}

export function useAnswerConciergeRequest() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const onError = useErrorToast();
  return useMutation({
    meta: NOTIFIES,
    mutationFn: membership.answerConciergeRequest,
    onSuccess: async () => {
      toast.success(t("concierge.updated"));
      await Promise.all([queryClient.invalidateQueries({ queryKey: [...KEY, "concierge"] }), queryClient.invalidateQueries({ queryKey: ["admin", "audit"] })]);
    },
    onError,
  });
}

export function usePlanSync(){
 const plan=useMyMembership(),rights=useMyEntitlements(),qc=useQueryClient()
 const snapshot=JSON.stringify([plan.data,rights.data])
 const prior=useRef<string|null>(null)
 useEffect(()=>{
 if(!plan.isSuccess||!rights.isSuccess)return
 if(prior.current!==null&&prior.current!==snapshot){
 for(const key of ["events","host","cards","recommendations","settings"])void qc.invalidateQueries({queryKey:[key]})
 }
 prior.current=snapshot
 },[snapshot,qc,plan.isSuccess,rights.isSuccess])
}
