import type { NearbyMember, Presence, PresenceInput, PresenceInvite, PresenceSharing } from "@/domain/presence";
import { supabase } from "@/integrations/supabase/client";
import { unwrap } from "@/lib/errors";
import { fetchCardsByIds } from "@/services/members";

const PRESENCE_COLUMNS = "id, place_name, place_kind, city, event_id, open_to_meet, audience, show_place, expires_at, created_at";

/** The member's running check-in, or null. Only their own rows are readable. */
export async function fetchMyPresence(): Promise<Presence | null> {
  const rows = unwrap(await supabase.from("presence_checkins").select(PRESENCE_COLUMNS).is("ended_at", null).gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false }).limit(1)) ?? [];
  return (rows[0] as Presence | undefined) ?? null;
}

export async function startPresence(input: PresenceInput): Promise<string> {
  const base = { _place_name: input.placeName.trim(), _place_kind: input.placeKind, _city: input.city.trim(), _open: input.open, _audience: input.audience, _show_place: input.showPlace };
  return unwrap(await supabase.rpc("start_presence", input.eventId ? { ...base, _event_id: input.eventId } : base)) as string;
}

export async function setPresenceSharing(sharing: PresenceSharing): Promise<void> {
  unwrap(await supabase.rpc("set_presence_sharing", { _open: sharing.open, _audience: sharing.audience, _show_place: sharing.showPlace }));
}

export async function stopPresence(): Promise<void> {
  unwrap(await supabase.rpc("stop_presence"));
}

type NearbyRow = Omit<NearbyMember, "card">;

/** Members nearby who are open to meet and whose profile this member may see. */
export async function fetchNearbyMembers(): Promise<NearbyMember[]> {
  const rows = (unwrap(await supabase.rpc("nearby_members")) ?? []) as unknown as NearbyRow[];
  const cards = new Map((await fetchCardsByIds(rows.map((row) => row.profile_id))).map((card) => [card.id, card]));
  return rows.flatMap((row) => {
    const card = cards.get(row.profile_id);
    return card ? [{ ...row, card }] : [];
  });
}

type InviteRow = Omit<PresenceInvite, "card">;

export async function fetchPresenceInvites(): Promise<PresenceInvite[]> {
  const rows = (unwrap(await supabase.rpc("my_presence_invites")) ?? []) as unknown as InviteRow[];
  const cards = new Map((await fetchCardsByIds([...new Set(rows.map((row) => row.other_profile_id))])).map((card) => [card.id, card]));
  return rows.map((row) => ({ ...row, card: cards.get(row.other_profile_id) ?? null }));
}

export async function sendPresenceInvite(input: { to: string; message: string }): Promise<string> {
  const message = input.message.trim();
  return unwrap(await supabase.rpc("send_presence_invite", message ? { _to: input.to, _message: message } : { _to: input.to })) as string;
}

export async function respondPresenceInvite(input: { inviteId: string; accept: boolean }): Promise<void> {
  unwrap(await supabase.rpc("respond_presence_invite", { _invite_id: input.inviteId, _accept: input.accept }));
}
