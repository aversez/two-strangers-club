import type { EventSummary } from "@/domain/events";

export type BookingOption = "book" | "apply" | "waitlist" | "closed" | "cancelled" | "couples_only" | "individuals_only";

type BookableEvent = Pick<EventSummary, "status" | "starts_at" | "registration_deadline" | "audience" | "booking_mode" | "capacity" | "seats_taken">;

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
