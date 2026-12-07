import { MESSAGE_REACTIONS, type ChatMessage, type ConversationSummary, type MessageReaction, type MessageReactionKind } from "@/domain/social";
import { supabase } from "@/integrations/supabase/client";
import { ServiceError, unwrap } from "@/lib/errors";
import { isValidPhoto } from "@/services/me";

const MESSAGE_PAGE = 200;
const CHAT_MEDIA_BUCKET = "chat-media";

export async function fetchConversations(): Promise<ConversationSummary[]> {
  return (unwrap(await supabase.rpc("my_conversations")) ?? []) as unknown as ConversationSummary[];
}

/** Opens the direct conversation with a member, or creates it: a normal one for connections, a message request otherwise. */
export async function startConversation(otherId: string): Promise<string> {
  return unwrap(await supabase.rpc("start_conversation", { _other: otherId })) as string;
}

export async function respondMessageRequest(conversationId: string, accept: boolean): Promise<void> {
  unwrap(await supabase.rpc("respond_message_request", { _conversation_id: conversationId, _accept: accept }));
}

function isReactionKind(kind: string | null): kind is MessageReactionKind {
  return kind !== null && (MESSAGE_REACTIONS as readonly string[]).includes(kind);
}

export async function fetchMessages(conversationId: string): Promise<ChatMessage[]> {
  const [messages, reactions] = await Promise.all([
    supabase
      .from("messages")
      .select("id, conversation_id, sender_profile_id, body, image_path, created_at")
      .eq("conversation_id", conversationId)
      .eq("status", "visible")
      .order("created_at", { ascending: false })
      .limit(MESSAGE_PAGE),
    supabase.from("message_reactions").select("message_id, profile_id, kind").eq("conversation_id", conversationId).not("kind", "is", null),
  ]);
  const byMessage = new Map<string, MessageReaction[]>();
  for (const row of unwrap(reactions) ?? []) {
    if (!isReactionKind(row.kind)) continue;
    byMessage.set(row.message_id, [...(byMessage.get(row.message_id) ?? []), { profile_id: row.profile_id, kind: row.kind }]);
  }
  return (unwrap(messages) ?? []).reverse().map((message) => ({ ...message, reactions: byMessage.get(message.id) ?? [] }));
}

/** Uploads into the conversation's private folder; only its participants can open the file. */
async function uploadChatPhoto(userId: string, conversationId: string, file: File): Promise<string> {
  if (!isValidPhoto(file)) throw new ServiceError("PHOTO_INVALID");
  const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `${conversationId}/${userId}/${crypto.randomUUID()}.${extension}`;
  const upload = await supabase.storage.from(CHAT_MEDIA_BUCKET).upload(path, file, { contentType: file.type, upsert: false });
  if (upload.error) throw new ServiceError(upload.error.message);
  return path;
}

export async function signedChatPhotoUrl(path: string): Promise<string | null> {
  const { data, error } = await supabase.storage.from(CHAT_MEDIA_BUCKET).createSignedUrl(path, 60 * 60);
  return error ? null : data.signedUrl;
}

export interface OutgoingMessage {
  body: string;
  photo: File | null;
}

export async function sendMessage(sender: { userId: string; entityId: string }, conversationId: string, message: OutgoingMessage): Promise<void> {
  const imagePath = message.photo ? await uploadChatPhoto(sender.userId, conversationId, message.photo) : null;
  const { error } = await supabase.from("messages").insert({ conversation_id: conversationId, sender_profile_id: sender.entityId, body: message.body.trim(), image_path: imagePath });
  if (error) {
    if (imagePath) await supabase.storage.from(CHAT_MEDIA_BUCKET).remove([imagePath]);
    throw new ServiceError(error.message);
  }
}

/** One reaction per member and message; `null` withdraws it. */
export async function setMessageReaction(entityId: string, conversationId: string, messageId: string, kind: MessageReactionKind | null): Promise<void> {
  unwrap(
    await supabase
      .from("message_reactions")
      .upsert({ message_id: messageId, conversation_id: conversationId, profile_id: entityId, kind, updated_at: new Date().toISOString() }, { onConflict: "message_id,profile_id" }),
  );
}

/** Marks everything up to the given message time as read and clears the matching notifications. */
export async function markConversationRead(entityId: string, conversationId: string, upTo: string): Promise<void> {
  unwrap(await supabase.from("conversation_participants").update({ last_read_at: upTo }).eq("conversation_id", conversationId).eq("profile_id", entityId));
  unwrap(await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("profile_id", entityId).eq("entity_id", conversationId).eq("entity_type", "conversation").is("read_at", null));
}

export async function setTyping(entityId: string, conversationId: string, typing: boolean): Promise<void> {
  await supabase
    .from("conversation_participants")
    .update({ typing_at: typing ? new Date().toISOString() : null })
    .eq("conversation_id", conversationId)
    .eq("profile_id", entityId);
}
