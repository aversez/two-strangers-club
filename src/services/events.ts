import type { AdminBooking, AdminEvent, BookingDecision, BookingStatus, CheckInResult, EventDetail, EventInput, EventSummary, MyBooking } from "@/domain/events";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { unwrap } from "@/lib/errors";

export async function fetchEvents(): Promise<EventSummary[]> {
  return (unwrap(await supabase.rpc("events_list")) ?? []) as unknown as EventSummary[];
}

export async function fetchEvent(eventId: string): Promise<EventDetail | null> {
  const rows = (unwrap(await supabase.rpc("event_detail", { _event_id: eventId })) ?? []) as unknown as EventDetail[];
  return rows[0] ?? null;
}

export async function fetchMyBookings(): Promise<MyBooking[]> {
  return (unwrap(await supabase.rpc("my_bookings")) ?? []) as unknown as MyBooking[];
}

/** Books, applies or joins the waiting list, whichever the experience's rules give. Returns the resulting status. */
export async function bookEvent(eventId: string, note: string): Promise<BookingStatus> {
  const trimmed = note.trim();
  return unwrap(await supabase.rpc("book_event", trimmed ? { _event_id: eventId, _note: trimmed } : { _event_id: eventId })) as BookingStatus;
}

export async function cancelBooking(bookingId: string): Promise<void> {
  unwrap(await supabase.rpc("cancel_booking", { _booking_id: bookingId }));
}

// ---------- Events team ----------

export async function fetchAdminEvents(): Promise<AdminEvent[]> {
  return (unwrap(await supabase.rpc("admin_events")) ?? []) as unknown as AdminEvent[];
}

export async function saveEvent(eventId: string | null, input: EventInput): Promise<string> {
  // The generated types do not model a nullable argument; null means "create".
  return unwrap(await supabase.rpc("admin_save_event", { _id: eventId as unknown as string, _data: input as unknown as Json })) as string;
}

export async function fetchEventBookings(eventId: string): Promise<AdminBooking[]> {
  return (unwrap(await supabase.rpc("admin_event_bookings", { _event_id: eventId })) ?? []) as unknown as AdminBooking[];
}

export async function decideBooking(bookingId: string, action: BookingDecision): Promise<void> {
  unwrap(await supabase.rpc("admin_decide_booking", { _booking_id: bookingId, _action: action }));
}

export async function checkIn(eventId: string, ticketCode: string, undo: boolean): Promise<CheckInResult> {
  const rows = (unwrap(await supabase.rpc("admin_check_in", { _event_id: eventId, _ticket_code: ticketCode, _undo: undo })) ?? []) as unknown as CheckInResult[];
  const result = rows[0];
  if (!result) throw new Error("TICKET_NOT_FOUND");
  return result;
}

/** Regenerates the arrival code of an experience; printed codes with the old value stop working. */
export async function renewCheckinCode(eventId: string): Promise<string> {
  return unwrap(await supabase.rpc("admin_new_checkin_code", { _event_id: eventId })) as string;
}

/** A confirmed guest checks in with the code shown at the venue. */
export async function selfCheckIn(eventId: string, code: string): Promise<"checked_in" | "already"> {
  return unwrap(await supabase.rpc("self_check_in", { _event_id: eventId, _code: code })) as "checked_in" | "already";
}
