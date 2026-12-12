import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { activeReceipts } from "./meeting-store.server";
import {
  bookingUntil,
  defaults,
  minutes,
  recentUntil,
  type SafetyContext,
} from "./safety";

export async function safetyContexts(
  ctx: { userId: string; supabase: SupabaseClient<Database> },
  profile: string,
) {
  const now = Date.now(),
    iso = new Date(now).toISOString();
  const [settings, bookings, visits, invites] = await Promise.all([
    db.from("platform_settings").select("key,value").like("key", "safety.%"),
    db
      .from("event_bookings")
      .select(
        "event_id,checked_in_at,events!inner(title,status,starts_at,ends_at,moderation_state,is_demo,host_profile_id)",
      )
      .eq("profile_id", profile)
      .eq("status", "confirmed")
      .lte("events.starts_at", new Date(now + 86400000).toISOString())
      .order("created_at", { ascending: false }),
    ctx.supabase
      .from("presence_checkins")
      .select("id,expires_at,created_at")
      .eq("profile_id", profile)
      .is("ended_at", null)
      .lte("created_at", iso)
      .gt("expires_at", iso),
    ctx.supabase.rpc("my_presence_invites"),
  ]);
  const duration = (key: keyof typeof defaults) =>
    minutes(
      settings.data?.find((s) => s.key === "safety." + key + "_minutes")?.value,
      defaults[key],
    );
  const options: SafetyContext[] = [];
  for (const b of bookings.data ?? []) {
    const e = b.events;
    if (!e) continue;
    const until = bookingUntil(
      e,
      now,
      duration("before"),
      duration("event"),
      b.checked_in_at,
    );
    if (until)
      options.push({
        kind: "event",
        id: b.event_id,
        title: e.title,
        host: !!e.host_profile_id,
        until,
      });
  }
  for (const v of visits.data ?? [])
    options.push({
      kind: "visit",
      id: v.id,
      title: "",
      host: false,
      until: Date.parse(v.expires_at),
    });
  const accepted = (invites.data ?? []).filter(
    (i) => i.status === "accepted" && i.direction === "received",
  );
  if (accepted.length) {
    const result = await db
      .from("presence_invites")
      .select("id,presence_checkins!inner(expires_at,ended_at)")
      .in(
        "id",
        accepted.map((i) => i.id),
      )
      .eq("status", "accepted");
    for (const i of result.data ?? []) {
      const v = i.presence_checkins;
      if (v && !v.ended_at && Date.parse(v.expires_at) > now)
        options.push({
          kind: "invite",
          id: i.id,
          title: "",
          host: false,
          until: Date.parse(v.expires_at),
        });
    }
  }
  const qr = duration("qr");
  const receipts = await activeReceipts(ctx.userId, now, qr).catch(() => []);
  for (const receipt of receipts) {
    const until = recentUntil(receipt.confirmedAt, now, qr);
    if (until)
      options.push({
        kind: "meeting",
        id: receipt.id,
        title: "",
        host: false,
        until,
      });
  }
  return { options, now: Date.now() };
}
