import {PartnerDesk,CommunityPlanner} from "@/components/events/Partners"
import { useQuery } from "@tanstack/react-query";
import { hotelOffers } from "@/services/travel";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { PageHeader, EmptyState } from "@/components/common/controls";
import { EventCard } from "@/components/events/EventCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import type { EventCategory } from "@/domain/events";
import { useEvents } from "@/hooks/use-events";
import { useI18n } from "@/i18n";

export const Route = createFileRoute("/_authenticated/_app/journeys")({
  component: Journeys,
});
const trips: EventCategory[] = [
  "group_travel",
  "cultural",
  "wellness_retreat",
  "luxury_weekend",
  "adventure",
];
const dining: EventCategory[] = ["private_dinner", "cocktail_evening"];

function Journeys() {
  const { t } = useI18n();
  const events = useEvents();
  const [kind, setKind] = useState<"trips" | "dining">("trips");
  const [city, setCity] = useState("");
  const [stars, setStars] = useState("");
  const ratings = useQuery({
    queryKey: ["events", "hotel-offers"],
    queryFn: hotelOffers,
  });
  const byId = new Map(ratings.data?.map((o) => [o.event_id, o.stars]));
  const categories = kind === "trips" ? trips : dining;
  const matches = (events.data ?? []).filter(
    (e) =>
      e.status === "published" &&
      Date.parse(e.ends_at ?? e.starts_at) >= Date.now() &&
      categories.includes(e.category) &&
      (kind === "dining" || !stars || byId.get(e.id) === Number(stars)) &&
      e.city.toLocaleLowerCase().includes(city.trim().toLocaleLowerCase()),
  );
  return (
    <main>
      <PageHeader
        title={t("nav.journeys")}
        subtitle={t("club.journeys_hint")}
      />
      <PartnerDesk/><CommunityPlanner/><div className="mb-6 flex flex-wrap gap-2">
        {(["trips", "dining"] as const).map((value) => (
          <Button
            key={value}
            aria-pressed={kind === value}
            variant={kind === value ? "default" : "outline"}
            onClick={() => setKind(value)}
          >
            {t(`club.${value}`)}
          </Button>
        ))}
        {kind === "trips" && (
          <select
            className="rounded-xl border bg-card px-3"
            aria-label={t("travel.stars")}
            value={stars}
            onChange={(e) => setStars(e.target.value)}
          >
            <option value="">{t("travel.all_stars")}</option>
            {[3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n} ★
              </option>
            ))}
          </select>
        )}
        <Input
          className="w-full sm:w-56"
          aria-label={t("club.city")}
          placeholder={t("club.city")}
          value={city}
          onChange={(event) => setCity(event.target.value)}
        />
      </div>
      {events.isPending || (kind === "trips" && ratings.isPending) ? (
        <Skeleton className="h-48" />
      ) : events.isError || (kind === "trips" && ratings.isError) ? (
        <EmptyState title={t("common.error")} />
      ) : matches.length ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {matches.map((event) => (
            <div key={event.id}>
              {byId.get(event.id) && (
                <p className="mb-2 text-sm">
                  {t("travel.stars")} · {byId.get(event.id)} ★
                </p>
              )}
              <EventCard event={event} />
            </div>
          ))}
        </div>
      ) : (
        <EmptyState title={t("club.no_offers")} />
      )}
    </main>
  );
}
