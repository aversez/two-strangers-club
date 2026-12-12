import { useState, useRef } from "react";
import { ListVideo, Files } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n";
import { batch, merge, type Media, type Round } from "@/domain/playlist";
import { YouTubeClip } from "./YouTubeClip";

export function PlaylistEditor({
  rows,
  update,
  seconds,
  auto,
  setAuto,
}: {
  rows: Round[];
  update: (r: Round[]) => void;
  seconds: number;
  auto: boolean;
  setAuto: (v: boolean) => void;
}) {
  const { t } = useI18n();
  const [value, set] = useState(""),
    [list, load] = useState(""),
    [note, warn] = useState("");
  const [external, offer] = useState(false);
  const attempt = useRef(0);
  const [request, retry] = useState(0);
  const current = useRef({ rows, update, seconds });
  current.current = { rows, update, seconds };
  function add(files: Media[]) {
    offer(false);
    load("");
    const { rows, update, seconds } = current.current;
    const free = 14 - rows.filter((r) => r.file).length;
    if (!free || !files.length) {
      warn(t("pl.full"));
      return;
    }
    const clips = files.slice(0, free);
    const next = merge(rows, clips, seconds);
    update(
      next.map((r, i) =>
        r.file && !r.title.trim()
          ? { ...r, title: t("pl.round", { n: i + 1 }) }
          : r,
      ),
    );
    warn(
      t(files.length > free ? "pl.limited" : "pl.added", { n: clips.length }),
    );
    set("");
  }
  function importText(input: string) {
    offer(false);
    ++attempt.current;
    load("");
    try {
      const entries = batch(input);
      if (entries[0]?.kind === "playlist") {
        retry((n) => n + 1);
        load(entries[0].value);
        warn(t("pl.loading"));
      } else add(entries);
    } catch {
      try {
        if (batch(input, true).some((f) => f.kind === "web")) {
          offer(true);
          warn(t("pl.webNote"));
          return;
        }
      } catch {
        /* Keep the invalid-link message. */
      }
      warn(t("pl.error"));
    }
  }
  return (
    <details className="rounded-2xl border border-champagne/50 bg-card p-3">
      <summary className="cursor-pointer font-semibold">
        <ListVideo className="mr-2 inline size-5" />
        {t("pl.title")}
      </summary>
      <div className="mt-3 space-y-3">
        <p>{t("pl.help")}</p>
        <p className="text-xs text-muted-foreground">{t("pl.external")}</p>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-2 focus-within:ring-2">
          <Files className="size-4" />
          {t("pl.local")}
          <input
            multiple
            type="file"
            className="sr-only"
            accept="video/*,.m3u,.m3u8,.txt"
            onChange={async (e) => {
              const files = Array.from(e.target.files ?? []);
              e.target.value = "";
              if (!files.length) return;
              const token = ++attempt.current;
              offer(false);
              load("");
              if (
                files.length === 1 &&
                /\.(m3u8?|txt)$/i.test(files[0]!.name)
              ) {
                const f = files[0]!;
                if (f.size > 32000) {
                  warn(t("pl.error"));
                  return;
                }
                try {
                  const input = await f.text();
                  if (token !== attempt.current) return;
                  set(input);
                  importText(input);
                } catch {
                  warn(t("pl.error"));
                }
              } else if (
                files.some(
                  (f) =>
                    !f.type.startsWith("video/") &&
                    !/\.(webm|mov|mp4|m4v|ogv)$/i.test(f.name),
                )
              )
                warn(t("pl.error"));
              else add(files);
            }}
          />
        </label>
        <textarea
          rows={3}
          className="block w-full rounded-xl border bg-background p-3 text-base"
          aria-label={t("pl.urls")}
          placeholder={t("pl.urls")}
          maxLength={32000}
          value={value}
          onPaste={(e) => {
            const text = e.clipboardData.getData("text/plain").trim();
            const field = e.currentTarget;
            if (
              !text ||
              field.selectionEnd - field.selectionStart !== value.length
            )
              return;
            e.preventDefault();
            set(text.slice(0, 32000));
            importText(text);
          }}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault();
              importText(value);
            }
          }}
          onChange={(e) => {
            ++attempt.current;
            offer(false);
            set(e.target.value);
            load("");
            warn("");
          }}
        />

        <Button disabled={!value.trim()} onClick={() => importText(value)}>
          {t("pl.import")}
        </Button>
        {note && <p role="status">{note}</p>}
        {external && (
          <Button variant="outline" onClick={() => add(batch(value, true))}>
            {t("pl.webAdd")}
          </Button>
        )}
        {list && (
          <YouTubeClip
            key={request}
            list={list}
            onFailure={() => warn(t("pl.retry"))}
            onList={(ids) =>
              add(ids.map((value) => ({ kind: "youtube", value })))
            }
          />
        )}
        <label className="flex items-start gap-2">
          <input
            type="checkbox"
            className="mt-1"
            checked={auto}
            onChange={(e) => setAuto(e.target.checked)}
          />
          {t("pl.auto")}
        </label>
      </div>
    </details>
  );
}
