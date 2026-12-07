import type { ChatMessage, ConversationSummary } from "@/domain/social";
import { supabase } from "@/integrations/supabase/client";
import { unwrap } from "@/lib/errors";

const MESSAGE_PAGE = 200;

export async function fetchConversations(): Promise<ConversationSummary[]> {
  return (unwrap(await supabase.rpc("my_conversations")) ?? []) as unknown as ConversationSummary[];
}

/** Opens the existing direct conversation with a connection, or creates it. */
export async function startConversation(otherId: string): Promise<string> {
  return unwrap(await supabase.rpc("start_conversation", { _other: otherId })) as string;
}

export async function fetchMessages(conversationId: string): Promise<ChatMessage[]> {
  const rows =
    unwrap(
      await supabase
        .from("messages")
        .select("id, conversation_id, sender_profile_id, body, created_at")
        .eq("conversation_id", conversationId)
        .eq("status", "visible")
        .order("created_at", { ascending: false })
        .limit(MESSAGE_PAGE),
    ) ?? [];
  return rows.reverse();
}

export async function sendMessage(entityId: string, conversationId: string, body: string): Promise<void> {
  unwrap(await supabase.from("messages").insert({ conversation_id: conversationId, sender_profile_id: entityId, body: body.trim() }));
}

/** Marks everything up to the given message time as read and clears the matching notification. */
export async function markConversationRead(entityId: string, conversationId: string, upTo: string): Promise<void> {
  unwrap(await supabase.from("conversation_participants").update({ last_read_at: upTo }).eq("conversation_id", conversationId).eq("profile_id", entityId));
  unwrap(await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("profile_id", entityId).eq("entity_id", conversationId).eq("type", "message").is("read_at", null));
}

export async function setTyping(entityId: string, conversationId: string, typing: boolean): Promise<void> {
  await supabase
    .from("conversation_participants")
    .update({ typing_at: typing ? new Date().toISOString() : null })
    .eq("conversation_id", conversationId)
    .eq("profile_id", entityId);
}
