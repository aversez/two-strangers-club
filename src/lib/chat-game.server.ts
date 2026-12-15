import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { chatGameState, gameView, newChatGame, transition, type ChatGame, type ChatGameAction } from "@/domain/chat-game";

type Context = { supabase: SupabaseClient<Database>; userId: string };
const encoder = new TextEncoder();
async function key() {
  const secret = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!secret) throw Error("UNAVAILABLE");
  return crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", encoder.encode("ts-chat-game-v1/" + secret)), "AES-GCM", false, ["encrypt","decrypt"]);
}
const encode = (buffer: Uint8Array) => {
  let text = "";
  for (const byte of buffer) text += String.fromCharCode(byte);
  return btoa(text);
};
const decode = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
async function seal(id: string, value: ChatGame) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const result = await crypto.subtle.encrypt({ name:"AES-GCM", iv, additionalData:encoder.encode(id) }, await key(), encoder.encode(JSON.stringify(value)));
  return { iv:encode(iv), payload:encode(new Uint8Array(result)) };
}
async function read(id: string, raw: unknown) {
  if (!raw || typeof raw !== "object" || !("iv" in raw) || !("payload" in raw) || typeof raw.iv !== "string" || typeof raw.payload !== "string") throw Error("INVALID");
  const plain = await crypto.subtle.decrypt({ name:"AES-GCM", iv:decode(raw.iv), additionalData:encoder.encode(id) }, await key(), decode(raw.payload));
  return { iv:raw.iv, game:chatGameState.parse(JSON.parse(new TextDecoder().decode(plain))) };
}

export async function playChatGame(context: Context, data: ChatGameAction): Promise<{ game: ChatGame | null; me: string; noticeSent?: boolean; serverNow: number }> {
    const [approved, actor, roster] = await Promise.all([
      context.supabase.rpc("is_approved", { _profile_id:context.userId }),
      context.supabase.rpc("my_entity_id"),
      context.supabase.rpc("conversation_members", { _conversation_id:data.conversation }),
    ]);
    const me = actor.data;
    if (approved.error || !approved.data || actor.error || !me || roster.error || !roster.data?.some((p) => p.id === me)) throw Error("FORBIDDEN");
    const players = roster.data.map((p) => p.id).sort();
    if (players.length < 2 || players.length > 32 || roster.data.some((p) => p.is_demo)) throw Error("FORBIDDEN");
    const conversation = await db.from("conversations").select("request_status").eq("id",data.conversation).single();
    if (conversation.error || !["none","accepted"].includes(conversation.data.request_status)) throw Error("FORBIDDEN");
    // A shared couple entity is not an individual consent identity.
    if (me !== context.userId) throw Error("FORBIDDEN");
    const [profiles, blocks, approvals] = await Promise.all([
      db.from("profiles").select("id,user_id,account_type,is_demo").in("id",players),
      db.from("blocks").select("id").in("blocker_profile_id",players).in("blocked_profile_id",players).limit(1),
      Promise.all(players.map(p=>db.rpc("is_approved",{_profile_id:p}))),
    ]);
    if(profiles.error||profiles.data.length!==players.length||profiles.data.some(p=>p.is_demo||p.account_type!=="individual"||p.id!==p.user_id)||blocks.error||blocks.data.length||approvals.some(p=>p.error||p.data!==true))throw Error("FORBIDDEN");
    const storageKey = "chat.game.v1." + data.conversation;
    const saved = await db.from("platform_settings").select("value").eq("key",storageKey).maybeSingle();
    if (saved.error) throw Error("FAILED");
    const previous = saved.data ? await read(storageKey,saved.data.value) : null;
    const now = Date.now();
    const current = previous?.game;
    const sameRoster = current && current.players.length === players.length && current.players.every((p,i) => p === players[i]);
    const available = !!current && sameRoster && current.expires > now;
    if (data.type === "get") {
      // Expiration must remove the stored payload, not merely hide it in the UI.
      // Compare-and-delete prevents racing with a newer invitation.
      if (previous && current && current.expires <= now) {
        const removal = await db.from("platform_settings").delete().eq("key",storageKey).eq("value->>iv",previous.iv);
        if (removal.error) throw Error("FAILED");
      }
      return { game:available ? gameView(current!,me) : null, me,serverNow:Date.now() };
    }
    let next: ChatGame;
    if (data.type === "create") {
      if (available && current!.status !== "finished" && current!.status !== "stopped") throw Error("EXISTS");
      next = newChatGame(crypto.randomUUID(),me,players,data.prompts,now,data.suggestedSeconds);
    } else {
      if (!available || !current) throw Error("STALE");
      next = transition(current,me,data,now);
    }
    const value = await seal(storageKey,next);
    const write = previous
      ? await db.from("platform_settings").update({ value }).eq("key",storageKey).eq("value->>iv",previous.iv).select("key").maybeSingle()
      : await db.from("platform_settings").insert({ key:storageKey,value,description:"Private chat game · 24h" }).select("key").single();
    if (write.error || !write.data) throw Error("STALE");
    if (data.type === "create") {
      // Standard chat notification uses the caller's existing message permissions.
      const notice = await context.supabase.from("messages").insert({
        conversation_id:data.conversation,sender_profile_id:me,body:"TWO STRANGERS · Game invitation",
      });
      return { game:gameView(next,me),me,noticeSent:!notice.error,serverNow:Date.now() };
    }
    return { game:gameView(next,me),me,serverNow:Date.now() };
}
