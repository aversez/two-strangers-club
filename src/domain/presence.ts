import type { MemberCard } from "@/domain/types";

/** Kinds of place a member can pick; "event" is set by the app for a check-in at an experience. */
export const PLACE_KINDS = ["bar", "restaurant", "cafe", "hotel", "club", "other"] as const;
export type PlaceKind = (typeof PLACE_KINDS)[number] | "event";

/** Who may see a member who is open to meet: only their connections, or every approved member nearby. */
export const PRESENCE_AUDIENCES = ["connections", "members"] as const;
export type PresenceAudience = (typeof PRESENCE_AUDIENCES)[number];

/** The member's own check-in. It never holds coordinates: only the place they named and the city. */
export interface Presence {
  id: string;
  place_name: string;
  place_kind: PlaceKind;
  city: string;
  event_id: string | null;
  open_to_meet: boolean;
  audience: PresenceAudience;
  show_place: boolean;
  expires_at: string;
  created_at: string;
}

export interface PresenceInput {
  placeName: string;
  placeKind: PlaceKind;
  city: string;
  /** Set for a check-in at an experience the member already checked in to; the place then comes from the event. */
  eventId: string | null;
  open: boolean;
  audience: PresenceAudience;
  showPlace: boolean;
}

export interface PresenceSharing {
  open: boolean;
  audience: PresenceAudience;
  showPlace: boolean;
}

/** Another member who is open to meet. `place_name` is null unless they chose to show it. */
export interface NearbyMember {
  profile_id: string;
  place_name: string | null;
  place_kind: PlaceKind | null;
  city: string | null;
  same_event: boolean;
  expires_at: string;
  card: MemberCard;
}

export type PresenceInviteStatus = "pending" | "accepted" | "declined" | "expired";

export interface PresenceInvite {
  id: string;
  direction: "received" | "sent";
  other_profile_id: string;
  message: string | null;
  status: PresenceInviteStatus;
  place_name: string | null;
  city: string | null;
  created_at: string;
  card: MemberCard | null;
}
