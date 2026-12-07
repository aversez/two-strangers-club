import { CheckCircle2 } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";

import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { EventDetail } from "@/domain/events";
import { useMe } from "@/hooks/use-club";
import { useBookEvent, useCancelBooking } from "@/hooks/use-events";
import { useI18n } from "@/i18n";
import { bookingOption, formatPrice, placesLeft } from "@/lib/events";

function CancelButton({ bookingId, label }: { bookingId: string; label: string }) {
  const { t } = useI18n();
  const cancel = useCancelBooking();
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button type="button" variant="outline" className="w-full rounded-full" disabled={cancel.isPending}>
          {label}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("exp.cancel_confirm_title")}</AlertDialogTitle>
          <AlertDialogDescription>{t("exp.cancel_confirm_text")}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("exp.keep")}</AlertDialogCancel>
          <AlertDialogAction onClick={() => cancel.mutate(bookingId)}>{label}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Price, places and the one action open to this member: book, apply, wait, or their ticket. */
export function BookingPanel({ event }: { event: EventDetail }) {
  const me = useMe();
  const { t, locale } = useI18n();
  const [note, setNote] = useState("");
  const book = useBookEvent(event.id);
  const option = bookingOption(event, me.profile.account_type);
  const left = placesLeft(event);
  const upcoming = new Date(event.starts_at).getTime() > Date.now();
  const canCancel = upcoming && event.checked_in_at === null && event.my_booking_id !== null;

  return (
    <aside aria-label={t("exp.booking_label")} className="rounded-3xl border bg-card p-6" data-testid="booking-panel">
      <p className="font-display text-4xl">{event.price_cents === 0 ? t("exp.free") : formatPrice(event.price_cents, locale)}</p>
      <p className="mt-1 text-sm text-muted-foreground">
        {event.price_cents > 0 && `${t("exp.per_person")} · `}
        {left === 0 ? t("exp.full") : t("exp.places_left", { count: left })}
      </p>

      <div className="mt-6 space-y-4">
        {event.my_status === "confirmed" && event.ticket_code ? (
          <>
            <div className="rounded-2xl border border-champagne/60 p-5 text-center" data-testid="ticket">
              <p className="eyebrow">{t("exp.ticket")}</p>
              <div className="mx-auto mt-4 w-fit rounded-xl bg-white p-3">
                <QRCodeSVG value={event.ticket_code} size={152} />
              </div>
              <p className="mt-4 font-mono text-lg tracking-widest">{event.ticket_code}</p>
              <p className="mt-1 text-sm text-muted-foreground">{event.my_seats === 2 ? t("exp.seats_couple") : t("exp.ticket_hint")}</p>
              {event.checked_in_at && (
                <p className="mt-3 flex items-center justify-center gap-1.5 text-sm font-medium text-champagne">
                  <CheckCircle2 className="size-4" aria-hidden="true" /> {t("exp.checked_in")}
                </p>
              )}
            </div>
            {canCancel && event.my_booking_id && <CancelButton bookingId={event.my_booking_id} label={t("exp.cancel_booking")} />}
          </>
        ) : event.my_status === "applied" || event.my_status === "waitlisted" || event.my_status === "awaiting_payment" ? (
          <>
            <div className="rounded-2xl bg-accent/60 p-4">
              <p className="font-medium">{t(`exp.state.${event.my_status}.title`)}</p>
              <p className="mt-1 text-sm text-muted-foreground">{t(`exp.state.${event.my_status}.text`)}</p>
            </div>
            {canCancel && event.my_booking_id && <CancelButton bookingId={event.my_booking_id} label={event.my_status === "waitlisted" ? t("exp.leave_waitlist") : event.my_status === "applied" ? t("exp.withdraw") : t("exp.cancel_booking")} />}
          </>
        ) : option === "book" || option === "apply" || option === "waitlist" ? (
          me.status !== "approved" ? (
            <p className="rounded-2xl bg-accent/60 p-4 text-sm text-muted-foreground">{t("error.NOT_APPROVED")}</p>
          ) : (
            <form
              className="space-y-4"
              onSubmit={(submitEvent) => {
                submitEvent.preventDefault();
                book.mutate(note);
              }}
            >
              {option === "apply" && (
                <div className="space-y-1.5">
                  <Label htmlFor="booking-note">{t("exp.note_label")}</Label>
                  <Textarea id="booking-note" value={note} maxLength={500} rows={3} onChange={(changeEvent) => setNote(changeEvent.target.value)} />
                </div>
              )}
              <Button type="submit" className="w-full rounded-full" disabled={book.isPending}>
                {t(`exp.action.${option}`)}
              </Button>
              {option === "apply" && <p className="text-xs text-muted-foreground">{t("exp.apply_hint")}</p>}
            </form>
          )
        ) : (
          <p className="rounded-2xl bg-accent/60 p-4 text-sm text-muted-foreground">{t(`exp.unavailable.${option}`)}</p>
        )}
      </div>
    </aside>
  );
}
