import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useI18n } from "@/i18n";
import { useMe } from "@/hooks/use-club";
import { useMyMembership, usePlans } from "@/hooks/use-membership";
import { trialAdmin, trialOffer } from "@/lib/trials.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { localized } from "@/lib/membership";
import { toast } from "sonner";
export function TrialSettings() {
  const { t } = useI18n();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["trial-admin"],
    queryFn: () => trialAdmin({ data: {} }),
  });
  const save = useMutation({
    mutationFn: trialAdmin,
    onSuccess: (r) => {
      qc.setQueryData(["trial-admin"], r);
      void qc.invalidateQueries({ queryKey: ["trial"] });
      toast.success(t("common.saved"));
    },
  });
  return (
    <details className="mb-5 rounded-2xl border p-4">
      <summary className="cursor-pointer font-semibold">
        {t("walk.promo")}
      </summary>
      {q.data && (
        <form
          key={JSON.stringify(q.data.settings)}
          className="mt-4 grid gap-3 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            save.mutate({
              data: {
                save: {
                  welcome: Number(f.get("welcome")),
                  upgrade: Number(f.get("upgrade")),
                },
              },
            });
          }}
        >
          <p className="text-sm sm:col-span-2">
            {t("walk.terms", { n: q.data.count })}
          </p>
          {(["welcome", "upgrade"] as const).map((item) => (
            <label key={item}>
              {t(`walk.${item}`)}
              <Input
                type="number"
                name={item}
                min={0}
                max={80}
                required
                defaultValue={q.data!.settings[item]}
              />
            </label>
          ))}
          <Button disabled={save.isPending}>{t("common.save")}</Button>
        </form>
      )}
      {(q.isError || save.isError) && <p role="alert">{t("common.error")}</p>}
    </details>
  );
}
export function TrialPanel() {
  const { t, locale } = useI18n(),
    me = useMe(),
    mine = useMyMembership(),
    plans = usePlans();
  const id = mine.data?.plan_id;
  const q = useQuery({
    queryKey: ["trial", me.entityId, id],
    queryFn: () => trialOffer({ data: {} }),
    enabled: me.status === "approved" && !!id,
  });
  const claim = useMutation({
    mutationFn: trialOffer,
    onSettled: () => {
      void q.refetch();
    },
  });
  const o = q.data;
  const price = (n: number) =>
    new Intl.NumberFormat(locale, {
      style: "currency",
      currency: "EUR",
    }).format(n / 100);
  const plan = plans.data?.find((p) => p.id === o?.plan);
  if (me.status !== "approved") return null;
  return (
    <section className="mb-5 space-y-3 rounded-3xl border border-champagne/40 bg-card p-5 text-sm">
      {q.isError && (
        <button onClick={() => q.refetch()}>
          {t("common.error")} · {t("room.retry")}
        </button>
      )}
      {o && (
        <>
          <h2 className="font-display text-2xl">
            {o.name} · −{o.percent}%
          </h2>
          <p>
            {t("walk.price", { price: price(o.price), base: price(o.base) })}
          </p>
          {plan && (
            <ul className="list-inside list-disc">
              {localized(plan.benefits, locale, [])
                .slice(0, 2)
                .map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
            </ul>
          )}
          <p>{t("walk.hold")}</p>
          {o.held ? (
            <strong className="block" role="status">
              {t("walk.held")}
            </strong>
          ) : (
            <Button
              disabled={claim.isPending}
              onClick={() =>
                claim.mutate({
                  data: {
                    claim: {
                      plan: o.plan,
                      from: o.from,
                      base: o.base,
                      price: o.price,
                      percent: o.percent,
                    },
                  },
                })
              }
            >
              {t("walk.reserve")}
            </Button>
          )}
          {claim.isError && !o.held && <p role="alert">{t("walk.stale")}</p>}
        </>
      )}
      <div className="flex flex-wrap gap-4 text-champagne">
        <Link to="/experiences">{t("walk.explore")} →</Link>
        <Link to="/journeys">{t("nav.journeys")} →</Link>
        <Link to="/wallet">{t("nav.wallet")} →</Link>
      </div>
    </section>
  );
}
