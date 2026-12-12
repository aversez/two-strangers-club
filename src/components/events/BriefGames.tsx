import { useState, useEffect, useRef } from "react";
import { Clapperboard, Film } from "lucide-react";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogTrigger,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/i18n";
import { GAME_MODES } from "@/domain/catalog";
import {
  approvedRounds,
  displayTime,
  presets,
  type Vote,
  type Mode,
} from "@/domain/brief";

type Round = { title: string; seconds: number; file?: File | undefined };
function blank(seconds: number): Round {
  return { title: "", seconds };
}

export function BriefGames() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [session, reset] = useState(0);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          className="mb-4 rounded-full border-champagne/50"
        >
          <Clapperboard className="size-4" />
          {t("brief.title")}
        </Button>
      </DialogTrigger>
      <DialogContent
        className="flex max-h-[92dvh] w-[96vw] max-w-xl flex-col rounded-3xl p-4 sm:p-6"
        onInteractOutside={(e) => e.preventDefault()}
      >
        <div className="pr-6">
          <DialogTitle>{t("brief.title")}</DialogTitle>
          <DialogDescription className="mt-1">
            {t("brief.info")}
          </DialogDescription>
        </div>
        {open && <Session key={session} reset={() => reset((n) => n + 1)} />}
      </DialogContent>
    </Dialog>
  );
}

// Object URLs exist only while the local player is mounted.
function Clip({
  file,
  onDuration,
  paused = false,
  sessionPlayback = false,
}: {
  file: File;
  onDuration?: (s: number) => void;
  paused?: boolean;
  sessionPlayback?: boolean;
}) {
  const { t } = useI18n();
  const video = useRef<HTMLVideoElement>(null);
  const [length, setLength] = useState(0);
  const [error, setError] = useState(false);
  useEffect(() => {
    const el = video.current!;
    setError(false);
    setLength(0);
    const url = URL.createObjectURL(file);
    el.src = url;
    return () => {
      el.pause();
      el.removeAttribute("src");
      el.load();
      URL.revokeObjectURL(url);
    };
  }, [file]);
  useEffect(() => {
    const el = video.current;
    if (!el) return;
    if (paused) el.pause();
    else if (sessionPlayback) void el.play().catch(() => { /* browser may require a direct tap; controls remain available */ });
  }, [paused, sessionPlayback, file]);
  return (
    <div className="space-y-2">
      <video
        ref={video}
        className={sessionPlayback ? "max-h-[45dvh] w-full rounded-xl bg-black object-contain" : "max-h-[24dvh] w-full rounded-xl bg-black"}
        controls={!paused}
        playsInline
        disablePictureInPicture
        disableRemotePlayback={!sessionPlayback}
        preload="metadata"
        onPlay={(e) => {
          if (paused) e.currentTarget.pause();
        }}
        onError={() => setError(true)}
        onLoadedMetadata={(e) => {
          const s = e.currentTarget.duration;
          if (Number.isFinite(s) && s > 0) setLength(Math.ceil(s));
          else setError(true);
        }}
      />
      {error ? (
        <p role="alert">{t("brief.bad")}</p>
      ) : onDuration && length > 0 && length <= 86400 ? (
        <Button variant="outline" size="sm" onClick={() => onDuration(length)}>
          {t("brief.duration")} {displayTime(length * 1000)}
        </Button>
      ) : null}
    </div>
  );
}

