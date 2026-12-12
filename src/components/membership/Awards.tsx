import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useMe } from "@/hooks/use-club";
import { usePlans, useAdminMemberships } from "@/hooks/use-membership";
import { awards } from "@/lib/gifts.functions";
import type { AdminMember } from "@/domain/types";
import { useI18n } from "@/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
export function GiftWallet() {
  const { t } = useI18n(),
    me = useMe();
  const gifts = useQuery({
    queryKey: ["membership", "gifts", me.entityId],
    queryFn: () => awards({ data: { type: "wallet" } }),
    refetchInterval: 30000,
  });
  return (
    <>
      {gifts.data?.map((g) => (
        <article
          key={g.id}
          className="mb-4 space-y-2 rounded-2xl border border-champagne p-5"
        >
          <strong>
            {t("gift.title")} · {g.name} · {g.days} {t("gift.days")}
          </strong>
          <p>{t("gift.wait")}</p>
        </article>
      ))}
    </>
  );
}
export function AwardDesk({ members }: { members: AdminMember[] }) {
  const { t } = useI18n(),
    me = useMe(),
    qc = useQueryClient(),
    plans = usePlans(),
    active = useAdminMemberships(true);
  const gifts = useQuery({
    queryKey: ["admin", "awards"],
    queryFn: () => awards({ data: { type: "list" } }),
  });
  const action = useMutation({
    mutationFn: (data: NonNullable<Parameters<typeof awards>[0]>["data"]) =>
      awards({ data }),
    onSuccess: (rows) => {
      qc.setQueryData(["admin", "awards"], rows);
      void qc.invalidateQueries({ queryKey: ["membership"] });
    },
  });
  return (
    <details className="space-y-3 rounded-2xl border p-5 text-sm">
      <summary className="cursor-pointer text-lg">
        {t("gift.title")} · {gifts.data?.length ?? 0}
      </summary>
      <p>{t("gift.note")}</p>
      <form
        className="grid gap-3 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget),
            owner = String(f.get("owner")),
            member = members.find((m) => m.id === owner),
            plan = plans.data?.find(
              (p) =>
                p.audience === member?.account_type &&
                p.tier_rank === Number(f.get("tier")) &&
                p.is_active,
            );
          if (plan)
            action.mutate({
              type: "issue",
              owner,
              plan: plan.id,
              days: Number(f.get("days")),
            });
        }}
      >
        <select
          name="owner"
          className="rounded border bg-background p-2"
          required
          aria-label={t("admin.col_member")}
          defaultValue=""
        >
          <option value="" disabled>
            {t("admin.col_member")}
          </option>
          {members
            .filter(
              (m) =>
                !m.is_demo &&
                m.status === "approved" &&
                m.id !== me.entityId &&
                m.id !== me.userId,
            )
            .map((m) => (
              <option key={m.id} value={m.id}>
                {m.display_name} · {m.email}
              </option>
            ))}
        </select>
        <select
          name="tier"
          aria-label={t("madm.grant_plan")}
          className="rounded border bg-background p-2"
        >
          {plans.data
            ?.filter(
              (p) =>
                p.audience === "individual" && p.tier_rank > 0 && p.is_active,
            )
            .map((p) => (
              <option value={p.tier_rank} key={p.id}>
                {p.name}
              </option>
            ))}
        </select>
        <label>
          {t("gift.days")}
          <Input
            type="number"
            defaultValue={30}
            name="days"
            required
            min={1}
            max={365}
          />
        </label>
        <Button disabled={action.isPending || !plans.data}>
          {t("gift.issue")}
        </Button>
      </form>
      {gifts.data?.map((g) => (
        <div
          key={g.id}
          className="flex flex-wrap items-center gap-3 border-t py-2"
        >
          {members.find((m) => m.id === g.owner)?.display_name} · {g.name} ·{" "}
          {g.days} {t("gift.days")}
          <Button
            variant="outline"
            disabled={
              !active.data ||
              active.data.some((s) => s.profile_id === g.owner) ||
              action.isPending ||
              g.state !== "waiting"
            }
            onClick={() =>
              action.mutate({ type: "activate", id: g.id, owner: g.owner })
            }
          >
            {g.state === "waiting" ? t("gift.activate") : t("gift.review")}
          </Button>
        </div>
      ))}
      {(action.isError || gifts.isError) && (
        <p role="alert">{t("gift.error")}</p>
      )}
      {action.isSuccess && <p role="status">{t("common.saved")}</p>}
    </details>
  );
}
