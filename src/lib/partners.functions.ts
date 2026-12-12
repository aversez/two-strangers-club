import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { z } from "zod";
import { onAir, proposal, stream } from "./partners";

const subject = "Club · Partner";
const actions = z.discriminatedUnion("type", [
  z.object({ type: z.literal("mine") }),
  z.object({ type: z.literal("admin") }),
  z.object({ type: z.literal("submit"), item: proposal }),
  z.object({
    type: z.literal("review"),
    id: z.string().uuid(),
    status: z.enum(["answered", "closed", "in_progress"]),
    reply: z.string().trim().min(2).max(500),
    verified: z.boolean(),
  }),
]);
export const partners = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => actions.parse(input))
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
    const admin = data.type === "admin" || data.type === "review";
    if (
      admin &&
      !(await context.supabase.rpc("is_staff", { _user_id: context.userId }))
        .data
    )
      throw Error("FORBIDDEN");
    if (data.type === "submit") {
      const { count, error } = await db
        .from("concierge_requests")
        .select("id", { count: "exact", head: true })
        .eq("profile_id", profile)
        .eq("subject", subject)
        .eq("status", "open");
      if (error || count === null || count >= 5) throw Error("LIMIT");
      const result = await db
        .from("concierge_requests")
        .insert({
          profile_id: profile,
          subject,
          details: JSON.stringify(data.item),
        });
      if (result.error) throw Error("FAILED");
    }
    if (data.type === "review") {
      const { data: row } = await db
        .from("concierge_requests")
        .select("id,profile_id,details")
        .eq("id", data.id)
        .eq("subject", subject)
        .single();
      if (
        !row ||
        row.profile_id === profile ||
        (data.status === "answered" && !data.verified)
      )
        throw Error("FORBIDDEN");
      proposal.parse(JSON.parse(row.details));
      const result = await context.supabase.rpc("admin_answer_concierge", {
        _id: row.id,
        _status: data.status,
        _reply: data.reply,
      });
      if (result.error) throw Error("FAILED");
    }
    let q = db
      .from("concierge_requests")
      .select("id,profile_id,details,created_at,status,staff_reply")
      .eq("subject", subject)
      .order("created_at", { ascending: false });
    if (!admin) q = q.eq("profile_id", profile);
    const result = await q.limit(100);
    if (result.error) throw Error("FAILED");
    return result.data.flatMap((row) => {
      try {
        return [
          {
            id: row.id,
            profile: row.profile_id,
            at: row.created_at,
            status: row.status,
            reply: row.staff_reply,
            item: proposal.parse(JSON.parse(row.details)),
          },
        ];
      } catch {
        return [];
      }
    });
  });
const channelKey = "club.broadcast";
export const broadcast = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) =>
    z
      .object({ admin: z.boolean(), save: stream.nullable().optional() })
      .parse(input),
  )
  .handler(async ({ context, data }) => {
    if (
      !(
        await context.supabase.rpc("is_approved", {
          _profile_id: context.userId,
        })
      ).data
    )
      throw Error("FORBIDDEN");
    if (data.admin || data.save !== undefined) {
      if (
        !(await context.supabase.rpc("is_staff", { _user_id: context.userId }))
          .data
      )
        throw Error("FORBIDDEN");
    }
    if (data.save !== undefined) {
      const result = await db
        .from("platform_settings")
        .upsert({
          key: channelKey,
          value: data.save ?? {},
          description: "Club simulcast",
        });
      if (result.error) throw Error("FAILED");
      return data.save;
    }
    const result = await db
      .from("platform_settings")
      .select("value")
      .eq("key", channelKey)
      .maybeSingle();
    if (result.error) throw Error("FAILED");
    const live = stream.safeParse(result.data?.value);
    return live.success && (data.admin || onAir(live.data, Date.now()))
      ? live.data
      : null;
  });
