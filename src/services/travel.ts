import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { unwrap } from "@/lib/errors";

export type GuestMode = "hidden" | "nickname" | "profile";
export type TravelOptions = {
  stars: number | null;
  delayed: boolean;
  count: number;
  mode: GuestMode;
  nickname: string | null;
  people: { name: string; id: string | null }[];
};
const client: SupabaseClient = supabase;

export async function travelOptions(
  eventId: string,
): Promise<TravelOptions | null> {
  return unwrap(await client.rpc("club_event_options", { _event_id: eventId }));
}
export async function hotelOffers(): Promise<
  { event_id: string; stars: number }[]
> {
  return unwrap(await client.rpc("club_hotel_offers")) ?? [];
}
export async function saveStars(id: string, stars: number | null) {
  unwrap(await client.rpc("club_event_stars", { _id: id, _stars: stars }));
}
export async function saveVisibility(
  id: string,
  mode: GuestMode,
  nickname: string,
) {
  unwrap(
    await client.rpc("club_event_visibility", {
      _id: id,
      _mode: mode,
      _nickname: nickname,
    }),
  );
}
