import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMe, useErrorToast } from "@/hooks/use-club";
import {
  getMeetings,
  getMemberReviews,
  issueMeeting,
  confirmMeeting,
  setPublication,
  submitReview,
} from "@/lib/meetings.functions";

export function useMeetings() {
  const me = useMe();
  return useQuery({
    queryKey: ["meetings", me.userId, me.entityId],
    queryFn: () => getMeetings(),
    enabled: me.status === "approved",
    staleTime: 15000,
    gcTime: 0,
    retry: false,
  });
}

export function useMemberReviews(profile: string) {
  const me = useMe();
  return useQuery({
    queryKey: ["meetings", "published", me.userId, profile],
    queryFn: () => getMemberReviews({ data: profile }),
    enabled: me.status === "approved",
    gcTime: 0,
    retry: false,
  });
}

function useUpdates() {
  const cache = useQueryClient();
  return {
    onError: useErrorToast(),
    onSuccess: () => cache.invalidateQueries({ queryKey: ["meetings"] }),
  };
}

export function useCheckIn(target: string) {
  const updates = useUpdates();
  const generate = useMutation({
    mutationFn: () => issueMeeting({ data: target }),
    onError: updates.onError,
    gcTime: 0,
  });
  const confirm = useMutation({
    mutationFn: (code: string) => confirmMeeting({ data: { target, code } }),
    ...updates,
    gcTime: 0,
  });
  return { generate, confirm };
}

export function useSubmitFeedback() {
  return useMutation({
    mutationFn: (data: FormData) => submitReview({ data }),
    ...useUpdates(),
    gcTime: 0,
  });
}
export function usePublication(id: string) {
  return useMutation({
    mutationFn: (action: "accept" | "hide" | "withdraw") =>
      setPublication({ data: { id, action } }),
    ...useUpdates(),
  });
}
