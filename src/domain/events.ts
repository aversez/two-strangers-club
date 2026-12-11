export const EVENT_CATEGORIES = ["private_dinner", "cocktail_evening", "exclusive_party", "singles_meetup", "couples_experience", "secret_location", "wellness_retreat", "luxury_weekend", "adventure", "cultural", "group_travel", "networking", "private_celebration", "curated_social"] as const;
export type EventCategory = (typeof EVENT_CATEGORIES)[number];

export const EVENT_AUDIENCES = ["everyone", "individuals", "couples"] as const;
export type EventAudience = (typeof EVENT_AUDIENCES)[number];

export const BOOKING_MODES = ["instant", "approval"] as const;
export type BookingMode = (typeof BOOKING_MODES)[number];

export const EVENT_STATUSES = ["draft", "published", "cancelled"] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

export type BookingStatus = "applied" | "waitlisted" | "awaiting_payment" | "confirmed" | "declined" | "cancelled";
export type BookingDecision = "approve" | "confirm" | "decline" | "cancel";

/** An experience as shown in the list. */
export interface EventSummary {
  id: string;
  title: string;
  summary: string;
  category: EventCategory;
  is_signature: boolean;
  cover_image: string | null;
  city: string;
  area: string | null;
  starts_at: string;
  ends_at: string | null;
  registration_deadline: string | null;
  capacity: number;
  seats_taken: number;
  price_cents: number;
  audience: EventAudience;
  booking_mode: BookingMode;
  status: EventStatus;
  is_demo: boolean;
  my_status: BookingStatus | null;
  my_booking_id: string | null;
  /** Discount for members whose plan includes event discounts; 0 = none set for this experience. */
  member_discount_percent: number;
  /** Price of one place for the signed-in member, discount applied where their plan has it. */
  my_price_cents: number;
  /** Until this moment only members with early access can book; null = no early-access period. */
  early_access_until: string | null;
  is_exclusive: boolean;
  /** Why this member's plan cannot book it right now; null when the plan does not stand in the way. */
  plan_lock: "exclusive" | "early_access" | null;
}

/** Full page of an experience. Address and arrival notes are null until the member's place is confirmed. */
export interface EventDetail extends EventSummary {
  member_hosted?: boolean;
  is_mine?: boolean;
  description: string;
  requirements: string | null;
  includes: string | null;
  cancellation_policy: string | null;
  organizer_name: string;
  my_seats: number | null;
  ticket_code: string | null;
  checked_in_at: string | null;
  address: string | null;
  arrival_notes: string | null;
  /** Self check-in window; both null when the experience has no arrival code or the place is not confirmed. */
  checkin_opens_at: string | null;
  checkin_closes_at: string | null;
}

export interface MyBooking {
  booking_id: string;
  event_id: string;
  title: string;
  cover_image: string | null;
  city: string;
  starts_at: string;
  event_status: EventStatus;
  is_demo: boolean;
  status: BookingStatus;
  seats: number;
  price_cents: number;
  ticket_code: string | null;
  checked_in_at: string | null;
  created_at: string;
}

/** An experience as the events team sees it, private details and counts included. */
export interface AdminEvent extends Omit<EventSummary, "my_status" | "my_booking_id" | "my_price_cents" | "plan_lock"> {
  description: string;
  requirements: string | null;
  includes: string | null;
  cancellation_policy: string | null;
  organizer_name: string;
  address: string | null;
  arrival_notes: string | null;
  /** Code guests enter (or scan) on arrival; null = self check-in is off. */
  checkin_code: string | null;
  self_checkin_before_minutes: number;
  self_checkin_after_minutes: number;
  applied_count: number;
  waitlist_count: number;
  checked_in_count: number;
}

export interface AdminBooking {
  id: string;
  profile_id: string;
  name: string;
  avatar: string | null;
  account_type: "individual" | "couple";
  is_demo: boolean;
  status: BookingStatus;
  seats: number;
  note: string | null;
  ticket_code: string | null;
  checked_in_at: string | null;
  created_at: string;
}

/** What the events team submits for a new or edited experience. */
export interface EventInput {
  title: string;
  summary: string;
  description: string;
  category: EventCategory;
  is_signature: boolean;
  cover_image: string;
  city: string;
  area: string;
  starts_at: string;
  ends_at: string;
  registration_deadline: string;
  capacity: number;
  price_cents: number;
  audience: EventAudience;
  booking_mode: BookingMode;
  requirements: string;
  includes: string;
  cancellation_policy: string;
  organizer_name: string;
  address: string;
  arrival_notes: string;
  status: EventStatus;
  member_discount_percent: number;
  /** ISO date-time or "" for none. */
  early_access_until: string;
  is_exclusive: boolean;
  self_checkin: boolean;
  self_checkin_before_minutes: number;
  self_checkin_after_minutes: number;
}

export interface CheckInResult {
  name: string;
  seats: number;
  already: boolean;
}
