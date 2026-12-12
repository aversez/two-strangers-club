import { useMyConciergeRequests } from "@/hooks/use-membership";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  eventOptions,
  donorSettings,
} from "@/lib/experience-options.functions";
import {
  contributionTier,
  levels,
  transport,
  venues,
  filters,
  setup,
} from "@/lib/experience-options";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/i18n";
import { useMe } from "@/hooks/use-club";
import { EVENT_CATEGORIES } from "@/domain/events";
const css = "min-w-0 w-full rounded-lg border bg-background p-2 text-sm";
export function useOptions(ids: string[]) {
  const me = useMe();
  return useQuery({
    queryKey: ["logistics", me.userId, ids],
    queryFn: () => eventOptions({ data: { type: "list", ids } }),
    enabled: me.status === "approved" && ids.length > 0,
    staleTime: 60000,
  });
}
export function SearchOptions({
  value,
  set,
}: {
  value: typeof filters;
  set: (v: typeof filters) => void;
}) {
  const { t, opt } = useI18n();
  return (
    <div className="mb-5 grid grid-cols-2 gap-3 rounded-2xl border p-4 text-sm sm:grid-cols-4">
      <Input
        type="search"
        value={value.area}
        placeholder={t("biz.city")}
        aria-label={t("biz.city")}
        onChange={(e) => set({ ...value, area: e.target.value })}
      />
      <select
        className={css}
        value={value.category}
        aria-label={t("trip.category")}
        onChange={(e) => set({ ...value, category: e.target.value })}
      >
        <option value="">{t("trip.category")}</option>
        {EVENT_CATEGORIES.map((k) => (
          <option key={k} value={k}>
            {opt("event_category", k)}
          </option>
        ))}
      </select>
      {(["venue", "level", "transport"] as const).map((field) => (
        <select
          className={css}
          key={field}
          value={value[field]}
          aria-label={t(`trip.${field}`)}
          onChange={(e) => set({ ...value, [field]: e.target.value })}
        >
          <option value="">{t(`trip.${field}`)}</option>
          {(field === "venue"
            ? venues
            : field === "level"
              ? levels
              : transport
          ).map((k) => (
            <option value={k} key={k}>
              {t(`trip.${k}`)}
            </option>
          ))}
        </select>
      ))}
      <Input
        type="number"
        min={0}
        step="0.01"
        value={value.max}
        placeholder={t("trip.max")}
        aria-label={t("trip.max")}
        onChange={(e) => set({ ...value, max: e.target.value })}
      />
      <label className="self-center">
        <input
          type="checkbox"
          checked={value.private}
          onChange={(e) => set({ ...value, private: e.target.checked })}
        />{" "}
        {t("trip.private")}
      </label>
      <Button variant="outline" onClick={() => set(filters)}>
        {t("trip.reset")}
      </Button>
    </div>
  );
}
export function OptionEditor({ id }: { id: string }) {
  const { t } = useI18n(),
    qc = useQueryClient(),
    q = useOptions([id]),
    v = q.data?.[0]?.config;
  const save = useMutation({
    mutationFn: (f: FormData) =>
      eventOptions({
        data: {
          type: "save",
          id,
          config: setup.parse({
            level: f.get("level"),
            venue: f.get("venue"),
            transport: f.getAll("transport"),
            estimate: Math.round(Number(f.get("estimate")) * 100),
            private: f.has("private"),
          }),
        },
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["logistics"] }),
  });
  return (
    <details className="my-2 whitespace-normal text-sm">
      <summary className="cursor-pointer text-champagne">
        {t("trip.configure")}
      </summary>
      {q.isSuccess && (
        <form
          className="grid min-w-56 gap-2 rounded-xl border p-3"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate(new FormData(e.currentTarget));
          }}
        >
          <label>
            {t("trip.level")}
            <select className={css} name="level" defaultValue={v?.level}>
              {levels.map((k) => (
                <option key={k} value={k}>
                  {t(`trip.${k}`)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("trip.venue")}
            <select className={css} name="venue" defaultValue={v?.venue}>
              {venues.map((k) => (
                <option key={k} value={k}>
                  {t(`trip.${k}`)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("trip.estimate")}
            <Input
              type="number"
              name="estimate"
              min={0}
              max={1000000}
              step="0.01"
              defaultValue={v?.estimate ? v.estimate / 100 : ""}
            />
          </label>
          <label>
            <input type="checkbox" name="private" defaultChecked={v?.private} />{" "}
            {t("trip.private")}
          </label>
          <p>{t("trip.explain")}</p>
          {transport.map((k) => (
            <label key={k}>
              <input
                type="checkbox"
                name="transport"
                value={k}
                defaultChecked={v ? v.transport.includes(k) : k === "self"}
              />{" "}
              {t(`trip.${k}`)}
            </label>
          ))}
          <Button disabled={save.isPending}>{t("common.save")}</Button>
        </form>
      )}
      {q.isError || save.isError
        ? t("common.error")
        : save.isSuccess
          ? t("common.saved")
          : null}
    </details>
  );
}
export function Logistics({ id }: { id: string }) {
  const { t } = useI18n(),
    q = useOptions([id]),
    v = q.data?.[0]?.config;
  const inquiries = useMyConciergeRequests(!!v);
  const quote = useMutation({
    onSuccess: () => inquiries.refetch(),
    mutationFn: (f: FormData) =>
      eventOptions({
        data: {
          type: "quote",
          id,
          origin: String(f.get("origin")),
          mode: f.get("mode") as (typeof transport)[number],
          people: Number(f.get("people")),
        },
      }),
  });
  if (!v) return null;
  return (
    <section className="space-y-2 rounded-2xl border p-4 text-sm">
      <strong>
        {t(`trip.${v.level}`)} · {t(`trip.${v.venue}`)}{" "}
        {v.private && " · " + t("trip.private")}
      </strong>
      {v.estimate > 0 && (
        <p>
          {t("trip.estimate")} · {(v.estimate / 100).toFixed(2)}
        </p>
      )}
      <p>{v.transport.map((k) => t(`trip.${k}`)).join(" · ")}</p>
      {inquiries.data
        ?.filter(
          (r) => r.subject.startsWith("Travel · ") && r.subject.endsWith(id),
        )
        .map((r) => (
          <div key={r.id} className="space-y-1 rounded-xl border p-3">
            <strong>{t(`concierge.status.${r.status}`)}</strong>
            <p>{r.details}</p>
            <p>{r.staff_reply}</p>
          </div>
        ))}
      {v.transport.some((k) => k !== "self") && (
        <details>
          <summary className="cursor-pointer">{t("trip.quote")}</summary>
          <form
            className="grid gap-2 pt-2"
            onSubmit={(e) => {
              e.preventDefault();
              quote.mutate(new FormData(e.currentTarget));
            }}
          >
            <p>{t("trip.note")}</p>
            <select
              name="mode"
              className={css}
              aria-label={t("trip.transport")}
            >
              {v.transport
                .filter((k) => k !== "self")
                .map((k) => (
                  <option key={k} value={k}>
                    {t(`trip.${k}`)}
                  </option>
                ))}
            </select>
            <Input
              name="origin"
              required
              minLength={2}
              maxLength={80}
              aria-label={t("trip.origin")}
              placeholder={t("trip.origin")}
            />
            <label>
              {t("trip.pax")}
              <Input
                name="people"
                type="number"
                required
                min={1}
                max={100}
                defaultValue={1}
              />
            </label>
            <Button disabled={quote.isPending}>{t("trip.quote")}</Button>
            {quote.isError
              ? t("common.error")
              : quote.isSuccess
                ? t("common.saved")
                : null}
          </form>
        </details>
      )}
    </section>
  );
}
export function SupporterTiers() {
  const { t } = useI18n(),
    me = useMe();
  const query = useQuery({
    queryKey: ["admin", "support-levels"],
    queryFn: () => donorSettings({ data: {} }),
    enabled: me.isSuperAdmin,
  });
  const save = useMutation({
    mutationFn: (f: FormData) =>
      donorSettings({
        data: {
          save: {
            first: Number(f.get("first")),
            second: Number(f.get("second")),
          },
        },
      }),
    onSuccess: () => query.refetch(),
  });
  const [amount, change] = useState(0);
  const [alias, setAlias] = useState("");
  if (!me.isSuperAdmin) return null;
  return (
    <details className="space-y-3 rounded-xl border p-5 text-sm">
      <summary>{t("trip.support")}</summary>
      <p>{t("trip.rules")}</p>
      <select
        className={css}
        value={alias}
        aria-label={t("trip.support")}
        onChange={(e) => setAlias(e.target.value)}
      >
        <option value="">{t("trip.tier")}</option>
        <option>Sugar Mommy</option>
        <option>Sugar Daddy</option>
      </select>
      {query.isSuccess && (
        <form
          className="grid gap-3 sm:grid-cols-3"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate(new FormData(e.currentTarget));
          }}
        >
          {(["first", "second"] as const).map((k, i) => (
            <label key={k}>
              {t("trip.threshold")} {i + 1} (€)
              <Input
                required
                type="number"
                name={k}
                min={1}
                max={10000000}
                defaultValue={query.data?.[k]}
              />
            </label>
          ))}
          <Button disabled={save.isPending}>{t("common.save")}</Button>
        </form>
      )}
      {query.data && (
        <label>
          {t("trip.test")}
          <Input
            type="number"
            min={0}
            value={amount}
            onChange={(e) => change(Number(e.target.value))}
          />
          {t("trip.tier")}{" "}
          {contributionTier(Math.round(amount * 100), query.data)}{" "}
          {amount >= query.data.first && alias}
        </label>
      )}
      {save.isError
        ? t("common.error")
        : save.isSuccess
          ? t("common.saved")
          : null}
    </details>
  );
}
