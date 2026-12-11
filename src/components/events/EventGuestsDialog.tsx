import { CheckCircle2 } from "lucide-react";
import { useState } from "react";

import { DemoBadge } from "@/components/common/controls";
import { StarsEditor } from "@/components/events/TravelDetails";
import { TicketScanner } from "@/components/events/TicketScanner";
import { ArrivalCode } from "@/components/events/ArrivalCode";
import { BookingStatusBadge } from "@/components/events/EventCard";
import { MemberAvatar } from "@/components/members/MemberAvatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import type { AdminBooking, AdminEvent, BookingDecision } from "@/domain/events";
import { useCheckIn, useDecideBooking, useEventBookings } from "@/hooks/use-events";
import { useI18n } from "@/i18n";
import type { TranslationKey } from "@/i18n/en";

/** What the events team may do with a booking in each state; the database enforces the same table. */
const ACTIONS: Record<AdminBooking["status"], { action: BookingDecision; label: TranslationKey; quiet?: boolean }[]> = {
  applied: [
    { action: "approve", label: "desk.action.approve" },
    { action: "decline", label: "desk.action.decline", quiet: true },
  ],
  waitlisted: [
    { action: "confirm", label: "desk.action.confirm" },
    { action: "decline", label: "desk.action.decline", quiet: true },
  ],
  awaiting_payment: [
    { action: "confirm", label: "desk.action.mark_paid" },
    { action: "decline", label: "desk.action.decline", quiet: true },
  ],
  confirmed: [{ action: "cancel", label: "desk.action.cancel", quiet: true }],
  declined: [],
  cancelled: [],
};

/** Guest list of one experience: decisions on requests and check-in by ticket code. */
export function EventGuestsDialog({ event, onClose }: { event: AdminEvent; onClose: () => void }) {
  const { t } = useI18n();
  const [code, setCode] = useState("");
  const bookings = useEventBookings(event.id);
  const decide = useDecideBooking();
  const checkIn = useCheckIn(event.id);
  const busy = decide.isPending || checkIn.isPending;
  const rows = bookings.data ?? [];

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t("desk.guests_title", { title: event.title })}</DialogTitle>
          <DialogDescription>{t("desk.guests_text")}</DialogDescription>
        </DialogHeader>

        <form
          className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3"
          onSubmit={(submitEvent) => {
            submitEvent.preventDefault();
            if (code.trim()) checkIn.mutate({ ticketCode: code, undo: false }, { onSuccess: () => setCode("") });
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="checkin-code">{t("desk.checkin_label")}</Label>
            <Input id="checkin-code" value={code} placeholder="TS-XXXXXXXXXX" autoComplete="off" className="font-mono uppercase" onChange={(changeEvent) => setCode(changeEvent.target.value)} />
          </div>
          <Button type="submit" disabled={busy || !code.trim()}>
            {t("desk.checkin_button")}
          </Button>
        </form>

        <TicketScanner onTicket={setCode} />
        <StarsEditor id={event.id} />
        <ArrivalCode event={event} />

        {bookings.isPending ? (
          <Skeleton className="h-32 rounded-2xl" />
        ) : rows.length === 0 ? (
          <p className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">{t("desk.guests_empty")}</p>
        ) : (
          <ul className="divide-y rounded-2xl border" data-testid="guest-list">
            {rows.map((booking) => (
              <li key={booking.id} className="space-y-3 p-4">
                <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
                  <MemberAvatar name={booking.name} path={booking.avatar} className="size-10" />
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 truncate font-medium">
                      <span className="truncate">{booking.name}</span>
                      {booking.is_demo && <DemoBadge />}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {t("desk.places", { seats: booking.seats })}
                      {booking.ticket_code && <span className="ml-2 font-mono">{booking.ticket_code}</span>}
                    </p>
                  </div>
                  <BookingStatusBadge status={booking.status} />
                </div>
                {booking.note && <p className="rounded-xl bg-accent/60 p-3 text-sm">{booking.note}</p>}
                <div className="flex flex-wrap items-center gap-2">
                  {booking.status === "confirmed" && booking.ticket_code && (
                    <>
                      {booking.checked_in_at && (
                        <span className="flex items-center gap-1.5 text-sm font-medium text-champagne">
                          <CheckCircle2 className="size-4" aria-hidden="true" /> {t("exp.checked_in")}
                        </span>
                      )}
                      <Button type="button" size="sm" variant={booking.checked_in_at ? "ghost" : "default"} disabled={busy} onClick={() => checkIn.mutate({ ticketCode: booking.ticket_code ?? "", undo: booking.checked_in_at !== null })}>
                        {t(booking.checked_in_at ? "desk.undo_checkin" : "desk.checkin_button")}
                      </Button>
                    </>
                  )}
                  {ACTIONS[booking.status]
                    .filter(({ action }) => action !== "cancel" || booking.checked_in_at === null)
                    .map(({ action, label, quiet }) => (
                      <Button key={action} type="button" size="sm" variant={quiet ? "outline" : "default"} disabled={busy} onClick={() => decide.mutate({ bookingId: booking.id, action })}>
                        {t(label)}
                      </Button>
                    ))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}
