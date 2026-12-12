import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { z } from "zod";
import { setup, tierSetup, transport } from "./experience-options";
const id = z.string().uuid();
const schema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("list"), ids: z.array(id).max(1000) }),
  z.object({ type: z.literal("save"), id, config: setup }),
  z.object({
    type: z.literal("quote"),
    id,
    mode: z.enum(transport),
    people: z.number().int().min(1).max(100),
    origin: z.string().trim().min(2).max(80),
  }),
]);
const prefix = "event.options.";
export const eventOptions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => schema.parse(input))
  .handler(async ({ data, context }) => {
    const profile = (await context.supabase.rpc("my_entity_id")).data;
    if (
      !profile ||
      !(
        await context.supabase.rpc("is_approved", {
          _profile_id: context.userId,
        })
      ).data
    )
      throw Error("FORBIDDEN");
    if (data.type === "save") {
      const [row, staff, host] = await Promise.all([
        db
          .from("events")
          .select("id,host_profile_id,member_hosted,status,moderation_state")
          .eq("id", data.id)
          .eq("is_demo", false)
          .single(),
        context.supabase.rpc("is_event_manager", { _user_id: context.userId }),
        context.supabase.rpc("has_entitlement", { _key: "events.host" }),
      ]);
      const event = row.data;
      if (
        !event ||
        event.status === "cancelled" ||
        event.moderation_state !== "visible" ||
        (!staff.data &&
          !(
            host.data &&
            event.member_hosted &&
            event.host_profile_id === profile
          ))
      )
        throw Error("FORBIDDEN");
      const result = await db
        .from("platform_settings")
        .upsert({
          key: prefix + data.id,
          value: data.config,
          description: "Experience logistics",
        });
      if (result.error) throw Error("FAILED");
      return [];
    }
    const ids = data.type === "list" ? data.ids : [data.id];
    const rows = await db
      .from("platform_settings")
      .select("key,value")
      .in(
        "key",
        ids.map((id) => prefix + id),
      );
    if (rows.error) throw Error("FAILED");
    const configs = rows.data.map((r) => ({
      id: r.key.slice(prefix.length),
      config: setup.parse(r.value),
    }));
    if (data.type === "quote") {
      const detail = await context.supabase.rpc("event_detail", {
        _event_id: data.id,
      });
      const e = detail.data?.[0];
      if (
        !e ||
        e.is_demo ||
        e.status !== "published" ||
        Date.parse(e.starts_at) <= Date.now() ||
        !configs[0]?.config.transport.includes(data.mode) ||
        data.mode === "self"
      )
        throw Error("UNAVAILABLE");
      const subject = "Travel · " + data.mode + " · " + data.id;
      const check = await db
        .from("concierge_requests")
        .select("id")
        .eq("profile_id", profile)
        .eq("subject", subject)
        .in("status", ["open", "in_progress"])
        .limit(1);
      if (check.error || check.data.length) throw Error("DUPLICATE");
      const result = await db
        .from("concierge_requests")
        .insert({
          profile_id: profile,
          subject,
          details: [
            e.title,
            e.starts_at,
            data.origin + " → " + e.city,
            data.people + " pax",
            data.mode,
          ].join(" · "),
        });
      if (result.error) throw Error("FAILED");
    }
    return configs;
  });
export const donorSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => z.object({ save: tierSetup.optional() }).parse(input))
  .handler(async ({ context, data }) => {
    if (
      !(
        await context.supabase.rpc("has_role", {
          _role: "super_admin",
          _user_id: context.userId,
        })
      ).data
    )
      throw Error("FORBIDDEN");
    const key = "supporter.thresholds";
    if (data.save) {
      const result = await db
        .from("platform_settings")
        .upsert({
          key,
          value: data.save,
          description: "Supporter tier simulation in EUR",
        });
      if (result.error) throw Error("FAILED");
      return data.save;
    }
    const result = await db
      .from("platform_settings")
      .select("value")
      .eq("key", key)
      .maybeSingle();
    if (result.error) throw Error("FAILED");
    return result.data ? tierSetup.parse(result.data.value) : null;
  });
