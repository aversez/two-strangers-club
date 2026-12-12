import {GiftWallet} from "@/components/membership/Awards"
import { MeetingBalance } from "@/components/members/Meetings";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHeader, EmptyState } from "@/components/common/controls";
import { PaymentStatusBadge } from "@/components/membership/PaymentStatusBadge";
import { Skeleton } from "@/components/ui/skeleton";
import { useMyBookings } from "@/hooks/use-events";
import { useMyPayments } from "@/hooks/use-membership";
import { useI18n } from "@/i18n";
import { formatPrice } from "@/lib/events";
export const Route = createFileRoute("/_authenticated/_app/wallet")({
  component: Wallet,
});

function Wallet() {
  const { t, locale, formatDate } = useI18n();
  const payments = useMyPayments(),
    bookings = useMyBookings(true);
  const tickets =
    bookings.data?.filter(
      (b) =>
        b.status === "confirmed" &&
        b.event_status === "published" &&
        b.ticket_code,
    ) ?? [];
  return (
    <main>
      <PageHeader title={t("nav.wallet")} subtitle={t("club.wallet_hint")} />
      <GiftWallet/><MeetingBalance />
      <h2 className="mb-4 text-2xl">{t("club.tickets")}</h2>
      {bookings.isPending ? (
        <Skeleton className="h-24" />
      ) : bookings.isError ? (
        <EmptyState title={t("common.error")} />
      ) : tickets.length ? (
        <ul className="grid gap-3 sm:grid-cols-2">
          {tickets.map((b) => (
            <li key={b.booking_id}>
              <Link
                className="block rounded-2xl border p-5 hover:border-champagne"
                to="/experiences/$eventId"
                params={{ eventId: b.event_id }}
              >
                <strong>{b.title}</strong>
                <p>
                  {b.city} · {formatDate(b.starts_at)}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <Link className="underline" to="/experiences">
          {t("nav.experiences")}
        </Link>
      )}
      <h2 className="mb-4 mt-8 text-2xl">{t("pay.mine_title")}</h2>
      {payments.isPending ? (
        <Skeleton className="h-24" />
      ) : payments.isError ? (
        <EmptyState title={t("common.error")} />
      ) : payments.data?.length ? (
        <ul className="divide-y rounded-2xl border px-5">
          {payments.data.map((p) => (
            <li
              key={p.id}
              className="flex flex-wrap items-center justify-between gap-3 py-4"
            >
              <div>
                {p.description}
                <p className="text-sm text-muted-foreground">
                  {formatDate(p.created_at)}
                </p>
              </div>
              <div className="text-right">
                {formatPrice(p.amount_cents, locale)}
                <PaymentStatusBadge status={p.status} />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title={t("club.no_payments")} />
      )}
    </main>
  );
}
