import { Link } from "@tanstack/react-router";
import { CheckCircle2, MapPin } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { EventDetail } from "@/domain/events";
import { useSelfCheckIn } from "@/hooks/use-events";
import { useI18n } from "@/i18n";
import { eventDateTime, selfCheckInState } from "@/lib/events";

/**
 * Arrival check-in by the guest: they enter (or scan) the code shown at the venue. Rendered only for a confirmed place
 * on an experience that has an arrival code. `scannedCode` comes from the scanned link and is only pre-filled.
 */
export function SelfCheckIn({ event, scannedCode }: { event: EventDetail; scannedCode: string | undefined }) {
  const { t, locale } = useI18n();
  const [code, setCode] = useState(scannedCode ?? "");
  const checkIn = useSelfCheckIn(event.id);
  const state = selfCheckInState(event);
  if (state === "unavailable") return null;

  return (
    <section aria-label={t("exp.checkin.title")} className="rounded-2xl border p-5" data-testid="self-checkin">
      <p className="eyebrow">{t("exp.checkin.title")}</p>
      {state === "done" ? (
        <>
          <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-champagne">
            <CheckCircle2 className="size-4" aria-hidden="true" /> {t("exp.checked_in")}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">{t("exp.checkin.meet_text")}</p>
          <Button asChild variant="outline" size="sm" className="mt-3 rounded-full">
            <Link to="/nearby" search={{ event: event.id }}>
              <MapPin /> {t("exp.checkin.meet_action")}
            </Link>
          </Button>
        </>
      ) : state === "open" ? (
        <form
          className="mt-3 space-y-3"
          onSubmit={(submitEvent) => {
            submitEvent.preventDefault();
            if (code.trim()) checkIn.mutate(code);
          }}
        >
          <p className="text-sm text-muted-foreground">{t("exp.checkin.open_text")}</p>
          <div className="space-y-1.5">
            <Label htmlFor="arrival-code">{t("exp.checkin.code_label")}</Label>
            <Input id="arrival-code" value={code} autoComplete="off" maxLength={12} className="font-mono uppercase tracking-widest" onChange={(changeEvent) => setCode(changeEvent.target.value)} />
          </div>
          <Button type="submit" className="w-full rounded-full" disabled={!code.trim() || checkIn.isPending}>
            {t("exp.checkin.action")}
          </Button>
        </form>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">
          {state === "not_open" && event.checkin_opens_at ? t("exp.checkin.not_open", { time: eventDateTime(event.checkin_opens_at, locale) }) : t("exp.checkin.closed")}
        </p>
      )}
    </section>
  );
}
