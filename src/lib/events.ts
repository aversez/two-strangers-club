import type { EventDetail, EventSummary } from "@/domain/events";

export type BookingOption = "book" | "apply" | "waitlist" | "closed" | "cancelled" | "couples_only" | "individuals_only" | "plan_exclusive" | "early_access";

type BookableEvent = Pick<EventSummary, "status" | "starts_at" | "registration_deadline" | "audience" | "booking_mode" | "capacity" | "seats_taken" | "plan_lock">;

export function placesLeft(event: Pick<EventSummary, "capacity" | "seats_taken">): number {
  return Math.max(0, event.capacity - event.seats_taken);
}

/**
 * What a member without a booking can do with an experience. Mirrors the rules the database
 * enforces in `book_event`, so the page offers the action that will actually happen.
 */
export function bookingOption(event: BookableEvent, accountType: "individual" | "couple", now: number = Date.now()): BookingOption {
  if (event.status !== "published") return "cancelled";
  if (new Date(event.starts_at).getTime() <= now) return "closed";
  if (event.registration_deadline && new Date(event.registration_deadline).getTime() < now) return "closed";
  if (event.plan_lock === "exclusive") return "plan_exclusive";
  if (event.plan_lock === "early_access") return "early_access";
  if (event.audience === "couples" && accountType !== "couple") return "couples_only";
  if (event.audience === "individuals" && accountType !== "individual") return "individuals_only";
  if (event.booking_mode === "approval") return "apply";
  const seats = accountType === "couple" ? 2 : 1;
  return placesLeft(event) < seats ? "waitlist" : "book";
}

export function formatPrice(cents: number, locale: string): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency: "EUR", minimumFractionDigits: cents % 100 === 0 ? 0 : 2 }).format(cents / 100);
}

export function eventDateTime(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}

/** Value for a datetime-local input, in the device's time zone. */
export function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function fromLocalInput(value: string): string {
  return value ? new Date(value).toISOString() : "";
}

export type SelfCheckInState = "unavailable" | "not_open" | "open" | "closed" | "done";

/**
 * Whether a guest can check themselves in now. Mirrors `self_check_in`: a confirmed place, an arrival code
 * on the experience (the window is only sent then) and the current time inside the window.
 */
export function selfCheckInState(event: Pick<EventDetail, "my_status" | "checked_in_at" | "checkin_opens_at" | "checkin_closes_at">, now: number = Date.now()): SelfCheckInState {
  if (event.my_status !== "confirmed") return "unavailable";
  if (event.checked_in_at) return "done";
  if (!event.checkin_opens_at || !event.checkin_closes_at) return "unavailable";
  if (now < new Date(event.checkin_opens_at).getTime()) return "not_open";
  if (now > new Date(event.checkin_closes_at).getTime()) return "closed";
  return "open";
}

export function formatTime(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}
