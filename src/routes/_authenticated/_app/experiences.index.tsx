import { StoryStudio } from "@/components/events/StoryStudio";
import { LocalPlayEntry } from "@/components/events/LocalPlay";
import {BriefShare} from "@/components/events/BriefShare"
import { BriefGames } from "@/components/events/BriefGames";
import {filters,fits} from "@/lib/experience-options"
import {useOptions,SearchOptions} from "@/components/events/Options"
import { MemberHosting } from "@/components/events/MemberHosting";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarHeart, Ticket } from "lucide-react";
import { useState } from "react";

import { EmptyState, PageHeader } from "@/components/common/controls";
import { BookingStatusBadge, EventCard } from "@/components/events/EventCard";
import { SuggestedStrip } from "@/components/recommendations/Suggested";
import { Skeleton } from "@/components/ui/skeleton";
import { useMe } from "@/hooks/use-club";
import { useEvents, useMyBookings } from "@/hooks/use-events";
import { useI18n } from "@/i18n";
import { eventDateTime } from "@/lib/events";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/_app/experiences/")({
  head: () => ({ meta: [{ title: "Experiences — TWO STRANGERS" }, { name: "robots", content: "noindex" }] }),
  component: ExperiencesPage,
});

type Filter = "all" | "signature" | "mine";
const FILTERS: readonly Filter[] = ["all", "signature", "mine"];

function ExperiencesPage() {
  const me = useMe();
  const { t, locale } = useI18n();
  const [filter, setFilter] = useState<Filter>("all");
  const events = useEvents();
  const bookings = useMyBookings(filter === "mine");
  const [criteria,change]=useState(filters)
 const options=useOptions((events.data??[]).map(e=>e.id))
 const setups=new Map(options.data?.map(x=>[x.id,x.config]))
 const shown=(events.data??[]).filter(event=>!event.is_demo&&(filter!=="signature"||event.is_signature)&&fits(event,setups.get(event.id),criteria))
  const pending = filter === "mine" ? bookings.isPending : events.isPending;
  const failed = filter === "mine" ? bookings.isError : events.isError;

  return (
    <div>
      <PageHeader title={t("exp.title")} subtitle={t("exp.subtitle")} />
      {me.status === "approved" && <BriefShare launcher={<BriefGames share={(draft,flow)=><BriefShare draft={draft} flow={flow}/>}/>}/>}
      {me.status === "approved" && <><LocalPlayEntry /><StoryStudio /></>}
      <MemberHosting />{filter!=="mine"&&<SearchOptions value={criteria} set={change}/>}
      <div role="group" aria-label={t("exp.filter_label")} className="-mx-5 mb-6 flex gap-2 overflow-x-auto px-5 pb-1">
        {FILTERS.map((value) => (
          <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)} className={cn("shrink-0 rounded-full border px-4 py-1.5 text-sm transition-colors hover:border-champagne", filter === value ? "border-foreground bg-foreground text-background" : "text-muted-foreground")}>
            {t(`exp.filter_${value}`)}
          </button>
        ))}
      </div>

      {filter === "all" && criteria===filters && me.status === "approved" && <SuggestedStrip kind="events" />}

      {pending ? (
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="aspect-[3/4] rounded-3xl" />
          ))}
        </div>
      ) : failed ? (
        <EmptyState icon={<CalendarHeart />} title={t("common.error")} />
      ) : filter === "mine" ? (
        (bookings.data ?? []).length === 0 ? (
          <EmptyState icon={<Ticket />} title={t("exp.mine_empty_title")} text={t("exp.mine_empty_text")} />
        ) : (
          <ul className="divide-y overflow-hidden rounded-3xl border bg-card">
            {(bookings.data ?? []).map((booking) => (
              <li key={booking.booking_id}>
                <Link to="/experiences/$eventId" params={{ eventId: booking.event_id }} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 p-4 transition-colors hover:bg-accent/60">
                  <div className="size-16 shrink-0 overflow-hidden rounded-xl bg-muted">{booking.cover_image && <img src={booking.cover_image} alt="" loading="lazy" className="size-full object-cover" />}</div>
                  <div className="min-w-0">
                    <p className="truncate font-medium">{booking.title}</p>
                    <p className="truncate text-sm text-muted-foreground">
                      {eventDateTime(booking.starts_at, locale)} · {booking.city}
                    </p>
                  </div>
                  <BookingStatusBadge status={booking.status} />
                </Link>
              </li>
            ))}
          </ul>
        )
      ) : shown.length === 0 ? (
        <EmptyState icon={<CalendarHeart />} title={t("exp.empty_title")} text={t("exp.empty_text")} />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((event, index) => (
            <EventCard key={event.id} event={event} eager={index < 3} />
          ))}
        </div>
      )}
    </div>
  );
}
