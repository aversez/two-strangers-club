import { PlaylistEditor } from "./PlaylistEditor";
import { YouTubeClip } from "./YouTubeClip";
import { clipTitle, type Round, type Media } from "@/domain/playlist";
import { ScenarioEditor } from "./ScenarioEditor";
import { useState, useEffect, useRef, useCallback } from "react";
import { Clapperboard, Film, ArrowRight, Eye } from "lucide-react";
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

function blank(seconds: number): Round {
  return { title: "", seconds };
}

type ShareProps = {
  share?:
    | ((
        rows: import("@/domain/room").Proposal["rounds"],
        flow: import("./GameRecipient").InviteFlow,
      ) => import("react").ReactNode)
    | undefined;
};
export function BriefGames({ share }: ShareProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [session, reset] = useState(0);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="new-game">
          <Clapperboard className="size-4" />
          {t("brief.title")}
        </Button>
      </DialogTrigger>
      <DialogContent
        className="brief-sheet flex flex-col"
        onInteractOutside={(e) => e.preventDefault()}
      >
        <div className="brief-heading">
          <span className="brief-symbol">
            <Clapperboard size={21} />
          </span>
          <div>
            <DialogTitle>{t("brief.title")}</DialogTitle>
            <DialogDescription className="mt-1">
              {t("ui.createNote")}
            </DialogDescription>
          </div>
        </div>
        {open && (
          <Session
            share={share}
            key={session}
            reset={() => reset((n) => n + 1)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

type PlayerProps = {
  file: Media;
  paused?: boolean;
  onPause?: () => void;
  onEnd?: () => void;
  onDuration?: (n: number) => void;
  sync?: boolean;
};
function Clip(props: PlayerProps) {
  const { file } = props;
  const { t } = useI18n();
  const [loaded, show] = useState(false);
  if (file instanceof File) return <NativeClip {...props} source={file} />;
  if (file.kind === "ph")
    return (
      <Clip
        {...props}
        file={{
          kind: "web",
          value: "https://www.pornhub.com/view_video.php?viewkey=" + file.value,
        }}
      />
    );
  if (file.kind === "web")
    return (
      <div className="space-y-2">
        <p className="text-xs">{t("pl.webNote")}</p>
        <a
          className="inline-block max-w-full break-all rounded-xl border p-3 underline"
          href={file.value}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => props.onPause?.()}
        >
          {t("pl.webOpen")} · {new URL(file.value).hostname} ↗
        </a>
      </div>
    );
  if (file.kind === "direct")
    return <NativeClip {...props} source={file.value} />;
  if (props.paused === undefined && !loaded)
    return (
      <Button variant="outline" size="sm" onClick={() => show(true)}>
        {t("pl.preview")}
      </Button>
    );
  return <YouTubeClip {...props} video={file.value} />;
}
export function Preview({ file }: { file: Media }) {
  const [visible, show] = useState(false);
  const { t } = useI18n();
  return (
    <details onToggle={(e) => show(e.currentTarget.open)}>
      <summary className="cursor-pointer">{t("brief.preview")}</summary>
      {visible && <Clip file={file} />}
    </details>
  );
}
function NativeClip({
  source,
  paused,
  onDuration,
  onEnd,
  onPause,
  sync,
}: PlayerProps & { source: File | string }) {
  const { t } = useI18n(),
    video = useRef<HTMLVideoElement>(null);
  const [length, setLength] = useState(0),
    [error, setError] = useState(false);
  const pause = useRef(onPause);
  pause.current = onPause;
  useEffect(() => {
    const el = video.current!;
    setLength(0);
    setError(false);
    const url =
      typeof source === "string" ? source : URL.createObjectURL(source);
    el.src = url;
    return () => {
      el.pause();
      el.removeAttribute("src");
      el.load();
      if (typeof source !== "string") URL.revokeObjectURL(url);
    };
  }, [source]);
  useEffect(() => {
    const v = video.current!;
    let disposed = false;
    if (paused === true) v.pause();
    if (paused === false)
      v.play()?.catch(() => {
        if (!disposed) pause.current?.();
      });
    return () => {
      disposed = true;
    };
  }, [paused, source]);
  return (
    <div className="space-y-2">
      <video
        ref={video}
        className="max-h-[28dvh] w-full rounded-xl bg-black"
        controls={!paused}
        playsInline
        disablePictureInPicture
        disableRemotePlayback
        preload="metadata"
        onPlay={(e) => {
          if (paused) e.currentTarget.pause();
        }}
        onPause={(e) => {
          if (paused === false && !e.currentTarget.ended) onPause?.();
        }}
        onEnded={() => {
          if (paused === false) onEnd?.();
        }}
        onError={() => {
          setError(true);
          onPause?.();
        }}
        onLoadedMetadata={(e) => {
          const s = Math.ceil(e.currentTarget.duration);
          if (Number.isFinite(s) && s > 0 && s <= 86400) {
            setLength(s);
            if (sync) onDuration?.(s);
          } else setError(true);
        }}
      />
      {error ? (
        <p role="alert">{t("brief.bad")}</p>
      ) : onDuration && length > 0 ? (
        <Button variant="outline" size="sm" onClick={() => onDuration(length)}>
          {t("brief.duration")} {displayTime(length * 1000)}
        </Button>
      ) : null}
    </div>
  );
}

function Session({ reset, share }: { reset: () => void } & ShareProps) {
  const { t, opt } = useI18n();
  const [mode, setMode] = useState<Mode>("duo");
  const [people, setPeople] = useState<number>(2);
  const [rows, setRows] = useState(() =>
    Array.from({ length: 14 }, () => blank(180)),
  );
  const [auto, setAuto] = useState(false);
  const [preview, showPreview] = useState(false);
  const [target, setTarget] = useState<"local" | "internal" | "external">(
    "local",
  );
  const [chosen, setChosen] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const remote = mode === "duo" && target !== "local";
  const named = rows.filter((r) => r.file || r.title.trim());
  const valid = named.every(
    (r) => Number.isInteger(r.seconds) && r.seconds > 0 && r.seconds <= 86400,
  );
  useEffect(() => {
    if (scroller.current) {
      scroller.current.scrollTop = 0;
      if (preview) scroller.current.focus({ preventScroll: true });
    }
  }, [preview]);
  const [rights, setRights] = useState(false);
  const [extras, setExtras] = useState(false);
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
        auto={auto}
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
              {row.file && <Preview file={row.file} />}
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
      <div
        ref={scroller}
        tabIndex={-1}
        className={scroll + " brief-scroll outline-none"}
      >
        <div className={preview ? "hidden" : "brief-settings"}>
          <label className="block">
            {t("brief.mode")}
            <select
              value={mode}
              className="mt-1 block w-full rounded-xl border bg-card p-3"
              onChange={(e) => {
                const m = e.target.value as Mode;
                setMode(m);
                setTarget("local");
                setChosen(false);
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
        <div className={preview ? "hidden" : "space-y-3"}>
          {!remote && (
            <>
              {" "}
              <label className="block">
                <input
                  type="checkbox"
                  checked={extras}
                  onChange={(e) => setExtras(e.target.checked)}
                />{" "}
                {t("brief.extras")}
              </label>
            </>
          )}
          <PlaylistEditor
            rows={rows}
            seconds={presets[mode][2]}
            auto={auto}
            setAuto={setAuto}
            rename={(file, old, title) =>
              setRows((prev) =>
                prev.map((row) =>
                  row.file === file && row.title === old
                    ? { ...row, title }
                    : row,
                ),
              )
            }
            update={(next) => {
              setRows(next);
              setRights(false);
            }}
          />
          <ScenarioEditor
            mode={mode}
            people={people}
            count={rows.length}
            apply={(titles) =>
              setRows((prev) =>
                prev.map((r, i) => ({ ...r, title: titles[i] ?? r.title })),
              )
            }
          />
          <div className="flex items-center justify-between pt-2">
            <h3 className="font-sans text-lg font-bold">
              {t("brief.rounds")} · {rows.length}
            </h3>
            {remote && (
              <span className="ml-3 text-right text-xs text-muted-foreground">
                {t("ui.editHint")}
              </span>
            )}
          </div>
          {rows.map((r, i) => (
            <fieldset
              key={i}
              className="min-w-0 space-y-2 rounded-xl border p-3"
            >
              <legend className="px-1 font-medium text-champagne">
                {t("brief.round", { n: i + 1 })}
              </legend>
              <div className="round-entry grid grid-cols-[minmax(0,1fr)_4.7rem] gap-2">
                <label>
                  {t("brief.name")}
                  <textarea
                    rows={1}
                    className="round-title"
                    maxLength={100}

                    aria-label={t("brief.name")}
                    value={r.title}
                    onChange={(e) =>
                      change(i, {
                        title: e.target.value.replace(/[\r\n]+/g, " "),
                      })
                    }
                  />
                </label>
                <label>
                  {t("brief.time")}
                  <Input
                    type="number"
                    min={1}
                    max={86400}
                    value={r.seconds || ""}
                    onChange={(e) =>
                      change(i, {
                        seconds: Number(e.target.value),
                        sync: false,
                      })
                    }
                  />
                </label>
              </div>
              {preview ? null : r.file ? (
                <>
                  <p className="break-all text-xs">
                    {r.file instanceof File
                      ? r.file.name
                      : r.file.kind === "youtube"
                        ? "YouTube · " + r.file.value
                        : r.file.kind === "ph"
                          ? "Pornhub"
                          : new URL(r.file.value).hostname}
                  </p>
                  <Clip
                    key={r.file instanceof File ? r.file.name : r.file.value}
                    file={r.file}
                    sync={!!r.sync}
                    onDuration={(seconds) =>
                      change(i, { seconds, sync: false })
                    }
                  />
                  {([-1, 1] as const).map((delta) => (
                    <Button
                      key={delta}
                      size="sm"
                      variant="outline"
                      aria-label={t(delta < 0 ? "pl.up" : "pl.down")}
                      disabled={!rows[i + delta]}
                      onClick={() => {
                        const copy = rows.slice();
                        copy[i] = rows[i + delta]!;
                        copy[i + delta] = r;
                        setRows(copy);
                      }}
                    >
                      {delta < 0 ? "↑" : "↓"}
                    </Button>
                  ))}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      change(i, { file: undefined, sync: false });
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
                        change(i, {
                          file,
                          sync: true,
                          title:
                            r.title.trim() ||
                            clipTitle(file) ||
                            t("pl.round", { n: i + 1 }),
                        });
                        setRights(false);
                      }
                    }}
                  />
                </label>
              )}
            </fieldset>
          ))}
        </div>
        {mode === "duo" &&
          share?.(
            rows.map(({ title, seconds, file }, i) => ({
              title: title.trim() || (file ? t("pl.round", { n: i + 1 }) : ""),
              seconds,
              ...(file && !(file instanceof File) && file.kind === "youtube"
                ? { youtube: file.value }
                : file && !(file instanceof File) && file.kind === "ph"
                  ? { ph: file.value }
                  : {}),
            })),
            {
              preview,
              localMediaCount: rows.filter(({ file }) => file && (file instanceof File || (file.kind !== "youtube" && file.kind !== "ph"))).length,
              target: (value, selected) => {
                setTarget(value);
                setChosen(selected);
              },
              back: () => showPreview(false),
            },
          )}
      </div>
      {remote ? (
        !preview && (
          <div className="brief-footer">
            <p role="status">
              {!chosen
                ? t("ui.pick")
                : !named.length
                  ? t("ui.none")
                  : !valid
                    ? t("ui.badTime")
                    : t("ui.confirm")}
            </p>
            <Button
              disabled={!chosen || !named.length || !valid}
              onClick={() => showPreview(true)}
            >
              <Eye />
              {t("ui.preview")} · {named.length}
              <ArrowRight />
            </Button>
          </div>
        )
      ) : (
        <div className="brief-footer">
          {hasVideo && (
            <label className="flex items-center gap-2 text-sm">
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
            <ArrowRight />
          </Button>
        </div>
      )}
    </>
  );
}

export function Play({
  rounds,
  people,
  extras,
  auto = false,
  reset,
}: {
  rounds: (Round & { id: number })[];
  people: number;
  extras: boolean;
  auto?: boolean;
  reset: () => void;
}) {
  const { t } = useI18n();
  const [index, setIndex] = useState(0);
  const [score, points] = useState(0);
  const [mirror, swap] = useState<number | null>(null);
  const [jokers, setCards] = useState<number[]>([]);
  const [extended, extend] = useState(false);
  const [left, time] = useState(rounds[0]!.seconds * 1000);
  const [until, run] = useState<number | null>(null);
  const [started, start] = useState(false);
  const row = rounds[index];
  const leader = ((row?.id ?? 1) - 1 + (mirror === index ? 1 : 0)) % people;
  const advance = useCallback(
    (complete: boolean, chain = false) => {
      if (complete && until !== null && Date.now() <= until) points(score + 2);
      const next = rounds[index + 1];
      const follow = !!(
        chain &&
        auto &&
        next?.file &&
        (next.file instanceof File ||
          (next.file.kind !== "web" && next.file.kind !== "ph")) &&
        !document.hidden
      );
      run(follow ? Date.now() + next!.seconds * 1000 : null);
      start(follow);
      extend(false);
      time((rounds[index + 1]?.seconds ?? 0) * 1000);
      setIndex(index + 1);
    },
    [until, score, rounds, index, auto],
  );
  useEffect(() => {
    if (until === null) return;
    function tick() {
      const rem = Math.max(0, until! - Date.now());
      time(rem);
      if (!rem || document.hidden) {
        run(null);
        if (!rem && auto && rounds[index]?.file && !document.hidden)
          advance(false, true);
      }
    }
    const id = window.setInterval(tick, 200);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [until, index, auto, advance, rounds]);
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
    <>
      <div className="flex items-center justify-between gap-2">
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
        {row.file && (
          <Clip
            file={row.file}
            paused={!until}
            onPause={() => {
              if (until !== null) {
                time(Math.max(0, until - Date.now()));
                run(null);
              }
            }}
            onEnd={() => {
              if (auto) advance(false, true);
              else {
                run(null);
                time(0);
              }
            }}
          />
        )}
        {!left && <p role="status">{t("brief.expired")}</p>}
        {extras && (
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
        {until !== null && (
          <Button variant="outline" onClick={() => advance(true)}>
            {t("brief.done")}
          </Button>
        )}
        <Button variant="secondary" onClick={() => advance(false)}>
          {t("brief.skip")}
        </Button>
      </div>
    </>
  );
}
