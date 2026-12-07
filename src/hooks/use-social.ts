import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { toast } from "sonner";

import type { MessageReactionKind, ModerationAction, NewPost, NotificationPreferenceType, ReactionKind, ReportableContent } from "@/domain/social";
import { useErrorToast, useMe } from "@/hooks/use-club";
import { NOTIFIES } from "@/hooks/use-push";
import { useI18n } from "@/i18n";
import { supabase } from "@/integrations/supabase/client";
import * as community from "@/services/community";
import * as chat from "@/services/messages";
import * as moderation from "@/services/moderation";
import * as notifications from "@/services/notifications";

// ---------- Community ----------

export function useFeed(filter: community.FeedFilter, enabled: boolean) {
  return useQuery({ queryKey: ["feed", filter.communityId, filter.saved, filter.following], queryFn: () => community.fetchFeed(filter), enabled });
}

export function useSpaces(enabled: boolean) {
  return useQuery({ queryKey: ["spaces"], queryFn: community.fetchSpaces, enabled, staleTime: 60_000 });
}

/** Short-lived link for a private post photo. */
export function usePostPhotoUrl(path: string | null): string | null {
  const { data } = useQuery({ queryKey: ["post-photo", path], queryFn: () => community.signedPostPhotoUrl(path as string), enabled: path !== null, staleTime: 50 * 60_000 });
  return path ? (data ?? null) : null;
}

/** Short-lived link for a private photo sent in a conversation. */
export function useChatPhotoUrl(path: string | null): string | null {
  const { data } = useQuery({ queryKey: ["chat-photo", path], queryFn: () => chat.signedChatPhotoUrl(path as string), enabled: path !== null, staleTime: 50 * 60_000 });
  return path ? (data ?? null) : null;
}

function useFeedMutation<T>(mutationFn: (input: T) => Promise<void>, extraKeys: string[] = [], notifies = false) {
  const queryClient = useQueryClient();
  const onError = useErrorToast();
  return useMutation({
    mutationFn,
    ...(notifies ? { meta: NOTIFIES } : {}),
    onSuccess: () => Promise.all(["feed", ...extraKeys].map((key) => queryClient.invalidateQueries({ queryKey: [key] }))),
    onError,
  });
}

export function useToggleSpace() {
  const me = useMe();
  return useFeedMutation((input: { communityId: string; joined: boolean }) => community.setSpaceMembership(me.entityId, input.communityId, input.joined), ["spaces"]);
}

export function useCreatePost() {
  const me = useMe();
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const onError = useErrorToast();
  return useMutation({ meta: NOTIFIES,
    mutationFn: async (input: { post: Omit<NewPost, "imagePath" | "videoPath">; photo: File | null; video: File | null }) => {
      const imagePath = input.photo ? await community.uploadPostPhoto(me.userId, input.photo) : null;
      const videoPath = input.video ? await community.uploadPostVideo(me.userId, input.video) : null;
      try {
        await community.createPost(me.entityId, { ...input.post, imagePath, videoPath });
      } catch (error) {
        await community.removePostMedia([imagePath, videoPath]);
        throw error;
      }
    },
    onSuccess: async () => {
      toast.success(t("community.published"));
      await queryClient.invalidateQueries({ queryKey: ["feed"] });
    },
    onError,
  });
}

export function useDeletePost() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const onError = useErrorToast();
  return useMutation({
    mutationFn: community.deletePost,
    onSuccess: async () => {
      toast.success(t("community.deleted"));
      await queryClient.invalidateQueries({ queryKey: ["feed"] });
    },
    onError,
  });
}

export function useReact() {
  const me = useMe();
  return useFeedMutation((input: { postId: string; kind: ReactionKind | null }) => community.setReaction(me.entityId, input.postId, input.kind), [], true);
}

export function useSavePost() {
  const me = useMe();
  return useFeedMutation((input: { postId: string; saved: boolean }) => community.setSaved(me.entityId, input.postId, input.saved));
}

export function useVotePoll() {
  const me = useMe();
  return useFeedMutation((input: { postId: string; optionIndex: number | null }) => community.votePoll(me.entityId, input.postId, input.optionIndex));
}

export function useComments(postId: string, enabled: boolean) {
  return useQuery({ queryKey: ["comments", postId], queryFn: () => community.fetchComments(postId), enabled });
}

