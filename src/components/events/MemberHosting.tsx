import { EVENT_CATEGORIES } from "@/domain/events";
import { HostTools } from "./HostTools";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/i18n";
import { toLocalInput } from "@/lib/events";

const db: SupabaseClient = supabase;
async function call<T>(name: string, args: Record<string, unknown> = {}) {
  const { data, error } = await db.rpc(name, args);
  if (error) throw new Error(error.message);
  return data as T;
}
type Hosted = {
  id: string;
  title: string;
  city: string;
  starts_at: string;
  capacity: number;
  category: string;
  price_cents: number;
  organizer_name: string;
  address: string | null;
  cancellation_policy: string;
  description: string;
  status: string;
  moderation_state: string;
  seats_taken: number;
};
type Terms = {
  can_host: boolean;
  max_capacity: number;
  commission_bps: number | null;
};
export function MemberHosting() {
  const { t, locale, opt } = useI18n();
  const cache = useQueryClient();
  const terms = useQuery({
    queryKey: ["host", "terms"],refetchInterval:30000,
    queryFn: () => call<Terms>("host_terms"),
  });
  const mine = useQuery({
    queryKey: ["host", "mine"],
    queryFn: () => call<Hosted[]>("my_hosted_events"),
  });
  const [editing, setEditing] = useState<Hosted | null | undefined>();
  const [amount, setAmount] = useState(0);
  const [cancelling, setCancelling] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: (args: { name: string; params: Record<string, unknown> }) =>
      call(args.name, args.params),
    onSuccess: async () => {
      setEditing(undefined);
      setCancelling(null);
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["host"] }),
        cache.invalidateQueries({ queryKey: ["events"] }),
      ]);
    },
  });
  if (!terms.data?.can_host && !mine.data?.length) return null;
  const price = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "EUR",
  });
  const bps = terms.data?.commission_bps;
  const fee =
    bps == null
      ? null
      : Math.round((Math.round(amount * 100) * bps) / 10000) / 100;
  const edit = (row: Hosted | null) => {
    setEditing(row);
    setAmount((row?.price_cents ?? 0) / 100);
    save.reset();
  };
  return (
    <section className="mb-6 space-y-3 rounded-2xl border p-4">
      <h2 className="text-xl">{t("host.title")}</h2>
      {mine.data?.map((row) => (
        <div key={row.id} className="flex flex-wrap items-center gap-3">
          <strong>{row.title}</strong>
          <span>
            {row.city} · {row.status} · {row.seats_taken}/{row.capacity}
          </span>
          {row.status !== "cancelled" && row.moderation_state !== "removed" && (
            <>
              {terms.data?.can_host && (
                <Button variant="outline" onClick={() => edit(row)}>
                  {t("desk.edit")}
                </Button>
              )}
              <Button variant="outline" onClick={() => setCancelling(row.id)}>
                {t("common.cancel")}
              </Button>
            </>
          )}
          {terms.data?.can_host &&
            row.status !== "cancelled" &&
            row.moderation_state !== "removed" && (
              <HostTools id={row.id} published={row.status === "published"} />
            )}
          {cancelling === row.id && (
            <>
              <p>{t("desk.form.cancel_warning")}</p>
              <Button
                disabled={save.isPending}
                onClick={() =>
                  save.mutate({
                    name: "host_cancel_event",
                    params: { _id: row.id },
                  })
                }
              >
                {t("common.continue")}
              </Button>
              <Button variant="outline" onClick={() => setCancelling(null)}>
                {t("common.back")}
              </Button>
            </>
          )}
        </div>
      ))}
      {terms.data?.can_host && editing === undefined && (
        <Button onClick={() => edit(null)}>{t("desk.form_new_title")}</Button>
      )}
      {terms.data?.can_host && editing !== undefined && (
        <form
          key={editing?.id ?? "new"}
          className="grid gap-3 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            const fields = Object.fromEntries(new FormData(e.currentTarget));
            save.mutate({
              name: "host_save_event",
              params: {
                _id: editing?.id ?? null,
                _data: {
                  ...editing,
                  ...fields,
                  starts_at: new Date(
                    String(fields["starts_at"]),
                  ).toISOString(),
                  price_cents: Math.round(amount * 100),
                  status: amount > 0 ? "draft" : "published",
                },
              },
            });
          }}
        >
          {(
            [
              "title",
              "organizer_name",
              "city",
              "address",
              "description",
              "cancellation_policy",
            ] as const
          ).map((field, i) => (
            <label key={field}>
              {t(
                (
                  [
                    "desk.form.title",
                    "desk.form.organizer",
                    "desk.form.city",
                    "desk.form.address",
                    "desk.form.description",
                    "desk.form.cancellation",
                  ] as const
                )[i]!,
              )}
              <Input
                required
                name={field}
                minLength={
                  field === "cancellation_policy"
                    ? 10
                    : field === "title"
                      ? 3
                      : 1
                }
                defaultValue={editing?.[field] ?? ""}
              />
            </label>
          ))}
          <label>
            {t("desk.form.category")}
            <select
              name="category"
              defaultValue={editing?.category ?? "curated_social"}
            >
              {EVENT_CATEGORIES.map((value) => (
                <option key={value} value={value}>
                  {opt("event_category", value)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("desk.form.starts")}
            <Input
              type="datetime-local"
              required
              name="starts_at"
              defaultValue={toLocalInput(editing?.starts_at ?? null)}
            />
          </label>
          <label>
            {t("desk.form.capacity")}
            <Input
              type="number"
              required
              min={2}
              max={terms.data.max_capacity}
              name="capacity"
              defaultValue={editing?.capacity ?? 2}
            />
          </label>
          <label>
            {t("desk.form.price")}
            <Input
              type="number"
              min={0}
              max={10000}
              step=".01"
              required
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
            />
          </label>
          {amount > 0 && (
            <p>
              {t("host.draft")}{" "}
              {fee !== null &&
                t("host.fee", {
                  fee: price.format(fee),
                  net: price.format(amount - fee),
                })}
            </p>
          )}
          <div className="flex gap-2">
            <Button disabled={save.isPending}>{t("common.save")}</Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditing(undefined)}
            >
              {t("common.cancel")}
            </Button>
          </div>
        </form>
      )}
      {save.error && (
        <p role="alert">
          {t("common.error")} · {save.error.message}
        </p>
      )}
    </section>
  );
}
