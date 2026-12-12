import { testVenice } from "@/lib/venice.functions";
import { useMe } from "@/hooks/use-club";
import {SupporterTiers} from "@/components/events/Options"
import {PartnerDesk,CommunityPlanner,LiveRoom} from "@/components/events/Partners"
import { MeetingControls } from "./MeetingControls";
import { ProductionMonitor } from "./ProductionMonitor";
import { HostAdministration } from "./HostAdministration";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n";
import { stripeStatus } from "@/lib/stripe-status.functions";
import { infrastructure, configureSchedule } from "@/services/infrastructure";
import { ONLINE_PAYMENT_AVAILABLE } from "@/domain/membership";

export function InfrastructurePanel({ open }: { open: (tab: string) => void }) {
  const { t, formatDate } = useI18n();
  const cache = useQueryClient();
  const me = useMe();
  const venice = useMutation({ mutationFn: () => testVenice(), retry: false });
  const status = useQuery({
    queryKey: ["admin", "infrastructure"],
    queryFn: infrastructure,
  });
  const stripe = useQuery({
    queryKey: ["admin", "stripe-status"],
    queryFn: () => stripeStatus(),
    retry: false,
  });
  const save = useMutation({
    mutationFn: ({ active, minutes }: { active: boolean; minutes: number }) =>
      configureSchedule(active, minutes),
    onSuccess: () =>
      Promise.all([
        cache.invalidateQueries({ queryKey: ["admin", "infrastructure"] }),
        cache.invalidateQueries({ queryKey: ["admin", "audit"] }),
      ]),
  });
  const job = status.data?.scheduler;
  const minutes = Number(job?.schedule.match(/^\*\/(\d+)/)?.[1]) || 5;
  return (
    <section className="space-y-6">
      <PartnerDesk admin/><CommunityPlanner admin/><LiveRoom admin/><SupporterTiers/><HostAdministration />
      <MeetingControls />
      <ProductionMonitor />
      {me.isSuperAdmin && (
        <section className="space-y-2 rounded-2xl border p-4">
          <h3 className="font-semibold">Venice AI · GLM 5.2</h3>
          <Button variant="outline" disabled={venice.isPending} onClick={() => venice.mutate()}>
            {t(venice.isPending ? "common.loading" : "venice.check")}
          </Button>
          <p role="status" className="text-sm">
            {venice.isError ? t("common.error") : venice.data === "VENICE_MISSING" ? t("sc.off") : venice.data}
          </p>
        </section>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl">{t("admin.tab_infrastructure")}</h2>
        <Button
          variant="outline"
          onClick={() => {
            void status.refetch();
            void stripe.refetch();
          }}
        >
          {t("ops.refresh")}
        </Button>
      </div>
      {status.isError && <p role="alert">{t("common.error")}</p>}
      {status.isPending && <p>{t("common.loading")}</p>}
      {status.data && (
        <div className="grid gap-3 sm:grid-cols-3">
          <Button variant="outline" onClick={() => open("memberships")}>
            {t("ops.active_plans")} · {status.data.plans}
          </Button>
          <Button variant="outline" onClick={() => open("payments")}>
            {t("ops.pending")} · {status.data.payments_pending}
          </Button>
          <Button asChild variant="outline">
            <Link to="/events-desk">
              {t("ops.due")} · {status.data.locations_due}
            </Link>
          </Button>
        </div>
      )}
      <section className="space-y-3 rounded-2xl border p-5">
        <h3 className="text-xl">{t("ops.location")}</h3>
        {job ? (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <label>
                {t("ops.frequency")}{" "}
                <select
                  className="rounded border bg-card p-2"
                  value={minutes}
                  disabled={save.isPending}
                  onChange={(e) =>
                    save.mutate({
                      active: job.active,
                      minutes: Number(e.target.value),
                    })
                  }
                >
                  {[1, 5, 15].map((n) => (
                    <option key={n} value={n}>
                      {n} min
                    </option>
                  ))}
                </select>
              </label>
              <Button
                variant="outline"
                disabled={save.isPending}
                onClick={() => save.mutate({ active: !job.active, minutes })}
              >
                {t(job.active ? "ops.pause" : "ops.resume")}
              </Button>
            </div>
            <p>
              {t("ops.last_run")} ·{" "}
              {job.last_run ? formatDate(job.last_run) : "—"} ·{" "}
              {job.last_status ?? "—"}
            </p>
          </>
        ) : (
          status.isSuccess && <p>{t("ops.missing_job")}</p>
        )}
        {save.isError && <p role="alert">{t("common.error")}</p>}
      </section>
      <section className="space-y-2 rounded-2xl border p-5">
        <h3 className="text-xl">Stripe Live · Aversez UG</h3>
        <p>
          {stripe.isPending
            ? t("common.loading")
            : stripe.data
              ? t(`ops.stripe_${stripe.data.state}`)
              : t("common.error")}
        </p>
        {stripe.data && (
          <p>
            {t(
              stripe.data.signingSecret
                ? "ops.secret_present"
                : "ops.secret_missing",
            )}
          </p>
        )}
        <p>
          {t(ONLINE_PAYMENT_AVAILABLE ? "ops.checkout_on" : "ops.checkout_off")}
        </p>
        <div className="flex flex-wrap gap-4">
          <a
            className="underline"
            href="https://dashboard.stripe.com/"
            target="_blank"
            rel="noreferrer"
          >
            Stripe Dashboard
          </a>
          <a
            className="underline"
            href="https://lovable.dev/projects/3c96521d-9dd8-49a8-97c9-c298670c08e5"
            target="_blank"
            rel="noreferrer"
          >
            Lovable Cloud
          </a>
        </div>
      </section>
      <div className="flex flex-wrap gap-2">
        {(
          [
            "members",
            "verification",
            "memberships",
            "payments",
            "concierge",
            "reports",
            "settings",
            "audit",
          ] as const
        ).map((tab) => (
          <Button variant="outline" key={tab} onClick={() => open(tab)}>
            {t(`admin.tab_${tab}`)}
          </Button>
        ))}
        <Button asChild variant="outline">
          <Link to="/events-desk">{t("nav.events_desk")}</Link>
        </Button>
      </div>
    </section>
  );
}
