import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/i18n";
import { eventDateTime } from "@/lib/events";
import {
  saveStars,
  saveVisibility,
  travelOptions,
  type GuestMode,
  type TravelOptions,
} from "@/services/travel";

function useOptions(id: string) {
  return useQuery({
    queryKey: ["events", "travel", id],
    queryFn: () => travelOptions(id),
  });
}

export function StarsEditor({ id }: { id: string }) {
  const { t } = useI18n(),
    options = useOptions(id),
    cache = useQueryClient();
  const update = useMutation({
    mutationFn: (stars: number | null) => saveStars(id, stars),
    onSuccess: () => cache.invalidateQueries({ queryKey: ["events"] }),
  });
  if (!options.data)
    return <p>{t(options.isError ? "common.error" : "common.loading")}</p>;
  return (
    <label className="grid gap-2">
      {t("travel.stars")}
      <select
        className="rounded-xl border bg-card p-2"
        disabled={update.isPending}
        value={options.data.stars ?? ""}
        onChange={(e) =>
          update.mutate(e.target.value ? Number(e.target.value) : null)
        }
      >
        <option value="">{t("travel.no_hotel")}</option>
        {[3, 4, 5].map((n) => (
          <option key={n} value={n}>
            {n} ★
          </option>
        ))}
      </select>
      {update.isError && t("common.error")}
    </label>
  );
}

function Visibility({
  booking,
  options,
}: {
  booking: string;
  options: TravelOptions;
}) {
  const { t } = useI18n(),
    cache = useQueryClient();
  const [mode, setMode] = useState(options.mode),
    [nick, setNick] = useState(options.nickname ?? "");
  const save = useMutation({
    mutationFn: () => saveVisibility(booking, mode, nick),
    onSuccess: () => cache.invalidateQueries({ queryKey: ["events"] }),
  });
  return (
    <form
      className="mt-4 flex flex-wrap items-end gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <label className="grid gap-1">
        {t("travel.visibility")}
        <select
          className="rounded-xl border bg-card p-2"
          value={mode}
          onChange={(e) => {
            save.reset();
            setMode(e.target.value as GuestMode);
          }}
        >
          {(["hidden", "nickname", "profile"] as const).map((v) => (
            <option key={v} value={v}>
              {t(`travel.${v}`)}
            </option>
          ))}
        </select>
      </label>
      {mode === "nickname" && (
        <Input
          className="max-w-56"
          aria-label={t("travel.nickname")}
          value={nick}
          minLength={2}
          maxLength={32}
          required
          onChange={(e) => {
            save.reset();
            setNick(e.target.value);
          }}
        />
      )}
      <Button
        disabled={
          save.isPending || (mode === "nickname" && nick.trim().length < 2)
        }
      >
        {t("common.save")}
      </Button>
      <p role="status">
        {save.isError
          ? t("common.error")
          : save.isSuccess
            ? t("common.saved")
            : ""}
      </p>
    </form>
  );
}

export function TravelDetails({
  id,
  starts,
  booking,
}: {
  id: string;
  starts: string;
  booking: string | null;
}) {
  const { t, locale } = useI18n(),
    query = useOptions(id),
    opt = query.data;
  if (!opt)
    return <p>{t(query.isError ? "common.error" : "common.loading")}</p>;
  return (
    <section className="space-y-3 rounded-3xl border bg-card p-6">
      <h2 className="text-2xl">
        {t("travel.confirmed", { count: opt.count })}
      </h2>
      {opt.stars && (
        <p>
          {t("travel.stars")} · {opt.stars} ★
        </p>
      )}
      {opt.delayed && (
        <p>
          {t("travel.reveal", {
            date: eventDateTime(
              new Date(Date.parse(starts) - 168 * 3600000).toISOString(),
              locale,
            ),
          })}
        </p>
      )}
      <ul className="flex flex-wrap gap-2">
        {opt.people.map((person, i) => (
          <li className="rounded-full border px-3 py-1" key={person.id ?? i}>
            {person.id ? (
              <Link
                className="underline"
                to="/members/$memberId"
                params={{ memberId: person.id }}
              >
                {person.name}
              </Link>
            ) : (
              person.name
            )}
          </li>
        ))}
      </ul>
      {booking && <Visibility key={booking} booking={booking} options={opt} />}
    </section>
  );
}
