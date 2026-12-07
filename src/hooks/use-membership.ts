import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import type { MembershipGrant, PlanInput } from "@/domain/membership";
import { useErrorToast } from "@/hooks/use-club";
import { useI18n } from "@/i18n";
import * as membership from "@/services/membership";

const KEY = ["membership"] as const;

export function usePlans() {
  return useQuery({ queryKey: [...KEY, "plans"], queryFn: membership.fetchPlans });
}

export function useMyMembership() {
  return useQuery({ queryKey: [...KEY, "mine"], queryFn: membership.fetchMyMembership });
}

export function useAdminMemberships(enabled: boolean) {
  return useQuery({ queryKey: [...KEY, "admin"], queryFn: membership.fetchAdminMemberships, enabled });
}

function useMembershipMutation<TInput>(mutationFn: (input: TInput) => Promise<unknown>, successKey: "madm.plan_saved" | "madm.granted") {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const onError = useErrorToast();
  return useMutation({
    mutationFn,
    onSuccess: async () => {
      toast.success(t(successKey));
      await Promise.all([queryClient.invalidateQueries({ queryKey: KEY }), queryClient.invalidateQueries({ queryKey: ["admin", "audit"] })]);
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
