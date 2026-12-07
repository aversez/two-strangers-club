import type { ConnectionRequestRow, InteractionKind, MemberCard, RequestAction } from "@/domain/types";
import { supabase } from "@/integrations/supabase/client";
import { unwrap } from "@/lib/errors";

export async function fetchDiscoverCards(): Promise<MemberCard[]> {
  return (unwrap(await supabase.rpc("member_cards", {})) ?? []) as unknown as MemberCard[];
}

export async function fetchCardsByIds(ids: string[]): Promise<MemberCard[]> {
  if (ids.length === 0) return [];
  return (unwrap(await supabase.rpc("member_cards", { _ids: ids })) ?? []) as unknown as MemberCard[];
}

export async function setInteraction(entityId: string, targetId: string, kind: InteractionKind, active: boolean): Promise<void> {
  if (active) {
    const { error } = await supabase.from("profile_interactions").insert({ actor_profile_id: entityId, target_profile_id: targetId, kind });
    // 23505 = already present; the wanted state is reached either way.
    if (error && error.code !== "23505") throw new Error(error.message);
    return;
  }
  const { error } = await supabase.from("profile_interactions").delete().eq("actor_profile_id", entityId).eq("target_profile_id", targetId).eq("kind", kind);
  if (error) throw new Error(error.message);
}

export async function fetchSavedCards(): Promise<MemberCard[]> {
  const rows = unwrap(await supabase.from("profile_interactions").select("target_profile_id").eq("kind", "save").order("created_at", { ascending: false })) ?? [];
  return fetchCardsByIds(rows.map((r) => r.target_profile_id));
}

export interface RequestWithCard {
  request: ConnectionRequestRow;
  direction: "received" | "sent";
  other: MemberCard | null;
}

export async function fetchRequests(entityId: string): Promise<RequestWithCard[]> {
  const rows = unwrap(await supabase.from("connection_requests").select("*").order("created_at", { ascending: false }).limit(200)) ?? [];
  const otherIds = [...new Set(rows.map((r) => (r.to_profile_id === entityId ? r.from_profile_id : r.to_profile_id)))];
  const cards = await fetchCardsByIds(otherIds);
  const byId = new Map(cards.map((c) => [c.id, c]));
  return rows.map((request) => {
    const direction = request.to_profile_id === entityId ? "received" : "sent";
    const otherId = direction === "received" ? request.from_profile_id : request.to_profile_id;
    return { request, direction, other: byId.get(otherId) ?? null };
  });
}

export async function fetchConnections(entityId: string): Promise<MemberCard[]> {
  const rows = unwrap(await supabase.from("connections").select("profile_a, profile_b, created_at").order("created_at", { ascending: false })) ?? [];
  return fetchCardsByIds(rows.map((r) => (r.profile_a === entityId ? r.profile_b : r.profile_a)));
}

export async function sendConnectionRequest(input: { to: string; why: string; inCommon: string; lookingFor: string }): Promise<string> {
  return unwrap(await supabase.rpc("send_connection_request", { _to: input.to, _why: input.why, _in_common: input.inCommon, _looking_for: input.lookingFor })) as string;
}

export async function respondToRequest(requestId: string, action: RequestAction, message?: string): Promise<void> {
  unwrap(await supabase.rpc("respond_connection_request", message === undefined ? { _request_id: requestId, _action: action } : { _request_id: requestId, _action: action, _message: message }));
}

export async function removeConnection(otherId: string): Promise<void> {
  const { error } = await supabase.rpc("remove_connection", { _other: otherId });
  if (error) throw new Error(error.message);
}

export async function blockMember(targetId: string): Promise<void> {
  const { error } = await supabase.rpc("block_member", { _target: targetId });
  if (error) throw new Error(error.message);
}

export async function unblockMember(entityId: string, targetId: string): Promise<void> {
  const { error } = await supabase.from("blocks").delete().eq("blocker_profile_id", entityId).eq("blocked_profile_id", targetId);
  if (error) throw new Error(error.message);
}

export interface BlockedMember {
  id: string;
  display_name: string;
  blocked_at: string;
}

export async function fetchBlocked(): Promise<BlockedMember[]> {
  return (unwrap(await supabase.rpc("my_blocked_members")) ?? []) as BlockedMember[];
}

export async function reportMember(entityId: string, targetId: string, reason: string, details: string): Promise<void> {
  const { error } = await supabase.from("reports").insert({ reporter_profile_id: entityId, target_profile_id: targetId, reason, details: details.trim() || null });
  if (error) throw new Error(error.message);
}
