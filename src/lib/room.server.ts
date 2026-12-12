import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { proposal, respond, type action, type Proposal } from "@/domain/room";
import { z } from "zod";

type Context = { supabase: SupabaseClient<Database>; userId: string };
const bytes = new TextEncoder();
const envelope = z.object({ iv: z.string(), payload: z.string() });
async function encryption() {
  const secret = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!secret) throw Error("UNAVAILABLE");
  const seed = await crypto.subtle.digest(
    "SHA-256",
    bytes.encode("ts-brief-v1/" + secret),
  );
  return crypto.subtle.importKey("raw", seed, "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
}
const encode = (buf: Uint8Array) => btoa(String.fromCharCode(...buf));
const decode = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export async function seal(key: string, value: Proposal) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: bytes.encode(key) },
    await encryption(),
    bytes.encode(JSON.stringify(value)),
  );
  return { iv: encode(iv), payload: encode(new Uint8Array(data)) };
}
export async function read(key: string, raw: unknown) {
  const { iv, payload } = envelope.parse(raw);
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: decode(iv), additionalData: bytes.encode(key) },
    await encryption(),
    decode(payload),
  );
  return {
    iv,
    room: proposal.parse(JSON.parse(new TextDecoder().decode(plain))),
  };
}

type Item = Proposal & { peer: string; name: string; external?: boolean };
type Action = z.infer<typeof action>;

// Guest games live inside the original referral, so redeeming a code is atomic.
// Only the two parties can see the game. A referral never creates a connection.
async function guestRooms(
  ctx: Context,
  me: string,
  input: Extract<Action, { type: "list" | "guestReply" | "guestClose" }>,
) {
  const out: Item[] = [];
  let query = db
    .from("platform_settings")
    .select("key,value")
    .like("key", "admission.member.%")
    .not("value->>iv", "is", null)
    .or("value->>gameFrom.eq." + me + ",value->>guest.eq." + me);
  if (input.type !== "list")
    query = query.in("key", [
      "admission.member." + me,
      "admission.member." + input.peer,
    ]);
  const records = await query;
  if (records.error) throw Error("FAILED");
  const waiting = [];
  for (const entry of records.data) {
    const value = z
      .object({
        guest: z.string().uuid(),
        issuer: z.string().uuid(),
        gameFrom: z.string().uuid(),
        vouchedAt: z.number(),
        claimedAt: z.number(),
      })
      .parse(entry.value);
    const { gameFrom, ...referral } = value;
    if (
      entry.key !== "admission.member." + value.guest ||
      (gameFrom !== me && value.guest !== me)
    )
      continue;
    const { iv, room } = await read(entry.key, entry.value);
    if (room.from !== gameFrom || room.to !== value.guest) continue;
    const peer = room.to === me ? room.from : room.to;
    if (input.type !== "list" && (peer !== input.peer || input.id !== room.id))
      continue;
    const expired = room.expires <= Date.now();
    if (expired || input.type === "guestClose") {
      // Keep the membership and the sponsor audit after a withdrawal.
      const result = await db
        .from("platform_settings")
        .update({ value: referral })
        .eq("key", entry.key)
        .eq("value->>iv", iv)
        .select("key");
      if (result.error) throw Error("FAILED");
      if (input.type === "guestClose" && result.data.length) return out;
      continue;
    }
    waiting.push({ room, peer, iv, key: entry.key, value });
  }
  for (let i = 0; i < waiting.length; i += 40) {
    const chunk = waiting.slice(i, i + 40);
    const visible = await ctx.supabase.rpc("member_cards", {
      _ids: chunk.map((x) => x.peer),
    });
    if (visible.error) throw Error("FAILED");
    for (const entry of chunk) {
      const { room, peer, key, value, iv } = entry;
      const card = visible.data.find((x) => x.id === peer && !x.is_demo);
      if (!card) continue;
      if (input.type === "list") {
        out.push({ ...room, peer, name: card.display_name, external: true });
        continue;
      }
      if (input.type !== "guestReply") continue;
      const [blocked, ok] = await Promise.all([
        db.rpc("is_blocked_between", { _a: me, _b: peer }),
        db.rpc("is_approved", { _profile_id: peer }),
      ]);
      if (blocked.error || blocked.data || !ok.data) throw Error("FORBIDDEN");
      const next = respond(room, me, input.id, input.answer, Date.now());
      const saved = await db
        .from("platform_settings")
        .update({ value: { ...value, ...(await seal(key, next)) } })
        .eq("key", key)
        .eq("value->>iv", iv)
        .select("key")
        .single();
      if (!saved.data) throw Error("STALE");
      return out;
    }
  }
  if (input.type !== "list") throw Error("INVALID");
  return out;
}

