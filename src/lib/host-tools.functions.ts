import { safetyContexts } from "./safety.server";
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
    const { error } = await supabaseAdmin.from("concierge_requests").insert({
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

// A signed routing tag prevents an ordinary concierge request from reaching a host.
async function tag(id: string, booking: string, profile: string) {
  const key = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!key) throw Error("UNAVAILABLE");
  const enc = new TextEncoder();
  const k = await crypto.subtle.importKey(
    "raw",
    enc.encode(key),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return btoa(
    String.fromCharCode(
      ...new Uint8Array(
        await crypto.subtle.sign(
          "HMAC",
          k,
          enc.encode(["sos", id, booking, profile].join(":")),
        ),
      ),
    ),
  ).slice(0, 22);
}
export const getSafetyContexts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const profile = (await context.supabase.rpc("my_entity_id")).data;
    if (!profile) throw Error("FORBIDDEN");
    return safetyContexts(context, profile);
  });
export const raiseSOS = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        source: z.string().regex(/^[0-9a-f-]{32,36}$/),
        host: z.boolean(),
        message: z.string().trim().max(250),
      })
      .parse(input),
  )
  .handler(async ({ context, data }) => {
    const profile = (await context.supabase.rpc("my_entity_id")).data;
    if (!profile) throw Error("FORBIDDEN");
    const active = (await safetyContexts(context, profile)).options.find(
      (x) => x.id === data.source && x.until > Date.now(),
    );
    if (!active || (data.host && !active.host)) throw Error("UNAVAILABLE");
    const event = active.kind === "event" ? active.id : undefined;
    const db: SupabaseClient = supabaseAdmin;
    const id = crypto.randomUUID();
    let subject = "SOS · Club",
      place = active.kind + " · " + active.id;
    if (event) {
      const { data: b } = await db
        .from("event_bookings")
        .select("id,seats,events!inner(title,city,host_profile_id,status)")
        .eq("event_id", event)
        .eq("profile_id", profile)
        .eq("status", "confirmed")
        .maybeSingle();
      const e = Array.isArray(b?.events) ? b?.events[0] : b?.events;
      if (
        !b ||
        !e ||
        e.status !== "published" ||
        (data.host && !e.host_profile_id)
      )
        throw Error("UNAVAILABLE");
      subject = data.host
        ? "SOS · " + event + " · " + (await tag(id, b.id, profile))
        : "SOS · Club";
      place = [e.title, e.city, b.id, b.seats].join(" · ");
    }
    const { error } = await db.from("concierge_requests").insert({
      id,
      profile_id: profile,
      subject,
      details: JSON.stringify({ message: data.message, place }),
    });
    if (error) throw Error("FAILED");
    await refreshSafety(data.host && event ? ["club", event] : ["club"]);
    return id;
  });
export const safetyDesk = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        mode: z.enum(["member", "club", "host"]),
        id: z.string().uuid().optional(),
        ack: z.string().uuid().optional(),
      })
      .parse(input),
  )
  .handler(async ({ context, data }) => {
    const db: SupabaseClient = supabaseAdmin;
    if (data.mode !== "club" && !data.id) throw Error("FORBIDDEN");
    const host = data.mode === "host";
    if (host) {
      if (!data.id) throw Error("FORBIDDEN");
      await authorize(context.supabase, data.id);
    }
    if (
      data.mode === "club" &&
      !(await context.supabase.rpc("is_staff", { _user_id: context.userId }))
        .data
    )
      throw Error("FORBIDDEN");
    const bookings = host
      ? await db
          .from("event_bookings")
          .select(
            "id,profile_id,status,seats,checked_in_at,created_at,attendee_nickname,attendee_visibility",
          )
          .eq("event_id", data.id)
          .order("created_at", { ascending: false })
      : { data: [], error: null };
    if (bookings.error) throw Error("UNAVAILABLE");
    let q = db
      .from("concierge_requests")
      .select("id,subject,details,status,staff_reply,created_at,profile_id")
      .like("subject", host ? "SOS · " + data.id + " · %" : "SOS · %")
      .order("created_at", { ascending: false });
    if (data.mode === "member")
      q = q
        .eq("id", data.id)
        .eq("profile_id", (await context.supabase.rpc("my_entity_id")).data);
    else q = q.in("status", ["open", "in_progress"]);
    const { data: rows, error } = await q.limit(100);
    if (error) throw Error("UNAVAILABLE");
    const alerts = [];
    for (const row of rows) {
      const b = bookings.data?.find(
        (b) => b.profile_id === row.profile_id && b.status === "confirmed",
      );
      if (
        host &&
        (!b ||
          !row.subject.endsWith(
            " · " + (await tag(row.id, b.id, b.profile_id)),
          ))
      )
        continue;
      let details;
      try {
        details = JSON.parse(row.details);
      } catch {
        continue;
      }
      if (
        typeof details?.message !== "string" ||
        typeof details.place !== "string"
      )
        continue;
      if (
        data.ack === row.id &&
        data.mode !== "member" &&
        row.status === "open"
      ) {
        const res = await db
          .from("concierge_requests")
          .update({ status: "in_progress", handled_by: context.userId })
          .eq("id", row.id)
          .eq("status", "open");
        if (res.error) throw Error("UNAVAILABLE");
        row.status = "in_progress";
        const route = String(row.subject).split(" · ")[1];
        await refreshSafety([
          "club",
          row.id,
          ...(route && route !== "Club" ? [route] : []),
        ]);
      }
      alerts.push({
        id: String(row.id),
        message: String(details.message),
        place: host ? b?.id.slice(0, 8) : String(details.place),
        at: String(row.created_at),
        status: String(row.status),
        reply: host ? null : (row.staff_reply as string | null),
      });
    }
    return {
      topic: await safetyTopic(data.mode === "club" ? "club" : data.id!),
      alerts,
      bookings: (bookings.data ?? []).map((b) => ({
        ref: String(b.id).slice(0, 8),
        name:
          b.attendee_visibility === "nickname"
            ? String(b.attendee_nickname ?? "")
            : "",
        status: String(b.status),
        seats: Number(b.seats),
        checked: Boolean(b.checked_in_at),
        at: String(b.created_at),
      })),
    };
  });

// No incident or booking information travels over Broadcast. Only authenticated reads return data.
async function safetyTopic(scope: string) {
  return (
    "safety-" +
    (await tag("refresh", scope, "v1")).replace(/[^a-zA-Z0-9]/g, "_")
  );
}
async function refreshSafety(scopes: string[]) {
  try {
    const messages = await Promise.all(
      scopes.map(async (scope) => ({
        topic: await safetyTopic(scope),
        event: "refresh",
        payload: {},
      })),
    );
    const key = process.env["SUPABASE_SERVICE_ROLE_KEY"]!;
    await fetch(process.env["SUPABASE_URL"] + "/realtime/v1/api/broadcast", {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ messages }),
      signal: AbortSignal.timeout(1300),
    });
  } catch {
    /* The durable request remains visible via polling. */
  }
}
