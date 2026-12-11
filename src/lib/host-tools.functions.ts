import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

async function authorize(db: SupabaseClient, eventId: string) {
  const identity = await db.rpc("my_entity_id");
  const terms = await db.rpc("host_terms");
  if (identity.error || !identity.data || terms.error || !terms.data?.can_host)
    throw new Error("FORBIDDEN");
  const admin: SupabaseClient = supabaseAdmin;
  const event = await admin
    .from("events")
    .select("id,status,moderation_state,title,starts_at")
    .eq("id", eventId)
    .eq("host_profile_id", identity.data)
    .eq("member_hosted", true)
    .single();
  if (
    event.error ||
    event.data.status === "cancelled" ||
    event.data.moderation_state === "removed"
  )
    throw new Error("EVENT_UNAVAILABLE");
  return { profileId: String(identity.data), event: event.data };
}
export const arrivalCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ context, data }) => {
    const { event } = await authorize(context.supabase, data.id);
    if (event.status !== "published") throw new Error("EVENT_UNAVAILABLE");
    const bytes = crypto.getRandomValues(new Uint8Array(5));
    const code = Array.from(bytes, (b) => b.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase();
    const update = await supabaseAdmin
      .from("event_private")
      .update({ checkin_code: code })
      .eq("event_id", data.id)
      .is("checkin_code", null);
    if (update.error) throw new Error("CHECKIN_UNAVAILABLE");
    const read = await supabaseAdmin
      .from("event_private")
      .select("checkin_code")
      .eq("event_id", data.id)
      .single();
    if (read.error || !read.data.checkin_code)
      throw new Error("CHECKIN_UNAVAILABLE");
    return read.data.checkin_code;
  });

export const requestFilm = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        id: z.string().uuid(),
        requestId: z.string().uuid(),
        equipment: z.enum(["club", "rent", "specialist"]),
        venue: z.enum(["on location", "club studio", "rented studio"]),
        notes: z.string().trim().max(800),
      })
      .parse(input),
  )
  .handler(async ({ context, data }) => {
    const { profileId, event } = await authorize(context.supabase, data.id);
    if (new Date(event.starts_at).getTime() <= Date.now())
      throw new Error("EVENT_UNAVAILABLE");
    const { error } = await supabaseAdmin
      .from("concierge_requests")
      .insert({
        id: data.requestId,
        profile_id: profileId,
        subject: ("Film · " + event.title).slice(0, 120),
        details: [
          event.id,
          event.starts_at,
          data.equipment,
          data.venue,
          data.notes,
        ]
          .filter(Boolean)
          .join(" · "),
      });
    if (error && error.code !== "23505") throw new Error("REQUEST_FAILED");
    return true;
  });
