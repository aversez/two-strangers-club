import {GroupProgress} from "@/components/events/GroupProgress"
import { Link } from "@tanstack/react-router";

import { DemoBadge } from "@/components/common/controls";
import type { BookingStatus, EventSummary } from "@/domain/events";
import { useI18n } from "@/i18n";
import { eventDateTime, formatPrice, placesLeft } from "@/lib/events";
import { cn } from "@/lib/utils";

export function BookingStatusBadge({ status, className }: { status: BookingStatus; className?: string }) {
  const { opt } = useI18n();
  const strong = status === "confirmed";
  return <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", strong ? "bg-champagne text-background" : "border bg-background/90 text-foreground", className)}>{opt("booking_status", status)}</span>;
}

export function SignatureBadge({ className }: { className?: string }) {
  const { t } = useI18n();
  return <span className={cn("rounded-full bg-foreground/85 px-2.5 py-0.5 text-[0.625rem] font-semibold uppercase tracking-widest text-background backdrop-blur-sm", className)}>{t("exp.signature")}</span>;
}

export function ExclusiveBadge({ className }: { className?: string }) {
  const { t } = useI18n();
  return <span className={cn("rounded-full bg-champagne px-2.5 py-0.5 text-[0.625rem] font-semibold uppercase tracking-widest text-background", className)}>{t("exp.exclusive")}</span>;
}

/** One experience in the list: cover, when and where, price and how many places are left. */
export function EventCard({ event, eager = false }: { event: EventSummary; eager?: boolean }) {
  const { t, opt, locale } = useI18n();
  const left = placesLeft(event);
  return (
    <Link to="/experiences/$eventId" params={{ eventId: event.id }} className="group flex h-full flex-col overflow-hidden rounded-3xl border bg-card transition-colors hover:border-champagne">
      <div className="relative aspect-[3/2] overflow-hidden bg-muted">
        {event.cover_image && <img src={event.cover_image} alt="" width={1200} height={800} loading={eager ? "eager" : "lazy"} className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />}
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {event.is_signature && <SignatureBadge />}
          {event.is_exclusive && <ExclusiveBadge />}
          {event.is_demo && <DemoBadge />}
        </div>
        {event.my_status && <BookingStatusBadge status={event.my_status} className="absolute bottom-3 left-3" />}
      </div>
      <div className="flex min-w-0 flex-1 flex-col p-5">
        <p className="eyebrow">{eventDateTime(event.starts_at, locale)}</p>
        <h3 className="mt-2 text-2xl">{event.title}</h3><GroupProgress event={event}/>
        <p className="mt-1 text-sm text-muted-foreground">
          {event.city} · {opt("event_category", event.category)}
        </p>
        <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">{event.summary}</p>
        <div className="mt-auto grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 pt-5 text-sm">
          <span className="font-medium">
            {event.price_cents === 0 ? t("exp.free") : formatPrice(event.my_price_cents < event.price_cents ? event.my_price_cents : event.price_cents, locale)}
            {event.price_cents > 0 && event.my_price_cents < event.price_cents && <s className="ml-2 font-normal text-muted-foreground">{formatPrice(event.price_cents, locale)}</s>}
          </span>
          <span className="text-muted-foreground">{event.status === "cancelled" ? opt("event_status", "cancelled") : left === 0 ? t("exp.full") : t("exp.places_left", { count: left })}</span>
        </div>
      </div>
    </Link>
  );
}
