import { MeetingHistory } from "@/components/members/Meetings";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHeader, EmptyState } from "@/components/common/controls";
import { PostCard } from "@/components/community/PostCard";
import { Skeleton } from "@/components/ui/skeleton";
import { useMe } from "@/hooks/use-club";
import { useMyBookings } from "@/hooks/use-events";
import { useFeed } from "@/hooks/use-social";
import { useI18n } from "@/i18n";
export const Route = createFileRoute("/_authenticated/_app/memories")({
  component: Memories,
});

function Memories() {
  const { t, formatDate } = useI18n();
  const approved = useMe().status === "approved";
  const bookings = useMyBookings(approved);
  const feed = useFeed(
    { communityId: null, saved: true, following: false },
    approved,
  );
  const visits =
    bookings.data?.filter(
      (item) => item.checked_in_at && item.status === "confirmed",
    ) ?? [];
  return (
    <main>
      <PageHeader
        title={t("nav.memories")}
        subtitle={t("club.memories_hint")}
      />
      {approved && (
        <>
          <MeetingHistory />
          <h2 className="mb-3 text-2xl">{t("club.visited")}</h2>
          {bookings.isPending ? (
            <Skeleton className="h-24" />
          ) : bookings.isError ? (
            <EmptyState title={t("common.error")} />
          ) : visits.length ? (
            <ul className="divide-y rounded-2xl border px-5">
              {visits.map((v) => (
                <li key={v.booking_id}>
                  <Link
                    className="block py-4 hover:underline"
                    to="/experiences/$eventId"
                    params={{ eventId: v.event_id }}
                  >
                    {v.title} · {v.city} · {formatDate(v.starts_at)}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title={t("club.no_visits")} />
          )}
          <h2 className="mb-3 mt-8 text-2xl">{t("community.filter_saved")}</h2>
          {feed.isPending ? (
            <Skeleton className="h-24" />
          ) : feed.isError ? (
            <EmptyState title={t("common.error")} />
          ) : feed.data?.length ? (
            <div className="grid max-w-3xl gap-5">
              {feed.data.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  spaceName={post.community_name}
                />
              ))}
            </div>
          ) : (
            <Link className="underline" to="/community">
              {t("nav.community")}
            </Link>
          )}
        </>
      )}
      {!approved && (
        <Link className="underline" to="/profile">
          {t("nav.profile")}
        </Link>
      )}
    </main>
  );
}
