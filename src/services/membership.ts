import type { AdminConciergeRequest, AdminMembership, AdminPayment, ConciergeRequest, ConciergeStatus, EntitlementKey, MemberPayment, MembershipGrant, MembershipPlan, MyMembership, PaymentAction, PlanInput, PlanPaymentInput } from "@/domain/membership";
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

/** Stops the plan: "ended" at once when it had no end date, otherwise "ends_later" (it does not continue after its end date). */
export async function cancelMyMembership(): Promise<"ended" | "ends_later"> {
  return unwrap(await supabase.rpc("cancel_my_membership")) as "ended" | "ends_later";
}

export async function resumeMyMembership(): Promise<void> {
  unwrap(await supabase.rpc("resume_my_membership"));
}

export async function fetchMyPayments(): Promise<MemberPayment[]> {
  return (unwrap(await supabase.rpc("my_payments")) ?? []) as unknown as MemberPayment[];
}

// ---------- Administrators ----------

export async function fetchAdminPayments(): Promise<AdminPayment[]> {
  return (unwrap(await supabase.rpc("admin_payments")) ?? []) as unknown as AdminPayment[];
}

export async function startPlanPayment(input: PlanPaymentInput): Promise<string> {
  return unwrap(await supabase.rpc("admin_start_plan_payment", { _profile_id: input.profileId, _plan_id: input.planId, _interval: input.interval, _idempotency_key: input.idempotencyKey })) as string;
}

export async function settlePayment(paymentId: string, action: PaymentAction): Promise<void> {
  unwrap(await supabase.rpc("admin_settle_payment", { _payment_id: paymentId, _action: action }));
}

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

/** Rights of the signed-in member's current plan, as the database applies them. */
export async function fetchMyEntitlements(): Promise<EntitlementKey[]> {
  return (unwrap(await supabase.rpc("my_entitlements")) ?? []) as EntitlementKey[];
}

// ---------- Concierge ----------

export async function fetchMyConciergeRequests(): Promise<ConciergeRequest[]> {
  const rows = unwrap(await supabase.from("concierge_requests").select("id, subject, details, status, staff_reply, created_at, updated_at").order("created_at", { ascending: false }).limit(50)) ?? [];
  return rows as ConciergeRequest[];
}

export async function submitConciergeRequest(input: { subject: string; details: string }): Promise<string> {
  return unwrap(await supabase.rpc("submit_concierge_request", { _subject: input.subject, _details: input.details })) as string;
}

export async function fetchAdminConciergeRequests(): Promise<AdminConciergeRequest[]> {
  return (unwrap(await supabase.rpc("admin_concierge_requests")) ?? []) as unknown as AdminConciergeRequest[];
}

export async function answerConciergeRequest(input: { id: string; status: ConciergeStatus; reply: string }): Promise<void> {
  unwrap(await supabase.rpc("admin_answer_concierge", { _id: input.id, _status: input.status, _reply: input.reply }));
}
