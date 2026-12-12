import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { liveDraft } from "@/lib/contest.functions";
import { leaderboard } from "@/lib/live-contest";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n";
type Draft = NonNullable<Awaited<ReturnType<typeof liveDraft>>>;
function Editor({ initial }: { initial: Draft | null }) {
  const { t } = useI18n();
  const [d, set] = useState<Draft>(
    initial ?? {
      start: "",
      platform: "",
      minutes: 60,
      days: 30,
      prizes: ["Black", "Premium", "Plus"],
    },
  );
  const [raw, edit] = useState("");
  const save = useMutation({
    mutationFn: () => liveDraft({ data: { save: d } }),
  });
  const start = Date.parse(d.start);
  const local = d.start
    ? new Date(start - new Date(start).getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16)
    : "";
  const lines = raw.split("\n").filter((x) => x.trim());
  const entries = lines.map((line) => {
    const [id = "", handle = "", time = "", score = ""] = line.split(";");
    return { id, handle, at: Date.parse(time), score: Number(score) };
  });
  const board = leaderboard(entries, start, d.minutes);
  return (
    <form
      className="space-y-4 pt-4 text-sm"
      onChange={() => save.reset()}
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <p>{t("live.note")}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label>
          {t("live.platform")}
          <Input
            required
            minLength={2}
            maxLength={60}
            value={d.platform}
            onChange={(e) => set({ ...d, platform: e.target.value })}
          />
        </label>
        <label>
          {t("live.start")}
          <Input
            type="datetime-local"
            required
            value={local}
            onChange={(e) =>
              set({
                ...d,
                start: e.target.value
                  ? new Date(e.target.value).toISOString()
                  : "",
              })
            }
          />
        </label>
        <label>
          {t("live.minutes")}
          <Input
            type="number"
            min={1}
            max={240}
            required
            value={d.minutes}
            onChange={(e) => set({ ...d, minutes: Number(e.target.value) })}
          />
        </label>
        <label>
          {t("live.days")}
          <Input
            type="number"
            min={1}
            max={365}
            required
            value={d.days}
            onChange={(e) => set({ ...d, days: Number(e.target.value) })}
          />
        </label>
      </div>
      <div className="flex flex-wrap gap-3">
        <select
          aria-label={t("live.places")}
          className="rounded-lg bg-background p-2"
          value={d.prizes.length}
          onChange={(e) =>
            set({
              ...d,
              prizes:
                e.target.value === "1"
                  ? [d.prizes[0]!]
                  : [d.prizes[0]!, "Premium", "Plus"],
            })
          }
        >
          <option value="1">Top 1</option>
          <option value="3">Top 3</option>
        </select>
        {d.prizes.map((prize, i) => (
          <label key={i}>
            #{i + 1}{" "}
            <select
              className="rounded-lg bg-background p-2"
              value={prize}
              onChange={(e) => {
                const prizes = d.prizes.slice();
                prizes[i] = e.target.value as typeof prize;
                set({ ...d, prizes });
              }}
            >
              {["Plus", "Premium", "Black"].map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <Button disabled={save.isPending}>{t("common.save")}</Button>{" "}
      {save.isSuccess
        ? t("common.saved")
        : save.isError
          ? t("common.error")
          : ""}
      <p>{t("live.format")}</p>
      <textarea
        className="w-full rounded-xl border p-3"
        aria-label={t("live.format")}
        rows={4}
        maxLength={64000}
        value={raw}
        onChange={(e) => edit(e.target.value)}
      />
      {board.slice(0, d.prizes.length).map((r, i) => (
        <p key={r.handle}>
          #{i + 1} @{r.handle} · {r.score} ·{" "}
          {r.tied ? t("live.tie") : d.prizes[i]}
        </p>
      ))}
      {lines.length > 0 && board.length === 0 && <p>{t("live.none")}</p>}
    </form>
  );
}
export function LiveContest() {
  const { t } = useI18n();
  const q = useQuery({
    queryKey: ["contest-draft"],
    queryFn: () => liveDraft({ data: {} }),
  });
  return (
    <details className="rounded-2xl border p-5">
      <summary className="cursor-pointer">{t("live.title")}</summary>
      {q.isSuccess ? (
        <Editor initial={q.data} />
      ) : q.isError ? (
        t("common.error")
      ) : (
        "…"
      )}
    </details>
  );
}
