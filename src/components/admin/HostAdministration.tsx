import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { unwrap } from "@/lib/errors";
import { useI18n } from "@/i18n";
import { Button } from "@/components/ui/button";

export function HostAdministration() {
  const { t } = useI18n();
  const cache = useQueryClient();
  const terms = useQuery({
    queryKey: ["host", "terms"],
    queryFn: async () =>
      unwrap(await supabase.rpc("host_terms")) as {
        commission_bps: number | null;
      },
  });
  const rows = useQuery({
    queryKey: ["admin", "hosted"],
    queryFn: async () => unwrap(await supabase.rpc("admin_member_events")),
  });
  const [message, setMessage] = useState("");
  const save = useMutation({
    mutationFn: async (
      fn: () => PromiseLike<{ error: { message: string } | null }>,
    ) => {
      const r = await fn();
      if (r.error) throw new Error(r.error.message);
    },
    onSuccess: async () => {
      setMessage(t("common.saved"));
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["host"] }),
        cache.invalidateQueries({ queryKey: ["admin", "hosted"] }),
        cache.invalidateQueries({ queryKey: ["events"] }),
      ]);
    },
  });
  return (
    <section className="space-y-3 rounded-2xl border p-5">
      <h3 className="text-xl">Marketplace</h3>
      {terms.data && (
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const percent = Number(new FormData(e.currentTarget).get("rate"));
            save.mutate(() =>
              supabase.rpc("admin_set_member_event_commission", {
                _bps: Math.round(percent * 100),
              }),
            );
          }}
        >
          <label>
            {t("host.commission")} (%){" "}
            <input
              key={terms.data.commission_bps}
              name="rate"
              type="number"
              step=".01"
              min="0"
              max="100"
              required
              defaultValue={(terms.data.commission_bps ?? 0) / 100}
              className="w-20 rounded border p-1"
            />
          </label>
          <Button disabled={save.isPending}>{t("common.save")}</Button>
        </form>
      )}
      {rows.data?.map((row) => (
        <form
          key={row.id}
          className="space-y-2 border-t pt-2"
          onSubmit={(e) => {
            e.preventDefault();
            const reason = String(new FormData(e.currentTarget).get("reason"));
            save.mutate(() =>
              supabase.rpc("admin_moderate_event", {
                _event_id: row.id,
                _action:
                  row.moderation_state === "removed" ? "restore" : "remove",
                _reason: reason,
              }),
            );
          }}
        >
          <p>
            {row.title} · {row.host_name} · {row.city} · {row.status} ·{" "}
            {t("admin.stat_reports")}: {row.open_reports}
          </p>
          <input
            required
            name="reason"
            minLength={5}
            aria-label={t("member.report_reason")}
            placeholder={t("member.report_reason")}
            className="rounded border p-2"
          />
          <Button disabled={save.isPending} variant="outline">
            {t(
              row.moderation_state === "removed"
                ? "admin.restore_content"
                : "admin.remove_content",
            )}
          </Button>
        </form>
      ))}
      {rows.error || save.error || terms.error ? (
        <p role="alert">{t("common.error")}</p>
      ) : (
        <p role="status">{message}</p>
      )}
    </section>
  );
}