function Session({ reset }: { reset: () => void }) {
  const { t, opt } = useI18n();
  const [mode, setMode] = useState<Mode>("duo");
  const [people, setPeople] = useState<number>(2);
  const [rows, setRows] = useState(() =>
    Array.from({ length: 14 }, () => blank(180)),
  );
  const [rights, setRights] = useState(false);
  const [extras, setExtras] = useState(false);
  const [prepSeconds, setPrepSeconds] = useState(30);
  const [votes, setVotes] = useState<Vote[][]>([]);
  const [step, go] = useState<"edit" | "review" | "play">("edit");
  const [answers, answer] = useState<Vote[]>([]);
  const [clipOk, setClipOk] = useState(false);
  const [allowAll, keep] = useState(true);
  function change(i: number, values: Partial<Round>) {
    setRows((prev) => prev.map((r, j) => (i === j ? { ...r, ...values } : r)));
  }
  const hasVideo = rows.some((r) => r.file);
  const canStart =
    rows.length &&
    people > 0 &&
    rows.every(
      (r) => Number.isInteger(r.seconds) && r.seconds > 0 && r.seconds <= 86400,
    ) &&
    Number.isInteger(prepSeconds) && prepSeconds >= 0 && prepSeconds <= 300 &&
    (!hasVideo || rights);
  const scroll =
    "min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-1 pb-2 text-sm";
  if (step === "play") {
    const selection = approvedRounds(votes, people, rows.length);
    return selection.length ? (
      <Play
        rounds={selection.map((i) => ({ ...rows[i]!, id: i + 1 }))}
        people={people}
        extras={extras && allowAll}
        prepSeconds={prepSeconds}
        reset={reset}
      />
    ) : (
      <>
        <p>{t("brief.none")}</p>
        <Button onClick={reset}>{t("brief.restart")}</Button>
      </>
    );
  }
  if (step === "review")
    return (
      <>
        <div>
          <h3 className="font-semibold">
            {t("brief.who", { n: votes.length + 1, total: people })}
          </h3>
          <p className="text-sm">{t("brief.note")}</p>
        </div>
        <div className={scroll} key={votes.length}>
          {rows.map((row, i) => (
            <fieldset
              key={i}
              className="min-w-0 space-y-2 rounded-xl border p-3"
            >
              <legend className="px-1">
                {t("brief.round", { n: i + 1 })} ·{" "}
                {displayTime(row.seconds * 1000)}
              </legend>
              <p className="break-words">{row.title}</p>
              {row.file && (
                <details
                  onToggle={(e) => {
                    if (!e.currentTarget.open)
                      e.currentTarget.querySelector("video")?.pause();
                  }}
                >
                  <summary className="cursor-pointer">
                    {t("brief.preview")}
                  </summary>
                  <Clip file={row.file} />
                </details>
              )}
              <div className="flex flex-wrap gap-2">
                {(["yes", "no", "talk"] as const).map((v) => (
                  <Button
                    key={v}
                    size="sm"
                    aria-pressed={answers[i] === v}
                    variant={answers[i] === v ? "default" : "outline"}
                    onClick={() => {
                      const next = answers.slice();
                      next[i] = v;
                      answer(next);
                    }}
                  >
                    {t(`brief.${v}`)}
                  </Button>
                ))}
              </div>
              {answers[i] === "talk" && <p>{t("brief.unresolved")}</p>}
            </fieldset>
          ))}
          {extras && (
            <label className="block">
              <input
                type="checkbox"
                checked={clipOk}
                onChange={(e) => setClipOk(e.target.checked)}
              />{" "}
              {t("brief.extras")}
            </label>
          )}
          <Button
            variant="outline"
            onClick={() => {
              go("edit");
              setVotes([]);
              answer([]);
              setClipOk(false);
              keep(true);
            }}
          >
            {t("brief.change")}
          </Button>
        </div>
        <Button
          disabled={!rows.every((_, i) => !!answers[i])}
          onClick={() => {
            setVotes([...votes, answers]);
            keep(allowAll && clipOk);
            answer([]);
            setClipOk(false);
            if (votes.length + 1 === people) go("play");
          }}
        >
          {t(votes.length + 1 === people ? "brief.lock" : "brief.next")}
        </Button>
      </>
    );
  return (
    <>
      <div className={scroll}>
        <label className="block">
          {t("brief.mode")}
          <select
            value={mode}
            className="mt-1 block w-full rounded-xl border bg-card p-3"
            onChange={(e) => {
              const m = e.target.value as Mode;
              setMode(m);
              const [p, n, s] = presets[m];
              setPeople(p);
              if (!rows.some((r) => r.file || r.title))
                setRows(Array.from({ length: n }, () => blank(s)));
              setRights(false);
            }}
          >
            {GAME_MODES.map((m) => (
              <option key={m} value={m}>
                {opt("game", m)}
              </option>
            ))}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label>
            {t("brief.people")}
            <select
              className="block w-full rounded-xl border bg-card p-2"
              disabled={mode === "solo" || mode === "duo"}
              value={people}
              onChange={(e) => {
                setPeople(Number(e.target.value));
                setRights(false);
              }}
            >
              {Array.from({ length: 32 }, (_, i) => i + 1)
                .filter((p) =>
                  mode === "solo" || mode === "duo" ? p === people : p >= 3,
                )
                .map((p) => (
                  <option key={p}>{p}</option>
                ))}
            </select>
          </label>
          <label>
            {t("brief.rounds")}
            <select
              className="block w-full rounded-xl border bg-card p-2"
              value={rows.length}
              onChange={(e) => {
                const n = Number(e.target.value);
                setRows(
                  Array.from(
                    { length: n },
                    (_, i) => rows[i] ?? blank(presets[mode][2]),
                  ),
                );
              }}
            >
              {Array.from({ length: 14 }, (_, i) => (
                <option key={i}>{i + 1}</option>
              ))}
            </select>
          </label>
        </div>
        <label className="block">
          Preparation / Pregătire (s)
          <Input type="number" min={0} max={300} value={prepSeconds} onChange={(e) => setPrepSeconds(Number(e.target.value))} />
        </label>
        <label className="block">
          <input
            type="checkbox"
            checked={extras}
            onChange={(e) => setExtras(e.target.checked)}
          />{" "}
          {t("brief.extras")}
        </label>
        {rows.map((r, i) => (
          <fieldset key={i} className="min-w-0 space-y-2 rounded-xl border p-3">
            <legend className="px-1 font-medium text-champagne">
              {t("brief.round", { n: i + 1 })}
            </legend>
            <div className="grid grid-cols-[1fr_5.5rem] items-end gap-2">
              <Input
                maxLength={100}
                placeholder={t("brief.name")}
                aria-label={t("brief.name")}
                value={r.title}
                onChange={(e) => change(i, { title: e.target.value })}
              />
              <label>
                {t("brief.time")}
                <Input
                  type="number"
                  min={1}
                  max={86400}
                  value={r.seconds || ""}
                  onChange={(e) =>
                    change(i, { seconds: Number(e.target.value) })
                  }
                />
              </label>
            </div>
            {r.file ? (
              <>
                <Clip
                  file={r.file}
                  onDuration={(seconds) => change(i, { seconds })}
                />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    change(i, { file: undefined });
                    setRights(false);
                  }}
                >
                  {t("brief.remove")}
                </Button>
              </>
            ) : (
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-2 focus-within:ring-2">
                <Film className="size-4" />
                {t("brief.add")}
                <input
                  type="file"
                  className="sr-only"
                  accept="video/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      change(i, { file });
                      setRights(false);
                    }
                  }}
                />
              </label>
            )}
          </fieldset>
        ))}
      </div>
      {hasVideo && (
        <label className="text-sm">
          <input
            type="checkbox"
            checked={rights}
            onChange={(e) => setRights(e.target.checked)}
          />{" "}
          {t("brief.rights")}
        </label>
      )}
      <Button disabled={!canStart} onClick={() => go("review")}>
        {t("brief.review")}
      </Button>
    </>
  );
}

