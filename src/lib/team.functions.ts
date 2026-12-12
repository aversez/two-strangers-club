import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { z } from "zod";
const ticket = "Club · Helpdesk";
const actions = z.discriminatedUnion("type", [
  z.object({ type: z.literal("mine") }),
  z.object({ type: z.literal("queue") }),
  z.object({
    type: z.literal("submit"),
    message: z.string().trim().min(10).max(1400),
  }),
  z.object({
    type: z.literal("respond"),
    id: z.string().uuid(),
    reply: z.string().trim().min(2).max(1400),
  }),
]);
export const helpdesk = createServerFn({ method: "POST" })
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
    const team = data.type === "queue" || data.type === "respond";
    if (team) {
      const [staff, support] = await Promise.all([
        context.supabase.rpc("is_staff", { _user_id: context.userId }),
        context.supabase.rpc("has_role", {
          _user_id: context.userId,
          _role: "support_agent",
        }),
      ]);
      if (!staff.data && !support.data) throw Error("FORBIDDEN");
    }
    if (data.type === "submit") {
      const { error, count } = await db
        .from("concierge_requests")
        .select("id", { count: "exact", head: true })
        .eq("subject", ticket)
        .eq("status", "open")
        .eq("profile_id", profile);
      if (error || count === null || count >= 3) throw Error("LIMIT");
      const res = await db
        .from("concierge_requests")
        .insert({
          profile_id: profile,
          subject: ticket,
          details: data.message,
        });
      if (res.error) throw Error("FAILED");
    }
    if (data.type === "respond") {
      const res = await db
        .from("concierge_requests")
        .update({
          handled_by: context.userId,
          status: "answered",
          staff_reply: data.reply,
        })
        .eq("id", data.id)
        .eq("subject", ticket)
        .eq("status", "open")
        .neq("profile_id", profile)
        .select("id")
        .single();
      if (!res.data) throw Error("FAILED");
    }
    let q = db
      .from("concierge_requests")
      .select("id,created_at,status,details,staff_reply")
      .eq("subject", ticket);
    if (!team) q = q.eq("profile_id", profile);
    else q = q.eq("status", "open").neq("profile_id", profile);
    const result = await q.order("created_at", { ascending: team }).limit(100);
    if (result.error) throw Error("FAILED");
    return result.data;
  });
export const moderateInline = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) =>
    z
      .object({
        kind: z.enum(["post", "comment"]),
        id: z.string().uuid(),
        reason: z.string().trim().min(5).max(300),
      })
      .parse(input),
  )
  .handler(async ({ context, data }) => {
    const client = context.supabase;
    if (!(await client.rpc("is_moderator", { _user_id: context.userId })).data)
      throw Error("FORBIDDEN");
    const report = await client.rpc("report_content", {
      _kind: data.kind,
      _content_id: data.id,
      _reason: "other",
      _details: data.reason,
    });
    if (!report.data) throw Error("UNAVAILABLE");
    const action = await client.rpc("moderate_report", {
      _report_id: report.data,
      _action: "remove_content",
      _reason: data.reason,
    });
    if (action.error) throw Error("FAILED");
    return true;
  });
export const ownerAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const client = context.supabase;
    const role = await client.rpc("has_role", {
      _user_id: context.userId,
      _role: "super_admin",
    });
    if (
      !role.data ||
      !(await client.rpc("is_approved", { _profile_id: context.userId })).data
    )
      throw Error("FORBIDDEN");
    const [membership, couple, entity] = await Promise.all([
      client.rpc("my_membership"),
      db
        .from("couples")
        .select("id")
        .eq("status", "active")
        .or(
          "primary_profile_id.eq." +
            context.userId +
            ",partner_profile_id.eq." +
            context.userId,
        ),
      client.rpc("my_entity_id"),
    ]);
    const current = membership.data?.[0];
    if (
      !current ||
      current.tier_rank !== 0 ||
      entity.data !== context.userId ||
      couple.error ||
      couple.data.length
    )
      throw Error("UNAVAILABLE");
    const plan = await db
      .from("membership_plans")
      .select("id")
      .eq(
        "slug",
        current.slug === "couple_essential" ? "couple_black" : "black",
      )
      .eq("is_active", true)
      .single();
    if (!plan.data) throw Error("UNAVAILABLE");
    const result = await client.rpc("admin_set_membership", {
      _profile_id: context.userId,
      _plan_id: plan.data.id,
      _until: new Date(Date.now() + 30 * 86400000).toISOString(),
      _note: "Super admin · 30 day feature review",
    });
    if (result.error) throw Error("FAILED");
    return true;
  });