export function useAddComment() {
  const me = useMe();
  return useFeedMutation((input: { postId: string; body: string; parentId: string | null; mentionIds: string[] }) => community.addComment(me.entityId, input.postId, input.body, input.parentId, input.mentionIds), ["comments"], true);
}

export function useDeleteComment() {
  return useFeedMutation(community.deleteComment, ["comments"]);
}

export function useFollowing() {
  const me = useMe();
  return useQuery({ queryKey: ["following", me.entityId], queryFn: () => community.fetchFollowing(me.entityId), staleTime: 60_000 });
}

export function useSetFollow() {
  const queryClient = useQueryClient();
  const onError = useErrorToast();
  return useMutation({ meta: NOTIFIES,
    mutationFn: (input: { targetId: string; follow: boolean }) => community.setFollow(input.targetId, input.follow),
    onSuccess: () => Promise.all([queryClient.invalidateQueries({ queryKey: ["following"] }), queryClient.invalidateQueries({ queryKey: ["feed"] })]),
    onError,
  });
}

// ---------- Messages ----------

export function useConversations() {
  return useQuery({ queryKey: ["conversations"], queryFn: chat.fetchConversations, refetchInterval: 60_000 });
}

export function useStartConversation() {
  const queryClient = useQueryClient();
  const onError = useErrorToast();
  return useMutation({ mutationFn: chat.startConversation, onSuccess: () => queryClient.invalidateQueries({ queryKey: ["conversations"] }), onError });
}

export function useCreateGroup() {
  const queryClient = useQueryClient();
  const onError = useErrorToast();
  return useMutation({ meta: NOTIFIES,
    mutationFn: (input: { title: string; memberIds: string[] }) => chat.createGroupConversation(input.title, input.memberIds),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["conversations"] }),
    onError,
  });
}

export function useConversationMembers(conversationId: string, enabled: boolean) {
  return useQuery({ queryKey: ["conversation-members", conversationId], queryFn: () => chat.fetchConversationMembers(conversationId), enabled });
}

export function useAddGroupMembers(conversationId: string) {
  const queryClient = useQueryClient();
  const onError = useErrorToast();
  return useMutation({ meta: NOTIFIES,
    mutationFn: (memberIds: string[]) => chat.addGroupMembers(conversationId, memberIds),
    onSuccess: () => Promise.all([queryClient.invalidateQueries({ queryKey: ["conversation-members", conversationId] }), queryClient.invalidateQueries({ queryKey: ["conversations"] })]),
    onError,
  });
}

export function useLeaveConversation(conversationId: string) {
  const queryClient = useQueryClient();
  const onError = useErrorToast();
  return useMutation({ mutationFn: () => chat.leaveConversation(conversationId), onSuccess: () => queryClient.invalidateQueries({ queryKey: ["conversations"] }), onError });
}

export function useMessages(conversationId: string) {
  return useQuery({ queryKey: ["messages", conversationId], queryFn: () => chat.fetchMessages(conversationId) });
}

export function useSendMessage(conversationId: string) {
  const me = useMe();
  const queryClient = useQueryClient();
  const onError = useErrorToast();
  return useMutation({ meta: NOTIFIES,
    mutationFn: (message: chat.OutgoingMessage) => chat.sendMessage({ userId: me.userId, entityId: me.entityId }, conversationId, message),
    onSuccess: () => Promise.all([queryClient.invalidateQueries({ queryKey: ["messages", conversationId] }), queryClient.invalidateQueries({ queryKey: ["conversations"] })]),
    onError,
  });
}

export function useReactToMessage(conversationId: string) {
  const me = useMe();
  const queryClient = useQueryClient();
  const onError = useErrorToast();
  return useMutation({
    mutationFn: (input: { messageId: string; kind: MessageReactionKind | null }) => chat.setMessageReaction(me.entityId, conversationId, input.messageId, input.kind),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["messages", conversationId] }),
    onError,
  });
}

export function useRespondMessageRequest(conversationId: string) {
  const queryClient = useQueryClient();
  const onError = useErrorToast();
  return useMutation({ meta: NOTIFIES,
    mutationFn: (accept: boolean) => chat.respondMessageRequest(conversationId, accept),
    onSuccess: () => Promise.all([queryClient.invalidateQueries({ queryKey: ["conversations"] }), queryClient.invalidateQueries({ queryKey: ["notifications"] })]),
    onError,
  });
}

