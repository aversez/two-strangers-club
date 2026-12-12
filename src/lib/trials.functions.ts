import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { z } from "zod";
import { deal } from "@/domain/room";
import { planState } from "@/lib/membership";
import type { MembershipPlan } from "@/domain/membership";
const rate = z.number().int().min(0).max(80);
const config = z.object({ welcome: rate, upgrade: rate });
const policy = "trials.firstMonth.v1";
const terms = z.object({
  plan: z.string().uuid(),
  name: z.string(),
  base: z.number().int().positive(),
  percent: rate,
  price: z.number().int().positive(),
  issued: z.number(),
  from: z.string().uuid(),
});
const request = z.object({
  claim: terms.omit({ issued: true, name: true }).optional(),
});
async function settings() {
  const row = await db
    .from("platform_settings")
    .select("value")
    .eq("key", policy)
    .maybeSingle();
  if (row.error) throw Error("UNAVAILABLE");
  return config.parse(row.data?.value ?? { welcome: 80, upgrade: 50 });
}
export const trialAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((i) => z.object({ save: config.optional() }).parse(i))
  .handler(async ({ context, data }) => {
    const role = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "super_admin",
    });
    if (!role.data) throw Error("FORBIDDEN");
    if (data.save) {
      const change = await db.from("platform_settings").upsert({
        key: policy,
        value: data.save,
        description: "First month percentages. Zero disables new reservations.",
      });
      if (change.error) throw Error("FAILED");
    }
    const count = await db
      .from("platform_settings")
      .select("key", { count: "exact", head: true })
      .like("key", "trials.hold.v1.%");
    return { settings: await settings(), count: count.count ?? 0 };
  });

export const trialOffer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((i) => request.parse(i))
  .handler(async ({ context, data }) => {
    const s = context.supabase;
    const [entity, account, active] = await Promise.all([
      s.rpc("my_entity_id"),
      s.rpc("is_approved", { _profile_id: context.userId }),
      s.rpc("my_membership"),
    ]);
    const me = entity.data,
      mine = active.data?.[0];
    if (
      !me ||
      !account.data ||
      !mine ||
      !(await db.rpc("is_approved", { _profile_id: me })).data
    )
      throw Error("FORBIDDEN");
    const key =
      "trials.hold.v1." +
      me +
      "." +
      (mine.tier_rank === 0 ? "welcome" : "upgrade");
    const [hold, plans, discount] = await Promise.all([
      db.from("platform_settings").select("value").eq("key", key).maybeSingle(),
      s
        .from("membership_plans")
        .select("*")
        .eq("audience", mine.audience)
        .eq("is_active", true)
        .gt("tier_rank", mine.tier_rank)
        .order("tier_rank"),
      settings(),
    ]);
    if (hold.error || plans.error) throw Error("FAILED");
    if (hold.data) {
      const existing = terms.parse(hold.data.value);
      if (existing.from !== mine.plan_id) return null;
      return { ...existing, held: true };
    }
    const target = (plans.data as unknown as MembershipPlan[]).find(
      (p) => planState(p) === "offered",
    );
    const percent = mine.tier_rank === 0 ? discount.welcome : discount.upgrade;
    if (!target || !percent) return null;
    if (mine.tier_rank === 0) {
      const history = await db
        .from("subscriptions")
        .select("id")
        .eq("profile_id", me)
        .eq("source", "payment")
        .limit(1);
      if (history.error || history.data.length) return null;
    }
    const base = target.price_monthly_cents;
    const offer = {
      plan: target.id,
      from: mine.plan_id,
      base,
      price: deal(base, percent),
      percent,
    };
    if (!data.claim) return { ...offer, name: target.name, held: false };
    if (
      Object.keys(offer).some(
        (k) =>
          data.claim![k as keyof typeof offer] !==
          offer[k as keyof typeof offer],
      )
    )
      throw Error("STALE");
    const value = { ...offer, issued: Date.now(), name: target.name };
    const save = await db.from("platform_settings").insert({
      key,
      value,
      description: "Reserved monthly trial quote. No payment or activation.",
    });
    if (save.error) throw Error("FAILED");
    return { ...value, held: true };
  });
