import type { AppRole, MembershipStatus } from "@/domain/catalog";
import type { AdminMember, AuditLogRow, VerificationRequestRow } from "@/domain/types";
import type { Json } from "@/integrations/supabase/types";
import { supabase } from "@/integrations/supabase/client";
import { unwrap } from "@/lib/errors";
import type { LegalVersions } from "@/domain/account";
import { parseLegalVersions } from "@/lib/account";
import { parseMatchWeights, type MatchWeights } from "@/lib/matching";

export interface PlatformSettings {
  manualApproval: boolean;
  demoEnabled: boolean;
  dailyRequestLimit: number;
  introMinLength: number;
  dailyPostLimit: number;
  messagesPerMinute: number;
  messageRequestsEnabled: boolean;
  dailyMessageRequestLimit: number;
  requestMessageLimit: number;
  groupMaxMembers: number;
  voiceMaxSeconds: number;
  maxMentions: number;
  aiRecommendationsEnabled: boolean;
  aiDailyRecommendationLimit: number;
  /** Members the base plan sees in Discover; 0 = not set (no limit, extended discovery has no effect). */
  discoveryBaseLimit: number;
  presenceEnabled: boolean;
  sosBefore: number;
  sosEvent: number;
  sosQr: number;
  presenceDurationMinutes: number;
  presenceDailyCheckinLimit: number;
  presenceDailyInviteLimit: number;
  conciergeMaxOpen: number;
  matchWeights: MatchWeights;
  matchMinSignals: number;
  legalVersions: LegalVersions;
}

export const SETTING_KEYS = {
  manualApproval: "verification.manual_approval",
  demoEnabled: "demo.enabled",
  dailyRequestLimit: "connections.daily_request_limit",
  introMinLength: "connections.intro_min_length",
  dailyPostLimit: "community.daily_post_limit",
  messagesPerMinute: "messages.per_minute_limit",
  messageRequestsEnabled: "messages.requests_enabled",
  dailyMessageRequestLimit: "messages.daily_request_limit",
  requestMessageLimit: "messages.request_message_limit",
  groupMaxMembers: "messages.group_max_members",
  voiceMaxSeconds: "messages.voice_max_seconds",
  maxMentions: "community.max_mentions",
  aiRecommendationsEnabled: "ai.recommendations_enabled",
  aiDailyRecommendationLimit: "ai.daily_recommendation_limit",
  discoveryBaseLimit: "discovery.base_result_limit",
  presenceEnabled: "presence.enabled",
  sosBefore: "safety.before_minutes",
  sosEvent: "safety.event_minutes",
  sosQr: "safety.qr_minutes",
  presenceDurationMinutes: "presence.duration_minutes",
  presenceDailyCheckinLimit: "presence.daily_checkin_limit",
  presenceDailyInviteLimit: "presence.daily_invite_limit",
  conciergeMaxOpen: "concierge.max_open_requests",
  matchWeights: "matching.weights",
  matchMinSignals: "matching.min_signals",
  legalVersions: "legal.versions",
} as const;

function asNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export async function fetchSettings(): Promise<PlatformSettings> {
  const rows = unwrap(await supabase.from("platform_settings").select("key, value").in("key",Object.values(SETTING_KEYS))) ?? [];
  const map = new Map<string, unknown>(rows.map((r) => [r.key, r.value]));
  return {
    manualApproval: map.get(SETTING_KEYS.manualApproval) === true,
    demoEnabled: map.get(SETTING_KEYS.demoEnabled) === true,
    dailyRequestLimit: asNumber(map.get(SETTING_KEYS.dailyRequestLimit), 5),
    introMinLength: asNumber(map.get(SETTING_KEYS.introMinLength), 20),
    dailyPostLimit: asNumber(map.get(SETTING_KEYS.dailyPostLimit), 20),
    messagesPerMinute: asNumber(map.get(SETTING_KEYS.messagesPerMinute), 30),
    messageRequestsEnabled: map.get(SETTING_KEYS.messageRequestsEnabled) !== false,
    dailyMessageRequestLimit: asNumber(map.get(SETTING_KEYS.dailyMessageRequestLimit), 5),
    requestMessageLimit: asNumber(map.get(SETTING_KEYS.requestMessageLimit), 1),
    groupMaxMembers: asNumber(map.get(SETTING_KEYS.groupMaxMembers), 12),
    voiceMaxSeconds: asNumber(map.get(SETTING_KEYS.voiceMaxSeconds), 120),
    maxMentions: asNumber(map.get(SETTING_KEYS.maxMentions), 10),
    aiRecommendationsEnabled: map.get(SETTING_KEYS.aiRecommendationsEnabled) === true,
    aiDailyRecommendationLimit: asNumber(map.get(SETTING_KEYS.aiDailyRecommendationLimit), 1),
    discoveryBaseLimit: asNumber(map.get(SETTING_KEYS.discoveryBaseLimit), 0),
    presenceEnabled: map.get(SETTING_KEYS.presenceEnabled) === true,
    sosBefore: asNumber(map.get(SETTING_KEYS.sosBefore), 60),
    sosEvent: asNumber(map.get(SETTING_KEYS.sosEvent), 240),
    sosQr: asNumber(map.get(SETTING_KEYS.sosQr), 120),
    presenceDurationMinutes: asNumber(map.get(SETTING_KEYS.presenceDurationMinutes), 120),
    presenceDailyCheckinLimit: asNumber(map.get(SETTING_KEYS.presenceDailyCheckinLimit), 20),
    presenceDailyInviteLimit: asNumber(map.get(SETTING_KEYS.presenceDailyInviteLimit), 10),
    conciergeMaxOpen: asNumber(map.get(SETTING_KEYS.conciergeMaxOpen), 3),
    matchWeights: parseMatchWeights(map.get(SETTING_KEYS.matchWeights)),
    matchMinSignals: asNumber(map.get(SETTING_KEYS.matchMinSignals), 3),
    legalVersions: parseLegalVersions(map.get(SETTING_KEYS.legalVersions)),
  };
}

/** Whether demo rows are shown to this visitor: switched on and opened in a development preview. Decided by the database. */
export async function fetchDemoVisible(): Promise<boolean> {
  return unwrap(await supabase.rpc("demo_visible")) === true;
}

export async function updateSetting(key: string, value: NonNullable<Json>): Promise<void> {
  unwrap(await supabase.from("platform_settings").update({ value }).eq("key", key).select("key").single());
}

export async function fetchAdminMembers(): Promise<AdminMember[]> {
  return (unwrap(await supabase.rpc("admin_list_members")) ?? []) as unknown as AdminMember[];
}

export async function setMemberStatus(profileId: string, status: MembershipStatus): Promise<void> {
  const { error } = await supabase.rpc("admin_set_member_status", { _profile_id: profileId, _status: status });
  if (error) throw new Error(error.message);
}

export async function setMemberRole(userId: string, role: AppRole, grant: boolean): Promise<void> {
  const { error } = await supabase.rpc("admin_set_role", { _user_id: userId, _role: role, _grant: grant });
  if (error) throw new Error(error.message);
}

export async function fetchVerificationQueue(): Promise<VerificationRequestRow[]> {
  return unwrap(await supabase.from("verification_requests").select("*").in("status", ["pending", "submitted"]).neq("kind","phone").order("created_at", { ascending: false }).limit(200)) ?? [];
}

export async function setVerificationStatus(id: string, status: "approved" | "rejected", reviewerId: string): Promise<void> {
  unwrap(await supabase.from("verification_requests").update({ status, reviewed_by: reviewerId }).eq("id", id).select("id").single());
}

export async function fetchAuditLog(): Promise<AuditLogRow[]> {
  return unwrap(await supabase.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(100)) ?? [];
}

export async function fetchReviewRewards() {
  const { data: row } = await supabase.from("platform_settings").select("value").eq("key", "meetings.rewards").single();
  if (!row) throw new Error("MEETING_UNAVAILABLE");
  return row.value as { written: number; video: number };
}
