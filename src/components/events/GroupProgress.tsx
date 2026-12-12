import { useI18n } from "@/i18n";
import type { EventSummary } from "@/domain/events";
export function GroupProgress({
  event,
}: {
  event: Pick<
    EventSummary,
    | "capacity"
    | "seats_taken"
    | "registration_deadline"
    | "summary"
    | "status"
    | "price_cents"
  >;
}) {
  const { t } = useI18n();
  const pct = Number(event.summary?.match(/^Club · (\d+)%/)?.[1]);
  if (!pct || event.status !== "published" || event.price_cents !== 0)
    return null;
  const minimum = Math.ceil((event.capacity * pct) / 100);
  const closed =
    event.registration_deadline &&
    Date.parse(event.registration_deadline) <= Date.now();
  return (
    <div className="my-3 space-y-1 text-xs">
      <p>
        {event.seats_taken}/{event.capacity} · {t("club.min")} {minimum} ({pct}
        %)
      </p>
      <progress
        className="w-full accent-champagne"
        value={event.seats_taken}
        max={event.capacity}
        aria-label={t("club.orders")}
      />
      <p>
        {t(
          event.seats_taken >= minimum
            ? "club.ready"
            : closed
              ? "club.adjust"
              : "club.forming",
        )}
      </p>
    </div>
  );
}
