import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useMe } from "@/hooks/use-club";
import { useMyMembership } from "@/hooks/use-membership";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/i18n";
import { helpdesk, moderateInline, ownerAccess } from "@/lib/team.functions";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { APP_ROLES } from "@/domain/catalog";
export function HelpDesk({ team = false }: { team?: boolean }) {
  const me = useMe(),
    { t, locale } = useI18n(),
    qc = useQueryClient();
  const key = ["helpdesk", me.userId, team];
  const tickets = useQuery({
    queryKey: key,
    queryFn: () => helpdesk({ data: { type: team ? "queue" : "mine" } }),
    refetchInterval: 30000,
    gcTime: 0,
    retry: false,
    enabled: me.status === "approved",
  });
  const send = useMutation({
    mutationFn: (data: NonNullable<Parameters<typeof helpdesk>[0]>["data"]) =>
      helpdesk({ data }),
    onSuccess: (rows) => {
      qc.setQueryData(key, rows);
      toast.success(t("common.saved"));
    },
  });
  if (me.status !== "approved") return null;
  return (
    <section className="space-y-3 rounded-2xl border bg-card p-5">
      <h2 className="text-xl">{t("admin.tab_support")}</h2>
      <p className="text-sm text-muted-foreground">
        {t(team ? "team.scope" : "team.hint")}
      </p>
      {!team && (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            send.mutate(
              {
                type: "submit",
                message: String(new FormData(form).get("message")),
              },
              { onSuccess: () => form.reset() },
            );
          }}
        >
          <textarea
            name="message"
            aria-label={t("admin.tab_support")}
            required
            minLength={10}
            maxLength={1400}
            className="w-full rounded-xl border p-3"
          />
          <Button disabled={send.isPending}>{t("common.send")}</Button>
        </form>
      )}
      {(tickets.isError || send.isError) && (
        <p role="alert">{t("common.error")}</p>
      )}
      {team && tickets.isSuccess && !tickets.data.length && (
        <p>{t("team.empty")}</p>
      )}
      {!tickets.isError &&
        tickets.data?.map((r) => (
          <article key={r.id} className="space-y-2 break-words border-t pt-3">
            <small>
              #{r.id.slice(0, 8)} ·{" "}
              {new Date(r.created_at).toLocaleString(locale)} ·{" "}
              {t(("concierge.status." + r.status) as "concierge.status.open")}
            </small>
            <p>{r.details}</p>
            <p>{r.staff_reply}</p>
            {team && (
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  send.mutate({
                    type: "respond",
                    id: r.id,
                    reply: String(new FormData(e.currentTarget).get("reply")),
                  });
                }}
              >
                <Input
                  name="reply"
                  required
                  minLength={2}
                  maxLength={1400}
                  aria-label={t("biz.reply")}
                />
                <Button disabled={send.isPending}>{t("common.send")}</Button>
              </form>
            )}
          </article>
        ))}
    </section>
  );
}
export function InlineAction({
  kind,
  id,
}: {
  kind: "post" | "comment";
  id: string;
}) {
  const me = useMe(),
    { t } = useI18n(),
    qc = useQueryClient();
  const action = useMutation({
    mutationFn: (reason: string) =>
      moderateInline({ data: { id, kind, reason } }),
    onSuccess: () => {
      for (const key of ["feed", "comments", "admin"])
        void qc.invalidateQueries({ queryKey: [key] });
      toast.success(t("common.saved"));
    },
    onError: () => toast.error(t("common.error")),
  });
  if (!me.isModerator) return null;
  return (
    <button
      type="button"
      className="text-xs underline"
      disabled={action.isPending}
      onClick={() => {
        const reason = window.prompt(t("team.reason"))?.trim();
        if (reason && reason.length >= 5 && reason.length <= 300)
          action.mutate(reason);
      }}
    >
      {t("admin.remove_content")}
    </button>
  );
}
export function TeamAccess() {
  const { t, opt } = useI18n(),
    me = useMe(),
    membership = useMyMembership(),
    qc = useQueryClient();
  const activate = useMutation({
    mutationFn: () => ownerAccess(),
    onSuccess: async () => {
      await qc.invalidateQueries();
      toast.success(t("common.saved"));
    },
    onError: () => toast.error(t("common.error")),
  });
  return (
    <section className="space-y-3 rounded-2xl border p-5">
      <h2 className="text-xl">
        {t("team.access")} · {me.profile.display_name}
      </h2>
      <p>
        {me.roles.map((r) => opt("role", r)).join(" · ")} ·{" "}
        {membership.data?.name}
      </p>
      {me.isSuperAdmin && membership.data?.tier_rank === 0 && (
        <Button disabled={activate.isPending} onClick={() => activate.mutate()}>
          {t("team.black")}
        </Button>
      )}
      <p className="text-sm">{t("team.roles")}</p>
      {APP_ROLES.map((r) => (
        <div
          key={r}
          className="grid gap-1 border-t py-2 text-sm sm:grid-cols-3"
        >
          <strong>{opt("role", r)}</strong>
          <span className="sm:col-span-2">{t(`team.${r}`)}</span>
        </div>
      ))}
      {me.isEventManager && (
        <Link className="underline" to="/events-desk">
          {t("nav.events_desk")}
        </Link>
      )}
    </section>
  );
}