function Play({
  rounds,
  people,
  extras,
  prepSeconds,
  reset,
}: {
  rounds: (Round & { id: number })[];
  people: number;
  extras: boolean;
  prepSeconds: number;
  reset: () => void;
}) {
  const { t } = useI18n();
  const [index, setIndex] = useState(0);
  const [score, points] = useState(0);
  const [mirror, swap] = useState<number | null>(null);
  const [jokers, setCards] = useState<number[]>([]);
  const [extended, extend] = useState(false);
  const [preparing, setPreparing] = useState(prepSeconds > 0);
  const [left, time] = useState((prepSeconds || rounds[0]!.seconds) * 1000);
  const screen = useRef<HTMLDivElement>(null);
  const [tv, setTv] = useState(false);
  const [until, run] = useState<number | null>(null);
  const [started, start] = useState(false);
  const row = rounds[index];
  const leader = ((row?.id ?? 1) - 1 + (mirror === index ? 1 : 0)) % people;
  useEffect(() => {
    if (until === null) return;
    function tick() {
      const rem = Math.max(0, until! - Date.now());
      time(rem);
      if (document.hidden) { run(null); return; }
      if (!rem) {
        run(null);
        if (preparing) {
          setPreparing(false);
          const duration = rounds[index]!.seconds * 1000;
          time(duration);
          run(Date.now() + duration);
        } else {
          const next = index + 1;
          setIndex(next);
          extend(false);
          if (rounds[next]) {
            setPreparing(prepSeconds > 0);
            const duration = (prepSeconds || rounds[next]!.seconds) * 1000;
            time(duration);
            run(Date.now() + duration);
          }
        }
      }
    }
    const id = window.setInterval(tick, 200);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [until, preparing, index, rounds, prepSeconds]);
  function advance(complete: boolean) {
    if (complete && !preparing && until !== null && Date.now() <= until) points((s) => s + 2);
    run(null);
    start(false);
    extend(false);
    const next = rounds[index + 1];
    setPreparing(prepSeconds > 0);
    time(next ? (prepSeconds || next.seconds) * 1000 : 0);
    setIndex(index + 1);
  }
  if (!row)
    return (
      <>
        <h3>{t("brief.finish")}</h3>
        <p>
          {t("brief.score")} · {score}
        </p>
        <Button onClick={reset}>{t("brief.restart")}</Button>
      </>
    );
  return (
    <div ref={screen} className={tv ? "fixed inset-0 z-[100] flex flex-col gap-3 overflow-auto bg-background p-4 text-foreground sm:p-8" : "flex min-h-0 flex-col gap-3"}>
      <div className="flex items-center justify-between gap-2">
        <Button type="button" variant="outline" aria-pressed={tv} onClick={() => {
          if (tv) { setTv(false); if (document.fullscreenElement === screen.current) void document.exitFullscreen().catch(() => {}); }
          else { setTv(true); void screen.current?.requestFullscreen?.().catch(() => {}); }
        }}>TV / {tv ? "Exit" : "Full screen"}</Button>
        <p>
          {t("brief.score")} · {score}
        </p>
        <Button
          variant="destructive"
          onClick={() => {
            run(null);
            setIndex(rounds.length);
          }}
        >
          {t("brief.stop")}
        </Button>
      </div>
      <div
        key={index}
        className="min-h-0 space-y-3 overflow-y-auto text-center"
      >
        <h3 className="break-words text-lg">
          {t("brief.round", { n: row.id })} {row.title}
        </h3>
        <p className="text-sm">{t("brief.lead", { n: leader + 1 })}</p>
        <p className="font-serif text-5xl tabular-nums text-champagne">
          {displayTime(left)}
        </p>
        {preparing && <p role="status">Preparation / Pregătire</p>}
        {!preparing && row.file && <Clip file={row.file} paused={!until} sessionPlayback />}
        {!left && <p role="status">{t("brief.expired")}</p>}
        {extras && !preparing && (
          <div className="flex flex-wrap justify-center gap-2">
            {people > 1 && mirror === null && !started && (
              <Button variant="outline" onClick={() => swap(index)}>
                {t("brief.mirror")}
              </Button>
            )}
            {!extended &&
              left > 0 &&
              jokers.filter((j) => j === leader).length < 2 && (
                <Button
                  variant="outline"
                  onClick={() => {
                    if (until !== null && until <= Date.now()) return;
                    extend(true);
                    setCards([...jokers, leader]);
                    time(left + 180000);
                    if (until !== null) run(until + 180000);
                  }}
                >
                  {t("brief.joker")}
                </Button>
              )}
          </div>
        )}
      </div>
      <div className="grid gap-2">
        {until !== null ? (
          <Button
            onClick={() => {
              time(Math.max(0, until - Date.now()));
              run(null);
            }}
          >
            {t("brief.pause")}
          </Button>
        ) : left > 0 ? (
          <Button
            onClick={() => {
              start(true);
              run(Date.now() + left);
            }}
          >
            {t(started ? "brief.resume" : "brief.play")}
          </Button>
        ) : null}
        {until !== null && !preparing && (
          <Button variant="outline" onClick={() => advance(true)}>
            {t("brief.done")}
          </Button>
        )}
        <Button variant="secondary" onClick={() => advance(false)}>
          {t("brief.skip")}
        </Button>
      </div>
    </div>
  );
}
