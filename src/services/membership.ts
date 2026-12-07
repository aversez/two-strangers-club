import type { AdminMembership, MembershipGrant, MembershipPlan, MyMembership, PlanInput } from "@/domain/membership";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { unwrap } from "@/lib/errors";

/** Active plans for members; administrators also receive hidden ones. */
export async function fetchPlans(): Promise<MembershipPlan[]> {
  return (unwrap(await supabase.from("membership_plans").select("*").order("audience").order("tier_rank")) ?? []) as unknown as MembershipPlan[];
}

export async function fetchMyMembership(): Promise<MyMembership | null> {
  const rows = (unwrap(await supabase.rpc("my_membership")) ?? []) as unknown as MyMembership[];
  return rows[0] ?? null;
}

// ---------- Administrators ----------

export async function fetchAdminMemberships(): Promise<AdminMembership[]> {
  return (unwrap(await supabase.rpc("admin_memberships")) ?? []) as unknown as AdminMembership[];
}

export async function savePlan(planId: string | null, input: PlanInput): Promise<string> {
  // The generated types do not model a nullable argument; null means "create".
  return unwrap(await supabase.rpc("admin_save_plan", { _id: planId as unknown as string, _data: input as unknown as Json })) as string;
}

export async function setMembership(grant: MembershipGrant): Promise<void> {
  unwrap(
    await supabase.rpc("admin_set_membership", {
      _profile_id: grant.profileId,
      _plan_id: grant.planId,
      // The generated types do not model a nullable argument; null means "no end date".
      _until: grant.until as unknown as string,
      _note: grant.note,
    }),
  );
}
