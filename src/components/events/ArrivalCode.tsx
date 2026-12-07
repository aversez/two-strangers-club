import { QRCodeSVG } from "qrcode.react";

import { Button } from "@/components/ui/button";
import type { AdminEvent } from "@/domain/events";
import { useRenewCheckinCode } from "@/hooks/use-events";
import { useI18n } from "@/i18n";
import { eventDateTime } from "@/lib/events";

/** Address a guest's phone opens when it scans the arrival code; the code is filled in on the experience page. */
export function arrivalLink(origin: string, eventId: string, code: string): string {
  return `${origin}/experiences/${eventId}?arrive=${encodeURIComponent(code)}`;
}

/** Events desk: the code shown at the venue so confirmed guests can check themselves in, and when it is accepted. */
export function ArrivalCode({ event }: { event: AdminEvent }) {
  const { t, locale } = useI18n();
  const renew = useRenewCheckinCode();
  if (!event.checkin_code) {
    return <p className="rounded-2xl border border-dashed p-4 text-sm text-muted-foreground">{t("desk.code_off")}</p>;
  }
  const starts = new Date(event.starts_at).getTime();
  const opens = new Date(starts - event.self_checkin_before_minutes * 60_000).toISOString();
  const closes = new Date(starts + event.self_checkin_after_minutes * 60_000).toISOString();
  return (
    <section aria-label={t("desk.code_title")} className="grid gap-4 rounded-2xl border p-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center" data-testid="arrival-code">
      <div className="w-fit rounded-xl bg-white p-3">
        <QRCodeSVG value={arrivalLink(window.location.origin, event.id, event.checkin_code)} size={132} />
      </div>
      <div className="min-w-0">
        <p className="eyebrow">{t("desk.code_title")}</p>
        <p className="mt-1 font-mono text-2xl tracking-widest">{event.checkin_code}</p>
        <p className="mt-2 text-sm text-muted-foreground">{t("desk.code_text")}</p>
        <p className="mt-1 text-sm text-muted-foreground">{t("desk.code_window", { from: eventDateTime(opens, locale), to: eventDateTime(closes, locale) })}</p>
        <Button type="button" size="sm" variant="outline" className="mt-3 rounded-full" disabled={renew.isPending} onClick={() => renew.mutate(event.id)}>
          {t("desk.code_renew")}
        </Button>
      </div>
    </section>
  );
}
