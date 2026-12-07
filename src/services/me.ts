import type { AppRole, MembershipStatus } from "@/domain/catalog";
import type { CoupleRow, DiscoveryPreferencesRow, Me, ProfileUpdate } from "@/domain/types";
import { supabase } from "@/integrations/supabase/client";
import { ServiceError, unwrap } from "@/lib/errors";

export async function fetchMe(): Promise<Me | null> {
  const { data: auth } = await supabase.auth.getUser();
  const user = auth.user;
  if (!user) return null;

  const [profile, privateDetails, status, couple, preferences, roles, verification, entity] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase.from("profile_private").select("date_of_birth, terms_accepted_at, privacy_accepted_at, guidelines_accepted_at").eq("profile_id", user.id).maybeSingle(),
    supabase.from("member_status").select("status, onboarding_completed_at").eq("profile_id", user.id).maybeSingle(),
    supabase.from("couples").select("*").or(`primary_profile_id.eq.${user.id},partner_profile_id.eq.${user.id}`).maybeSingle(),
    supabase.from("discovery_preferences").select("*").maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", user.id),
    supabase.from("verification_requests").select("*").eq("profile_id", user.id),
    supabase.rpc("my_entity_id"),
  ]);

  const profileRow = unwrap(profile);
  if (!profileRow) throw new ServiceError("PROFILE_MISSING");
  const coupleRow = unwrap(couple);
  const roleList = (unwrap(roles) ?? []).map((r) => r.role as AppRole);

  let partnerName: string | null = null;
  if (coupleRow?.partner_profile_id) {
    const partnerId = coupleRow.primary_profile_id === user.id ? coupleRow.partner_profile_id : coupleRow.primary_profile_id;
    const partner = await supabase.from("profiles").select("display_name").eq("id", partnerId).maybeSingle();
    partnerName = partner.data?.display_name ?? null;
  }

  const statusRow = unwrap(status);
  return {
    userId: user.id,
    entityId: (entity.data as string | null) ?? user.id,
    email: user.email ?? null,
    emailConfirmed: Boolean(user.email_confirmed_at),
    profile: profileRow,
    privateDetails: unwrap(privateDetails),
    status: (statusRow?.status ?? "application_submitted") as MembershipStatus,
    onboardingCompletedAt: statusRow?.onboarding_completed_at ?? null,
    couple: coupleRow,
    partnerName,
    preferences: unwrap(preferences),
    roles: roleList,
    verification: unwrap(verification) ?? [],
    isStaff: roleList.includes("admin") || roleList.includes("super_admin"),
    isModerator: roleList.includes("admin") || roleList.includes("super_admin") || roleList.includes("moderator"),
    isEventManager: roleList.includes("admin") || roleList.includes("super_admin") || roleList.includes("event_manager"),
    isSuperAdmin: roleList.includes("super_admin"),
  };
}

export async function updateProfile(userId: string, changes: ProfileUpdate): Promise<void> {
  unwrap(await supabase.from("profiles").update(changes).eq("id", userId).select("id").single());
}

export async function completeOnboarding(dateOfBirth: string, consents: { terms: boolean; privacy: boolean; guidelines: boolean }): Promise<MembershipStatus> {
  const result = await supabase.rpc("complete_onboarding", {
    _date_of_birth: dateOfBirth,
    _accept_terms: consents.terms,
    _accept_privacy: consents.privacy,
    _accept_guidelines: consents.guidelines,
  });
  return unwrap(result) as MembershipStatus;
}

export async function createCouple(displayName: string): Promise<CoupleRow> {
  return unwrap(await supabase.rpc("create_couple", { _display_name: displayName })) as CoupleRow;
}

export async function joinCouple(inviteCode: string): Promise<CoupleRow> {
  return unwrap(await supabase.rpc("join_couple", { _invite_code: inviteCode })) as CoupleRow;
}

export async function updateCouple(coupleId: string, changes: { display_name: string; bio: string | null }): Promise<void> {
  unwrap(await supabase.from("couples").update(changes).eq("id", coupleId).select("id").single());
}

export async function updatePreferences(entityId: string, changes: Pick<DiscoveryPreferencesRow, "account_types" | "min_age" | "max_age" | "same_country_only">): Promise<void> {
  unwrap(await supabase.from("discovery_preferences").update(changes).eq("profile_id", entityId).select("profile_id").single());
}

const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const PHOTO_MAX_BYTES = 8 * 1024 * 1024;

export function isValidPhoto(file: File): boolean {
  return PHOTO_TYPES.includes(file.type) && file.size <= PHOTO_MAX_BYTES;
}

/** Uploads to the member's private folder and returns the storage path saved on the profile. */
export async function uploadAvatar(userId: string, file: File): Promise<string> {
  if (!isValidPhoto(file)) throw new ServiceError("PHOTO_INVALID");
  const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `${userId}/avatar-${Date.now()}.${extension}`;
  const upload = await supabase.storage.from("profile-photos").upload(path, file, { contentType: file.type, upsert: false });
  if (upload.error) throw new ServiceError(upload.error.message);
  await updateProfile(userId, { avatar_url: path, photos: [path] });
  return path;
}

export async function signedPhotoUrl(path: string): Promise<string | null> {
  const { data, error } = await supabase.storage.from("profile-photos").createSignedUrl(path, 60 * 60);
  if (error) return null;
  return data.signedUrl;
}
