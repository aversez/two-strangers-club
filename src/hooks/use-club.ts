import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import type { InteractionKind, Me, RequestAction } from "@/domain/types";
import { useI18n } from "@/i18n";
import type { TranslationKey } from "@/i18n/en";
import { errorKey } from "@/lib/errors";
import { fetchMe, signedPhotoUrl } from "@/services/me";
import * as members from "@/services/members";
import { fetchDemoVisible, fetchSettings } from "@/services/platform";

export const meQuery = queryOptions({ queryKey: ["me"], queryFn: fetchMe, staleTime: 30_000 });
export const settingsQuery = queryOptions({ queryKey: ["settings"], queryFn: fetchSettings, staleTime: 60_000 });

/** The signed-in member. Only call inside the signed-in area, where the gate has already loaded it. */
export function useMe(): Me {
  const { data } = useQuery(meQuery);
  if (!data) throw new Error("useMe called without a signed-in member");
  return data;
}

export function useSettings() {
  return useQuery(settingsQuery);
}

/** Whether demo content is shown where the app is opened right now. Refetched with the settings (key starts with "settings"). */
export function useDemoVisible() {
  return useQuery({ queryKey: ["settings", "demo-visible"], queryFn: fetchDemoVisible, staleTime: 60_000 });
}

export function useDiscoverCards(enabled: boolean) {
  return useQuery({ queryKey: ["cards", "discover"], queryFn: members.fetchDiscoverCards, enabled });
}

export function useMemberCard(id: string) {
  return useQuery({ queryKey: ["cards", "one", id], queryFn: async () => (await members.fetchCardsByIds([id]))[0] ?? null });
}

export function useRequests(entityId: string) {
  return useQuery({ queryKey: ["requests", entityId], queryFn: () => members.fetchRequests(entityId) });
}

export function useConnections(entityId: string) {
  return useQuery({ queryKey: ["connections", entityId], queryFn: () => members.fetchConnections(entityId) });
}

export function useSavedCards() {
  return useQuery({ queryKey: ["cards", "saved"], queryFn: members.fetchSavedCards });
}

export function useBlocked() {
  return useQuery({ queryKey: ["blocked"], queryFn: members.fetchBlocked });
}

/** Resolves a stored photo reference: public demo paths pass through, private storage paths get a short-lived link. */
export function usePhotoUrl(path: string | null | undefined): string | null {
  const isDirect = !path || path.startsWith("/") || path.startsWith("http");
  const { data } = useQuery({
    queryKey: ["photo", path],
    queryFn: () => signedPhotoUrl(path as string),
    enabled: !isDirect,
    staleTime: 50 * 60_000,
  });
  if (!path) return null;
  return isDirect ? path : (data ?? null);
}

function useInvalidateSocial() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["cards"] }),
      queryClient.invalidateQueries({ queryKey: ["requests"] }),
      queryClient.invalidateQueries({ queryKey: ["connections"] }),
      queryClient.invalidateQueries({ queryKey: ["blocked"] }),
    ]);
}

export function useErrorToast() {
  const { t } = useI18n();
  return (error: unknown) => toast.error(t(errorKey(error)));
}

export function useInteraction() {
  const me = useMe();
  const invalidate = useInvalidateSocial();
  const onError = useErrorToast();
  return useMutation({
    mutationFn: (input: { targetId: string; kind: InteractionKind; active: boolean }) => members.setInteraction(me.entityId, input.targetId, input.kind, input.active),
    onSuccess: invalidate,
    onError,
  });
}

export function useSendRequest() {
  const invalidate = useInvalidateSocial();
  const onError = useErrorToast();
  return useMutation({ meta: { notifies: true }, mutationFn: members.sendConnectionRequest, onSuccess: invalidate, onError });
}

const ACTION_TOAST: Record<RequestAction, TranslationKey> = {
  accept: "conn.accepted_toast",
  decline: "conn.declined_toast",
  ignore: "conn.ignored_toast",
  request_info: "conn.asked_toast",
  withdraw: "conn.withdrawn_toast",
  reply: "conn.replied_toast",
};

export function useRespondRequest() {
  const { t } = useI18n();
  const invalidate = useInvalidateSocial();
  const onError = useErrorToast();
  return useMutation({ meta: { notifies: true },
    mutationFn: (input: { requestId: string; action: RequestAction; message?: string }) => members.respondToRequest(input.requestId, input.action, input.message),
    onSuccess: async (_data, input) => {
      toast.success(t(ACTION_TOAST[input.action]));
      await invalidate();
    },
    onError,
  });
}

export function useBlockMember() {
  const { t } = useI18n();
  const invalidate = useInvalidateSocial();
  const onError = useErrorToast();
  return useMutation({
    mutationFn: members.blockMember,
    onSuccess: async () => {
      toast.success(t("member.blocked_toast"));
      await invalidate();
    },
    onError,
  });
}

export function useUnblockMember() {
  const me = useMe();
  const { t } = useI18n();
  const invalidate = useInvalidateSocial();
  const onError = useErrorToast();
  return useMutation({
    mutationFn: (targetId: string) => members.unblockMember(me.entityId, targetId),
    onSuccess: async () => {
      toast.success(t("conn.unblocked_toast"));
      await invalidate();
    },
    onError,
  });
}

export function useRemoveConnection() {
  const { t } = useI18n();
  const invalidate = useInvalidateSocial();
  const onError = useErrorToast();
  return useMutation({
    mutationFn: members.removeConnection,
    onSuccess: async () => {
      toast.success(t("conn.removed_toast"));
      await invalidate();
    },
    onError,
  });
}

export function useReportMember() {
  const me = useMe();
  const { t } = useI18n();
  const onError = useErrorToast();
  return useMutation({
    mutationFn: (input: { targetId: string; reason: string; details: string }) => members.reportMember(me.entityId, input.targetId, input.reason, input.details),
    onSuccess: () => toast.success(t("member.report_sent")),
    onError,
  });
}