export async function rooms(ctx: Context, input: z.infer<typeof action>) {
  const [approved, actor] = await Promise.all([
    ctx.supabase.rpc("is_approved", { _profile_id: ctx.userId }),
    ctx.supabase.rpc("my_entity_id"),
  ]);
  const me = actor.data;
  if (!approved.data || !me) throw Error("FORBIDDEN");
  if (input.type === "guestClose" || input.type === "guestReply")
    return guestRooms(ctx, me, input);
  const edges = await ctx.supabase
    .from("connections")
    .select("id,profile_a,profile_b")
    .or("profile_a.eq." + me + ",profile_b.eq." + me);
  if (edges.error) throw Error("FAILED");
  const peers = new Map<string, string>();
  for (const edge of edges.data) {
    const peer: string =
      edge.profile_a === me ? edge.profile_b : edge.profile_a;
    if (peer !== me && (input.type === "list" || input.peer === peer))
      peers.set("brief.v1." + edge.id, peer);
  }
  const out: Item[] =
    input.type === "list" ? await guestRooms(ctx, me, input) : [];
  const keys = [...peers.keys()];
  if (!keys.length && input.type !== "list") throw Error("FORBIDDEN");
  for (let i = 0; i < keys.length; i += 40) {
    const chunk = keys.slice(i, i + 40);
    const saved = await db
      .from("platform_settings")
      .select("key,value")
      .in("key", chunk);
    if (saved.error) throw Error("FAILED");
    const wanted = input.type === "list" ? saved.data.map((x) => x.key) : chunk;
    if (!wanted.length) continue;
    const visible = await ctx.supabase.rpc("member_cards", {
      _ids: wanted.map((k) => peers.get(k)!),
    });
    if (visible.error) throw Error("FAILED");
    for (const key of wanted) {
      const peer = peers.get(key)!;
      const card = visible.data.find((x) => x.id === peer && !x.is_demo);
      if (!card) {
        if (input.type === "list") continue;
        throw Error("FORBIDDEN");
      }
      const entry = saved.data.find((x) => x.key === key);
      const old = entry ? await read(key, entry.value) : null;
      const room = old?.room;
      if (
        room &&
        !(
          (room.from === me && room.to === peer) ||
          (room.from === peer && room.to === me)
        )
      )
        throw Error("FORBIDDEN");
      const now = Date.now();
      if (old && room && room.expires <= now) {
        const cleared = await db
          .from("platform_settings")
          .delete()
          .eq("key", key)
          .eq("value->>iv", old.iv);
        if (cleared.error) throw Error("FAILED");
        if (input.type === "list") continue;
      }
      if (input.type === "list") {
        if (room) out.push({ ...room, peer, name: card.display_name });
        continue;
      }
      const [blocked, ok] = await Promise.all([
        db.rpc("is_blocked_between", { _a: me, _b: peer }),
        db.rpc("is_approved", { _profile_id: peer }),
      ]);
      if (blocked.error || blocked.data || !ok.data) throw Error("FORBIDDEN");
      if (input.type === "send") {
        if (room && room.expires > now) throw Error("EXISTS");
        const value = await seal(key, {
          id: crypto.randomUUID(),
          from: me,
          to: peer,
          expires: now + 86400000,
          rounds: input.rounds,
          answer: null,
        });
        const put = await db
          .from("platform_settings")
          .insert({ key, value, description: "Brief · 24h" });
        if (put.error) throw Error("FAILED");
      } else {
        if (!old || !room || room.id !== input.id || room.expires <= now)
          throw Error("INVALID");
        const q =
          input.type === "close"
            ? db.from("platform_settings").delete()
            : db.from("platform_settings").update({
                value: await seal(
                  key,
                  respond(room, me, input.id, input.answer, now),
                ),
              });
        const saved = await q
          .eq("key", key)
          .eq("value->>iv", old.iv)
          .select("key")
          .single();
        if (!saved.data || saved.error) throw Error("STALE");
      }
      return out;
    }
  }
  return out;
}
