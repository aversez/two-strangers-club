import type { AiAllowance, RecommendationBrief } from "@/domain/recommendations";
import { supabase } from "@/integrations/supabase/client";
import { ServiceError, unwrap } from "@/lib/errors";
import { parseStoredResult } from "@/lib/recommendations";

/** The signed-in member's own notes and last AI suggestions; null when they never saved any. */
export async function fetchBrief(): Promise<RecommendationBrief | null> {
  const { data: row, error } = await supabase.from("recommendation_briefs").select("interests_text, plans_text, ai_consent_at, result, result_at").maybeSingle();
  if (error) throw new ServiceError(error.message);
  if (!row) return null;
  return { interestsText: row.interests_text, plansText: row.plans_text, aiConsentAt: row.ai_consent_at, result: parseStoredResult(row.result), resultAt: row.result_at };
}

/** Saves the notes. Without consent the earlier AI suggestions are removed with it. */
export async function saveBrief(entityId: string, input: { interestsText: string; plansText: string; consent: boolean; consentedAt: string | null }): Promise<void> {
  const now = new Date().toISOString();
  unwrap(
    await supabase
      .from("recommendation_briefs")
      .upsert(
        {
          profile_id: entityId,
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
  const rows = unwrap(await supabase.rpc("my_ai_recommendation_allowance")) ?? [];
  const row = rows[0];
  return { used: row?.used ?? 0, dailyLimit: row?.daily_limit ?? 0 };
}
