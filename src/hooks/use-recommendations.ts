import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";

import { useErrorToast, useMe } from "@/hooks/use-club";
import { useI18n } from "@/i18n";
import { requestAiRecommendations } from "@/lib/recommendations.functions";
import { fetchCardsByIds } from "@/services/members";
import * as recommendations from "@/services/recommendations";

const KEY = ["recommendations"] as const;

export function useBrief(enabled: boolean) {
  return useQuery({ queryKey: [...KEY, "brief"], queryFn: recommendations.fetchBrief, enabled });
}

export function useAiAllowance(enabled: boolean) {
  return useQuery({ queryKey: [...KEY, "allowance"], queryFn: recommendations.fetchAiAllowance, enabled });
}

/** Cards of the members the AI suggested; members who became unavailable since simply drop out. */
export function useSuggestedCards(ids: string[]) {
  return useQuery({ queryKey: ["cards", "suggested", ids], queryFn: () => fetchCardsByIds(ids), enabled: ids.length > 0 });
}

export interface BriefInput {
  interestsText: string;
  plansText: string;
  consent: boolean;
  consentedAt: string | null;
}

/** Saves the notes and, when asked, requests AI suggestions from them. */
export function useSaveBrief() {
  const me = useMe();
  const { t, locale } = useI18n();
  const queryClient = useQueryClient();
  const request = useServerFn(requestAiRecommendations);
  const onError = useErrorToast();
  return useMutation({
    mutationFn: async (input: BriefInput & { askAi: boolean }) => {
      await recommendations.saveBrief(me.entityId, input);
      if (!input.askAi) return "saved" as const;
      const outcome = await request({ data: { locale } });
      if (!outcome.ok) throw new Error(outcome.code);
      return "suggested" as const;
    },
    onSuccess: (state) => toast.success(t(state === "saved" ? "foryou.saved_toast" : "foryou.ready_toast")),
    onError,
    onSettled: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}

export function useDeleteBrief() {
  const me = useMe();
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const onError = useErrorToast();
  return useMutation({
    mutationFn: () => recommendations.deleteBrief(me.entityId),
    onSuccess: async () => {
      toast.success(t("foryou.deleted_toast"));
      await queryClient.invalidateQueries({ queryKey: KEY });
    },
    onError,
  });
}
