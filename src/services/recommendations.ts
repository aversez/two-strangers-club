import { AI_WINDOW_MS } from "@/lib/recommendations";
import type { AiAllowance, Dismissal, MemberPlans, RecommendationBrief, VisiblePlans } from "@/domain/recommendations";
import { supabase } from "@/integrations/supabase/client";
import { ServiceError, unwrap } from "@/lib/errors";
import { isEventCategory, parsePlanVisibility, parseStoredResult } from "@/lib/recommendations";

/** The signed-in member's own notes and last AI suggestions; null when they never saved any. */
export async function fetchBrief(): Promise<RecommendationBrief | null> {
  const { data: row, error } = await supabase.from("recommendation_briefs").select("interests_text, plans_text, ai_consent_at, result, result_at, activities, event_categories, destinations, period_from, period_to, open_to_local_invites, field_visibility").maybeSingle();
  if (error) throw new ServiceError(error.message);
  if (!row) return null;
  const plans: MemberPlans = {
    activities: row.activities,
    eventCategories: row.event_categories.filter(isEventCategory),
    destinations: row.destinations,
    periodFrom: row.period_from,
    periodTo: row.period_to,
    openToLocalInvites: row.open_to_local_invites,
    visibility: parsePlanVisibility(row.field_visibility),
  };
  return { plans, interestsText: row.interests_text, plansText: row.plans_text, aiConsentAt: row.ai_consent_at, result: parseStoredResult(row.result), resultAt: row.result_at };
}

function planColumns(plans: MemberPlans) {
  return {
    activities: plans.activities,
    event_categories: plans.eventCategories,
    destinations: plans.destinations.trim(),
    period_from: plans.periodFrom,
    period_to: plans.periodTo,
    open_to_local_invites: plans.openToLocalInvites,
    field_visibility: plans.visibility,
  };
}

/** Saves only the declared plans; notes, consent and stored AI suggestions stay as they are. */
export async function savePlans(entityId: string, plans: MemberPlans): Promise<void> {
  unwrap(
    await supabase
      .from("recommendation_briefs")
      .upsert({ profile_id: entityId, ...planColumns(plans), updated_at: new Date().toISOString() }, { onConflict: "profile_id" })
      .select("profile_id")
      .single(),
  );
}

/** Saves the notes. Without consent the earlier AI suggestions are removed with it. */
export async function saveBrief(entityId: string, input: { plans: MemberPlans; interestsText: string; plansText: string; consent: boolean; consentedAt: string | null }): Promise<void> {
  const now = new Date().toISOString();
  unwrap(
    await supabase
      .from("recommendation_briefs")
      .upsert(
        {
          profile_id: entityId,
          ...planColumns(input.plans),
          interests_text: input.interestsText.trim(),
          plans_text: input.plansText.trim(),
          ai_consent_at: input.consent ? (input.consentedAt ?? now) : null,
          updated_at: now,
          ...(input.consent ? {} : { result: null, result_at: null }),
        },
        { onConflict: "profile_id" },
      )
      .select("profile_id")
      .single(),
  );
}

/** Removes the notes, the consent and the stored AI suggestions. */
export async function deleteBrief(entityId: string): Promise<void> {
  const { error } = await supabase.from("recommendation_briefs").delete().eq("profile_id", entityId);
  if (error) throw new Error(error.message);
}

export async function fetchAiAllowance(): Promise<AiAllowance> {
  const since = new Date(Date.now() - AI_WINDOW_MS).toISOString();
  const [allowance, oldest] = await Promise.all([
    supabase.rpc("my_ai_recommendation_allowance"),
    // Own rows only (row-level security); a row exists only for an update that succeeded.
    supabase.from("ai_recommendation_runs").select("created_at").gt("created_at", since).order("created_at", { ascending: true }).limit(1),
  ]);
  const row = (unwrap(allowance) ?? [])[0];
  return { used: row?.used ?? 0, dailyLimit: row?.daily_limit ?? 0, oldestAt: (unwrap(oldest) ?? [])[0]?.created_at ?? null };
}

/** Suggestions this member removed. */
export async function fetchDismissals(): Promise<Dismissal[]> {
  const { data: rows, error } = await supabase.from("recommendation_dismissals").select("target_kind, target_id, reason, category");
  if (error) throw new ServiceError(error.message);
  return rows.flatMap((row) =>
    (row.target_kind === "event" || row.target_kind === "member") && (row.reason === "hidden" || row.reason === "not_interested")
      ? [{ targetKind: row.target_kind, targetId: row.target_id, reason: row.reason, category: row.category }]
      : [],
  );
}

export async function dismissSuggestion(entityId: string, dismissal: Dismissal): Promise<void> {
  const { error } = await supabase
    .from("recommendation_dismissals")
    .upsert({ profile_id: entityId, target_kind: dismissal.targetKind, target_id: dismissal.targetId, reason: dismissal.reason, category: dismissal.category }, { onConflict: "profile_id,target_kind,target_id" });
  if (error) throw new ServiceError(error.message);
}

/** Brings every removed suggestion back. */
export async function restoreDismissals(entityId: string): Promise<void> {
  const { error } = await supabase.from("recommendation_dismissals").delete().eq("profile_id", entityId);
  if (error) throw new ServiceError(error.message);
}

/** Members the database allows to be suggested to this member: both eligible and visible to each other, no block or report between them. */
export async function fetchSuggestibleMemberIds(): Promise<string[]> {
  return unwrap(await supabase.rpc("suggestion_member_ids")) ?? [];
}

/** Plans of other members, limited by the database to what each of them lets this member see. */
export async function fetchMemberPlans(ids: string[]): Promise<Map<string, VisiblePlans>> {
  if (ids.length === 0) return new Map();
  const rows = unwrap(await supabase.rpc("member_plans", { _ids: ids })) ?? [];
  return new Map(rows.map((row) => [row.profile_id, { activities: row.activities, eventCategories: row.event_categories }]));
}
