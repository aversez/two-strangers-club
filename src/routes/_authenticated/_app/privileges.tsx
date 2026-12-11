import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHeader, EmptyState } from "@/components/common/controls";
import { ConciergePanel } from "@/components/membership/ConciergePanel";
import { Skeleton } from "@/components/ui/skeleton";
import { useSettings } from "@/hooks/use-club";
import { useMyEntitlements, useMyMembership } from "@/hooks/use-membership";
import { useI18n } from "@/i18n";
import { rightState } from "@/lib/membership";
export const Route = createFileRoute("/_authenticated/_app/privileges")({
  component: Privileges,
});

function Privileges() {
  const { t } = useI18n();
  const rights = useMyEntitlements(),
    membership = useMyMembership(),
    settings = useSettings();
  const active = (rights.data ?? []).filter(
    (key) =>
      rightState(key, {
        discoveryBaseLimit: settings.data?.discoveryBaseLimit ?? 0,
      }) === "working",
  );
  return (
    <main>
      <PageHeader
        title={t("nav.privileges")}
        subtitle={membership.data?.name ?? ""}
      />
      {rights.isPending || membership.isPending || settings.isPending ? (
        <Skeleton className="h-32" />
      ) : rights.isError || settings.isError || membership.isError ? (
        <EmptyState title={t("common.error")} />
      ) : (
        <>
          {active.length ? (
            <ul className="grid gap-3 sm:grid-cols-2">
              {active.map((key) => (
                <li key={key} className="rounded-2xl border bg-card p-5">
                  <Link
                    className="hover:underline"
                    to={
                      key.startsWith("events.")
                        ? "/experiences"
                        : key === "concierge.requests"
                          ? "/membership"
                          : "/discover"
                    }
                  >
                    {t(`right.${key}`)}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p>{t("club.base_access")}</p>
          )}
          {active.includes("concierge.requests") && settings.data && (
            <ConciergePanel maxOpen={settings.data.conciergeMaxOpen} />
          )}
        </>
      )}
      <Link className="mt-6 inline-block underline" to="/membership">
        {t("mem.plans_title")}
      </Link>
    </main>
  );
}
