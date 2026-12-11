import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";

import type { EventSummary } from "@/domain/events";
import { MAX_EVENT_PICKS, MAX_MEMBER_PICKS, type Dismissal, type EventReason, type MemberPlans, type MemberReason } from "@/domain/recommendations";
import type { MemberCard } from "@/domain/types";
import { useDiscoverCards, useErrorToast, useMe, useSettings } from "@/hooks/use-club";
import { useEvents } from "@/hooks/use-events";
import { useI18n } from "@/i18n";
import { rankMembers, sharedPlans, suggestEvents, withoutDismissed } from "@/lib/recommendations";
import { requestAiRecommendations } from "@/lib/recommendations.functions";
import * as recommendations from "@/services/recommendations";

const KEY = ["recommendations"] as const;

export function useBrief(enabled: boolean) {
  return useQuery({ queryKey: [...KEY, "brief"], queryFn: recommendations.fetchBrief, enabled });
}

export function useAiAllowance(enabled: boolean) {
  return useQuery({ queryKey: [...KEY, "allowance"], queryFn: recommendations.fetchAiAllowance, enabled });
}

export function useDismissals(enabled: boolean) {
  return useQuery({ queryKey: [...KEY, "dismissals"], queryFn: recommendations.fetchDismissals, enabled });
}

function useSuggestibleIds(enabled: boolean) {
  return useQuery({ queryKey: [...KEY, "suggestible"], queryFn: recommendations.fetchSuggestibleMemberIds, enabled });
}

function useMemberPlans(ids: string[]) {
  return useQuery({ queryKey: [...KEY, "member-plans", ids], queryFn: () => recommendations.fetchMemberPlans(ids), enabled: ids.length > 0 });
}

/** Removes one suggestion ("hide"), or it and its kind ("not interested"). */
export function useDismissSuggestion() {
  const me = useMe();
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const onError = useErrorToast();
  return useMutation({
    mutationFn: (dismissal: Dismissal) => recommendations.dismissSuggestion(me.entityId, dismissal),
    onSuccess: async (_, dismissal) => {
      toast(t(dismissal.reason === "hidden" ? "foryou.hidden_toast" : "foryou.not_interested_toast"));
      await queryClient.invalidateQueries({ queryKey: KEY });
    },
    onError,
  });
}

export function useRestoreDismissals() {
  const me = useMe();
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const onError = useErrorToast();
  return useMutation({
    mutationFn: () => recommendations.restoreDismissals(me.entityId),
    onSuccess: async () => {
      toast.success(t("foryou.restored_toast"));
      await queryClient.invalidateQueries({ queryKey: KEY });
    },
    onError,
  });
}

/** Saves only the declared plans (Profile, onboarding). */
export function useSavePlans() {
  const me = useMe();
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const onError = useErrorToast();
  return useMutation({
    mutationFn: (plans: MemberPlans) => recommendations.savePlans(me.entityId, plans),
    onSuccess: async () => {
      toast.success(t("plans.saved_toast"));
      await queryClient.invalidateQueries({ queryKey: KEY });
    },
    onError,
  });
}

function useReasonText() {
  const { t, opt, list } = useI18n();
  const event = (reason: EventReason): string => {
    switch (reason.kind) {
      case "chosen_kind":
        return t("foryou.event_reason.chosen_kind");
      case "destination":
        return t("foryou.event_reason.destination");
      case "period":
        return t("foryou.event_reason.period");
      case "interests":
        return t("foryou.event_reason.interests", { items: list(reason.items.map((slug) => opt("interests", slug))) });
      case "intentions":
        return t("foryou.event_reason.intentions", { items: list(reason.items.map((slug) => opt("intentions", slug))) });
      case "travel":
        return t("foryou.event_reason.travel", { items: list(reason.items.map((slug) => opt("travel", slug))) });
      case "same_city":
        return t("foryou.event_reason.same_city");
    }
  };
  const member = (reason: MemberReason): string =>
    reason.kind === "activities"
      ? t("foryou.member_reason.activities", { items: list(reason.items.map((slug) => opt("interests", slug))) })
      : t("foryou.member_reason.event_kinds", { items: list(reason.items.map((slug) => opt("event_category", slug))) });
  return { event, member };
}