export function useMarkConversationRead(conversationId: string) {
  const me = useMe();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (upTo: string) => chat.markConversationRead(me.entityId, conversationId, upTo),
    onSuccess: () => Promise.all([queryClient.invalidateQueries({ queryKey: ["conversations"] }), queryClient.invalidateQueries({ queryKey: ["notifications"] })]),
  });
}

/** Live updates for one open conversation: new messages, reactions, read state and the other side's typing state. */
export function useThreadRealtime(conversationId: string, onPeerTyping: (typing: boolean) => void) {
  const me = useMe();
  const queryClient = useQueryClient();
  const callback = useRef(onPeerTyping);
  callback.current = onPeerTyping;

  useEffect(() => {
    const filter = `conversation_id=eq.${conversationId}`;
    const channel = supabase
      .channel(`thread-${conversationId}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter }, () => {
        callback.current(false);
        void queryClient.invalidateQueries({ queryKey: ["messages", conversationId] });
        void queryClient.invalidateQueries({ queryKey: ["conversations"] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "message_reactions", filter }, () => {
        void queryClient.invalidateQueries({ queryKey: ["messages", conversationId] });
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "conversation_participants", filter }, (payload) => {
        const row = payload.new as { profile_id?: string; typing_at?: string | null };
        if (row.profile_id === me.entityId) return;
        callback.current(Boolean(row.typing_at));
        void queryClient.invalidateQueries({ queryKey: ["conversations"] });
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [conversationId, me.entityId, queryClient]);
}

// ---------- Notifications ----------

export function useNotifications() {
  return useQuery({ queryKey: ["notifications"], queryFn: notifications.fetchNotifications, refetchInterval: 120_000 });
}

/** Keeps the notification and message badges current while the member is signed in. Mount once. */
export function useInboxRealtime() {
  const me = useMe();
  const queryClient = useQueryClient();
  useEffect(() => {
    const channel = supabase
      .channel(`inbox-${me.entityId}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `profile_id=eq.${me.entityId}` }, () => {
        void queryClient.invalidateQueries({ queryKey: ["notifications"] });
        void queryClient.invalidateQueries({ queryKey: ["conversations"] });
        void queryClient.invalidateQueries({ queryKey: ["requests"] });
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [me.entityId, queryClient]);
}

function useNotificationMutation<T>(mutationFn: (input: T) => Promise<void>, key: string) {
  const queryClient = useQueryClient();
  const onError = useErrorToast();
  return useMutation({ mutationFn, onSuccess: () => queryClient.invalidateQueries({ queryKey: [key] }), onError });
}

export function useMarkNotificationRead() {
  return useNotificationMutation(notifications.markNotificationRead, "notifications");
}

export function useMarkAllNotificationsRead() {
  const me = useMe();
  return useNotificationMutation(() => notifications.markAllNotificationsRead(me.entityId), "notifications");
}

export function useDisabledNotificationTypes() {
  return useQuery({ queryKey: ["notification-preferences"], queryFn: notifications.fetchDisabledNotificationTypes });
}

export function useSetNotificationPreference() {
  const me = useMe();
  return useNotificationMutation((input: { type: NotificationPreferenceType; enabled: boolean }) => notifications.setNotificationPreference(me.entityId, input.type, input.enabled), "notification-preferences");
}

// ---------- Moderation ----------

export function useReportContent() {
  const { t } = useI18n();
  const onError = useErrorToast();
  return useMutation({
    mutationFn: (input: { kind: ReportableContent; contentId: string; reason: string; details: string }) => moderation.reportContent(input.kind, input.contentId, input.reason, input.details),
    onSuccess: () => toast.success(t("member.report_sent")),
    onError,
  });
}

export function useModerationReports(enabled: boolean) {
  return useQuery({ queryKey: ["admin", "moderation"], queryFn: moderation.fetchModerationReports, enabled });
}

export function useModerateReport() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const onError = useErrorToast();
  return useMutation({
    mutationFn: (input: { reportId: string; action: ModerationAction }) => moderation.moderateReport(input.reportId, input.action),
    onSuccess: async () => {
      toast.success(t("common.saved"));
      await Promise.all([queryClient.invalidateQueries({ queryKey: ["admin"] }), queryClient.invalidateQueries({ queryKey: ["feed"] })]);
    },
    onError,
  });
}
