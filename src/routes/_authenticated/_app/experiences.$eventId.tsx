import {Logistics} from "@/components/events/Options"
import {GroupProgress} from "@/components/events/GroupProgress"
import {SOS} from "@/components/events/Safety"
import { ReportHostedEvent } from "@/components/events/ReportHostedEvent";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, CalendarHeart } from "lucide-react";
import type { ReactNode } from "react";

import { DemoBadge, EmptyState } from "@/components/common/controls";
import { TravelDetails } from "@/components/events/TravelDetails";
import { BookingPanel } from "@/components/events/BookingPanel";
import { ExclusiveBadge, SignatureBadge } from "@/components/events/EventCard";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useEvent } from "@/hooks/use-events";
import { useI18n } from "@/i18n";
import { eventDateTime } from "@/lib/events";

export const Route = createFileRoute("/_authenticated/_app/experiences/$eventId")({
  // "arrive" carries the venue's arrival code when a guest scans it; it only pre-fills the check-in field.
  validateSearch: (search: Record<string, unknown>): { arrive?: string } => {
    const arrive = search["arrive"];
    return typeof arrive === "string" && /^[A-Za-z0-9]{4,12}$/.test(arrive) ? { arrive } : {};
  },
  head: () => ({ meta: [{ title: "Experience — TWO STRANGERS" }, { name: "robots", content: "noindex" }] }),
  component: ExperiencePage,
});

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs uppercase tracking-widest text-muted-foreground">{label}</dt>
      <dd className="mt-1">{children}</dd>
    </div>
  );
}

function TextBlock({ title, text }: { title: string; text: string | null }) {
  if (!text) return null;
  return (
    <section>
      <h2 className="text-2xl">{title}</h2>
      <p className="mt-2 whitespace-pre-line text-muted-foreground">{text}</p>
    </section>
  );
}

function ExperiencePage() {
  const { eventId } = Route.useParams();
  const { arrive } = Route.useSearch();
  const { t, opt, locale } = useI18n();
  const event = useEvent(eventId);
  const back = (
    <Link to="/experiences" className="mb-5 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
      <ArrowLeft className="size-4" aria-hidden="true" /> {t("exp.back")}
    </Link>
  );

  if (event.isPending) {
    return (
      <div>
        {back}
        <Skeleton className="aspect-[3/2] max-h-[26rem] w-full rounded-3xl" />
        <Skeleton className="mt-6 h-10 w-2/3" />
      </div>
    );
  }
  const data = event.data;
  if (!data) {
    return (
      <div>
        {back}
        <EmptyState
          icon={<CalendarHeart />}
          title={t("exp.not_found_title")}
          text={t("exp.not_found_text")}
          action={
            <Button asChild variant="outline" className="rounded-full">
              <Link to="/experiences">{t("exp.back")}</Link>
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <article>
      {back}
      <div className="relative aspect-[3/2] max-h-[26rem] w-full overflow-hidden rounded-3xl bg-muted">
        {data.cover_image && <img src={data.cover_image} alt="" width={1200} height={800} fetchPriority="high" className="size-full object-cover" />}
        <div className="absolute left-4 top-4 flex gap-1.5">
          {data.is_signature && <SignatureBadge />}
          {data.is_exclusive && <ExclusiveBadge />}
          {data.is_demo && <DemoBadge />}
        </div>
      </div>

      {data.status === "cancelled" && <p className="mt-5 rounded-2xl border border-destructive/40 p-4 text-sm">{t("exp.cancelled_banner")}</p>}

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-8">
          <header>
            <p className="eyebrow">{opt("event_category", data.category)}</p>
            <h1 className="mt-3 text-4xl sm:text-5xl">{data.title}</h1><GroupProgress event={data}/>{data.my_status==="confirmed"&&data.status==="published"&&<SOS event={data.id}/>}
            {data.summary && <p className="mt-3 text-lg text-muted-foreground">{data.summary}</p>}
          </header>

          <dl className="grid gap-5 rounded-3xl border bg-card p-6 sm:grid-cols-2">
            <Fact label={t("exp.when")}>{eventDateTime(data.starts_at, locale)}</Fact>
            <Fact label={t("exp.where")}>{data.area ? `${data.city} · ${data.area}` : data.city}</Fact>
            <Fact label={t("exp.for")}>{opt("audience", data.audience)}</Fact>
            <Fact label={t("exp.organizer")}>{data.organizer_name}</Fact>
            {data.registration_deadline && <Fact label={t("exp.deadline")}>{eventDateTime(data.registration_deadline, locale)}</Fact>}
          </dl>

          <section className="rounded-3xl border bg-card p-6" data-testid="event-address">
            <h2 className="text-2xl">{t("exp.address")}</h2>
            {data.address ? (
              <>
                <p className="mt-2 whitespace-pre-line">{data.address}</p>
                {data.arrival_notes && (
                  <p className="mt-3 whitespace-pre-line text-sm text-muted-foreground">
                    {t("exp.arrival")}: {data.arrival_notes}
                  </p>
                )}
              </>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">{t("exp.address_hidden")}</p>
            )}
          </section>

          <Logistics id={data.id}/><TravelDetails id={data.id} starts={data.starts_at} booking={data.my_status === "confirmed" ? data.my_booking_id : null} />
          <TextBlock title={t("exp.about")} text={data.description} />
          <TextBlock title={t("exp.includes")} text={data.includes} />
          <TextBlock title={t("exp.requirements")} text={data.requirements} />
          <TextBlock title={t("exp.cancellation")} text={data.cancellation_policy} />
        </div>
        <div className="lg:sticky lg:top-24 lg:self-start">
          <BookingPanel event={data} scannedCode={arrive} />
          {data.member_hosted && !data.is_mine && <ReportHostedEvent id={data.id}/> }
        </div>
      </div>
    </article>
  );
}
