import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { useErrorToast } from "@/hooks/use-club";
import { NOTIFIES } from "@/hooks/use-push";
import { useI18n } from "@/i18n";
import type { TranslationKey } from "@/i18n/en";
import * as presence from "@/services/presence";

const KEY = ["presence"] as const;
// Check-ins end by themselves, so lists are refreshed while the page is open. Nothing runs in the background.
const REFRESH_MS = 60_000;

export function useMyPresence() {
  return useQuery({ queryKey: [...KEY, "mine"], queryFn: presence.fetchMyPresence, refetchInterval: REFRESH_MS });
}

export function useNearbyMembers(enabled: boolean) {
  return useQuery({ queryKey: [...KEY, "nearby"], queryFn: presence.fetchNearbyMembers, enabled, refetchInterval: REFRESH_MS });
}

export function usePresenceInvites() {
  return useQuery({ queryKey: [...KEY, "invites"], queryFn: presence.fetchPresenceInvites, refetchInterval: REFRESH_MS });
}

function usePresenceMutation<TInput>(mutationFn: (input: TInput) => Promise<unknown>, successKey: TranslationKey, notifies = false) {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const onError = useErrorToast();
  return useMutation({
    ...(notifies ? { meta: NOTIFIES } : {}),
    mutationFn,
    onSuccess: async () => {
      toast.success(t(successKey));
      await queryClient.invalidateQueries({ queryKey: KEY });
    },
    // A refused action usually means something ended meanwhile; show the current state.
    onError: async (error) => {
      onError(error);
      await queryClient.invalidateQueries({ queryKey: KEY });
    },
  });
}

export function useStartPresence() {
  return usePresenceMutation(presence.startPresence, "near.toast.started");
}

export function useSetPresenceSharing() {
  return usePresenceMutation(presence.setPresenceSharing, "near.toast.sharing_saved");
}

export function useStopPresence() {
  return usePresenceMutation(() => presence.stopPresence(), "near.toast.stopped");
}

export function useSendPresenceInvite() {
  return usePresenceMutation(presence.sendPresenceInvite, "near.toast.invited", true);
}

export function useRespondPresenceInvite() {
  return usePresenceMutation(presence.respondPresenceInvite, "near.toast.answered", true);
}
