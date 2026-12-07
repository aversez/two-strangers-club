export const POST_KINDS = ["text", "question", "story", "travel_plan", "invitation", "poll"] as const;
export type PostKind = (typeof POST_KINDS)[number];

export const REACTION_KINDS = ["like", "love", "inspiring", "curious"] as const;
export type ReactionKind = (typeof REACTION_KINDS)[number];

export type PostVisibility = "members" | "connections";

export const NOTIFICATION_PREFERENCE_TYPES = ["connection_request", "connection_accepted", "message", "post_reaction", "post_comment"] as const;
export type NotificationPreferenceType = (typeof NOTIFICATION_PREFERENCE_TYPES)[number];

export const NOTIFICATION_TYPES = ["connection_request", "connection_accepted", "connection_question", "message", "post_reaction", "post_comment", "comment_reply"] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export type ReportableContent = "post" | "comment" | "message";
export type ModerationAction = "remove_content" | "restore_content" | "resolve" | "dismiss";

export interface FeedPost {
  id: string;
  author_id: string;
  author_name: string;
  author_avatar: string | null;
  author_is_demo: boolean;
  community_id: string | null;
  community_name: string | null;
  kind: PostKind;
  body: string;
  image_path: string | null;
  visibility: PostVisibility;
  poll_options: string[];
  poll_counts: number[];
  my_vote: number | null;
  created_at: string;
  reaction_count: number;
  my_reaction: ReactionKind | null;
  comment_count: number;
  saved: boolean;
  is_mine: boolean;
}

export interface PostComment {
  id: string;
  parent_id: string | null;
  author_id: string;
  author_name: string;
  author_avatar: string | null;
  author_is_demo: boolean;
  body: string;
  created_at: string;
  is_mine: boolean;
}

export interface CommunitySpace {
  id: string;
  slug: string;
  name: string;
  description: string;
  joined: boolean;
}

export interface NewPost {
  kind: PostKind;
  body: string;
  communityId: string | null;
  visibility: PostVisibility;
  pollOptions: string[];
  imagePath: string | null;
}

export interface ConversationSummary {
  id: string;
  other_id: string;
  other_name: string;
  other_avatar: string | null;
  other_is_demo: boolean;
  last_message: string | null;
  last_message_at: string | null;
  last_sender_id: string | null;
  unread_count: number;
  other_last_read_at: string | null;
  created_at: string;
}

export interface ChatMessage {
  id: string;
  conversation_id: string;
  sender_profile_id: string;
  body: string;
  created_at: string;
}

export interface NotificationItem {
  id: string;
  type: string;
  actor_id: string | null;
  actor_name: string | null;
  actor_avatar: string | null;
  entity_type: string | null;
  entity_id: string | null;
  preview: string | null;
  read_at: string | null;
  created_at: string;
}

export interface ModerationReport {
  id: string;
  reporter_name: string | null;
  target_id: string;
  target_name: string | null;
  reason: string;
  details: string | null;
  status: string;
  content_kind: "post" | "comment" | "message" | "deleted" | "profile";
  content_snapshot: string | null;
  content_status: "visible" | "removed" | null;
  created_at: string;
}
