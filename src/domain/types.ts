import type { Database } from "@/integrations/supabase/types";
import type { AppRole, MembershipStatus, VisibilityLevel } from "./catalog";

type Tables = Database["public"]["Tables"];
export type ProfileRow = Tables["profiles"]["Row"];
export type ProfileUpdate = Tables["profiles"]["Update"];
export type CoupleRow = Tables["couples"]["Row"];
export type DiscoveryPreferencesRow = Tables["discovery_preferences"]["Row"];
export type ConnectionRequestRow = Tables["connection_requests"]["Row"];
export type VerificationRequestRow = Tables["verification_requests"]["Row"];
export type ReportRow = Tables["reports"]["Row"];
export type AuditLogRow = Tables["audit_logs"]["Row"];
export type PlatformSettingRow = Tables["platform_settings"]["Row"];
export type AccountType = Database["public"]["Enums"]["account_type"];
export type ConnectionRequestStatus = Database["public"]["Enums"]["connection_request_status"];
export type ConnectionState = "none" | "pending_out" | "pending_in" | "connected";
export type InteractionKind = "like" | "save" | "hide";
export type RequestAction = "accept" | "decline" | "ignore" | "request_info" | "withdraw" | "reply";

/** What one member may see of another, already filtered by the database for privacy. */
export interface MemberCard {
  id: string;
  account_type: AccountType;
  display_name: string;
  partner_name: string | null;
  age: number | null;
  partner_age: number | null;
  gender: string | null;
  city: string | null;
  country: string | null;
  languages: string[];
  profession: string | null;
  bio: string | null;
  relationship_status: string | null;
  personality: string[];
  interests: string[];
  lifestyle: string[];
  travel_styles: string[];
  personal_values: string[];
  intentions: string[];
  avatar_url: string | null;
  photos: string[];
  is_demo: boolean;
  liked: boolean;
  saved: boolean;
  connection_state: ConnectionState;
  request_id: string | null;
}

export interface PrivateDetails {
  date_of_birth: string | null;
  terms_accepted_at: string | null;
  privacy_accepted_at: string | null;
  guidelines_accepted_at: string | null;
}

export interface Me {
  userId: string;
  /** The profile this member acts as towards others: their own, or the couple's primary profile. */
  entityId: string;
  email: string | null;
  emailConfirmed: boolean;
  profile: ProfileRow;
  privateDetails: PrivateDetails | null;
  status: MembershipStatus;
  onboardingCompletedAt: string | null;
  couple: CoupleRow | null;
  partnerName: string | null;
  preferences: DiscoveryPreferencesRow | null;
  roles: AppRole[];
  verification: VerificationRequestRow[];
  isStaff: boolean;
  /** May review reports and remove content: moderators and administrators. */
  isModerator: boolean;
  /** May create experiences, decide on bookings and check guests in: event managers and administrators. */
  isEventManager: boolean;
  isSuperAdmin: boolean;
}

export interface AdminMember {
  id: string;
  display_name: string;
  email: string | null;
  account_type: AccountType;
  status: MembershipStatus;
  city: string | null;
  country: string | null;
  age: number | null;
  is_demo: boolean;
  onboarding_completed_at: string | null;
  created_at: string;
  roles: AppRole[];
}

export type FieldVisibility = Partial<Record<string, VisibilityLevel>>;
