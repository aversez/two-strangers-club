import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { z } from "zod";
const prefix = "award.pending.";
const uuid = z.string().uuid();
const voucher = z.object({
  id: uuid,
  owner: uuid,
  plan: uuid,
  name: z.string(),
  days: z.number().int().min(1).max(365),
  issuedBy: uuid,
  issuedAt: z.string(),
  state: z.enum(["waiting", "processing", "active"]),
});
const actions = z.discriminatedUnion("type", [
  z.object({ type: z.literal("wallet") }),
  z.object({ type: z.literal("list") }),
  z.object({
    type: z.literal("issue"),
    owner: uuid,
    plan: uuid,
    days: z.number().int().min(1).max(365),
  }),
  z.object({ type: z.literal("activate"), owner: uuid, id: uuid }),
]);
export const awards = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => actions.parse(input))
  .handler(async ({ context, data }) => {
    const mine = (await context.supabase.rpc("my_entity_id")).data;
    if (!mine) throw Error("FORBIDDEN");
    if (
      data.type !== "wallet" &&
      !(await context.supabase.rpc("is_staff", { _user_id: context.userId }))
        .data
    )
      throw Error("FORBIDDEN");
    if (data.type === "issue" || data.type === "activate") {
      const members = await context.supabase.rpc("admin_list_members");
      const member = members.data?.find(
        (m) => m.id === data.owner && m.status === "approved" && !m.is_demo,
      );
      if (!member) throw Error("INVALID");
      const couple = await db
        .from("couples")
        .select("primary_profile_id")
        .eq("partner_profile_id", member.id)
        .eq("status", "active")
        .maybeSingle();
      if (couple.error) throw Error("FAILED");
      const owner = couple.data?.primary_profile_id ?? member.id;
      if (
        owner === mine ||
        owner === context.userId ||
        !(await db.rpc("is_approved", { _profile_id: owner })).data
      )
        throw Error("FORBIDDEN");
      const key = prefix + owner;
      const pending = await db
        .from("platform_settings")
        .select("value")
        .eq("key", key)
        .maybeSingle();
      if (pending.error) throw Error("FAILED");
      const row = pending.data ? voucher.parse(pending.data.value) : null;
      if (
        data.type === "activate" &&
        (!row ||
          row.id !== data.id ||
          row.owner !== owner ||
          row.state !== "waiting")
      )
        throw Error("INVALID");
      const plan = await db
        .from("membership_plans")
        .select("id,name")
        .eq("id", data.type === "issue" ? data.plan : row!.plan)
        .eq("audience", member.account_type)
        .gt("tier_rank", 0)
        .eq("is_active", true)
        .single();
      if (!plan.data) throw Error("INVALID");
      if (data.type === "issue") {
        const result = await db
          .from("platform_settings")
          .insert({
            key,
            value: {
              id: crypto.randomUUID(),
              owner,
              plan: plan.data.id,
              name: plan.data.name,
              days: data.days,
              issuedAt: new Date().toISOString(),
              issuedBy: context.userId,
              state: "waiting",
            },
            description: "Club membership award",
          });
        if (result.error) throw Error("FAILED");
      } else if (row) {
        const lock = await db
          .from("platform_settings")
          .update({ value: { ...row, state: "processing" } })
          .eq("key", key)
          .eq("value->>id", row.id)
          .eq("value->>state", "waiting")
          .select("key")
          .single();
        if (!lock.data) throw Error("FAILED");
        const current = await context.supabase.rpc("admin_memberships");
        if (current.error || current.data.some((s) => s.profile_id === owner)) {
          await db
            .from("platform_settings")
            .update({ value: row })
            .eq("key", key)
            .eq("value->>id", row.id);
          throw Error("ACTIVE");
        }
        const grant = await context.supabase.rpc("admin_set_membership", {
          _profile_id: owner,
          _plan_id: row.plan,
          _note: "Club award " + row.id,
          _until: new Date(Date.now() + row.days * 86400000).toISOString(),
        });
        if (grant.error) throw Error("REVIEW");
        const archive = await db
          .from("platform_settings")
          .update({
            key: "award.redeemed." + row.id,
            value: {
              ...row,
              state: "active",
              activatedBy: context.userId,
              activatedAt: new Date().toISOString(),
            },
          })
          .eq("key", key)
          .eq("value->>id", row.id)
          .select("key")
          .single();
        if (archive.error) throw Error("REVIEW");
      }
    }
    const q = db.from("platform_settings").select("value");
    const result = await (data.type === "wallet"
      ? q.eq("key", prefix + mine)
      : q.like("key", prefix + "%"));
    if (result.error) throw Error("FAILED");
    return result.data
      .map((r) => voucher.parse(r.value))
      .map(({ id, owner, name, days, state }) => ({
        id,
        owner,
        name,
        days,
        state,
      }));
  });