export interface Suggestions {
  /** "ai": the member's last AI suggestions; "standard": computed here from profile, plans and what is published. */
  source: "ai" | "standard";
  aiEnabled: boolean;
  resultAt: string | null;
  events: { event: EventSummary; reason: string }[];
  members: { card: MemberCard; reason: string }[];
  eventsPending: boolean;
  membersPending: boolean;
  eventsError: boolean;
  membersError: boolean;
  retry: () => void;
}

/**
 * Suggestions for the signed-in, approved member. Either source passes the same filters: experiences still open and not
 * removed by the member, members the database allows (both sides eligible and visible to each other).
 */
export function useSuggestions(enabled: boolean): Suggestions {
  const me = useMe();
  const { t } = useI18n();
  const settings = useSettings();
  const brief = useBrief(enabled);
  const dismissals = useDismissals(enabled);
  const events = useEvents();
  const cards = useDiscoverCards(enabled);
  const allowed = useSuggestibleIds(enabled);
  const reasonText = useReasonText();

  const aiEnabled = settings.data?.aiRecommendationsEnabled === true;
  const plans = brief.data?.plans;
  const removed = dismissals.data ?? [];
  const ai = aiEnabled && brief.data?.aiConsentAt ? brief.data.result : null;
  const allowedIds = new Set(allowed.data ?? []);
  const candidateIds = (cards.data ?? []).filter((card) => allowedIds.has(card.id)).map((card) => card.id);
  const theirPlans = useMemberPlans(candidateIds);

  const open = withoutDismissed(events.data ?? [], removed);
  const scored = suggestEvents(me.profile, events.data ?? [], MAX_EVENT_PICKS, Date.now(), { ...(plans ? { plans } : {}), dismissals: removed });
  const cardById = new Map((cards.data ?? []).map((card) => [card.id, card]));
  const openById = new Map(open.map((event) => [event.id, event]));

  const eventList = ai
    ? ai.events.flatMap((pick) => {
        const event = openById.get(pick.id);
        return event ? [{ event, reason: pick.reason ?? t("foryou.why_ai_default") }] : [];
      })
    : scored.map(({ event, reasons }) => ({ event, reason: reasons[0] ? reasonText.event(reasons[0]) : t("foryou.why_profile_default") }));

  const memberReason = (card: MemberCard): string => {
    const common = plans ? sharedPlans(plans, theirPlans.data?.get(card.id)) : [];
    return common[0] ? reasonText.member(common[0]) : t("foryou.why_profile_default");
  };
  const memberList = ai
    ? ai.members.flatMap((pick) => {
        const card = cardById.get(pick.id);
        return card && allowedIds.has(card.id) ? [{ card, reason: pick.reason ?? t("foryou.why_ai_default") }] : [];
      })
    : rankMembers(me.profile, cards.data ?? [], settings.data?.matchWeights, MAX_MEMBER_PICKS, { allowedIds, ...(plans ? { plans } : {}), ...(theirPlans.data ? { theirPlans: theirPlans.data } : {}) }).map((card) => ({ card, reason: memberReason(card) }));

  return {
    source: ai ? "ai" : "standard",
    aiEnabled,
    resultAt: brief.data?.resultAt ?? null,
    events: eventList,
    members: memberList,
    eventsPending: enabled && (events.isPending || brief.isPending || dismissals.isPending),
    membersPending: enabled && (cards.isPending || allowed.isPending || brief.isPending),
    eventsError: events.isError || dismissals.isError,
    membersError: cards.isError || allowed.isError,
    retry: () => {
      void events.refetch();
      void cards.refetch();
      void allowed.refetch();
      void dismissals.refetch();
    },
  };
}

export interface BriefInput {
  plans: MemberPlans;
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
