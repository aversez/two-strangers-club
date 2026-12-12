import { useState } from "react";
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
  function add(files: Media[]) {
    load("");
    try {
      update(merge(rows, files, seconds));
      warn(t("pl.added", { n: files.length }));
      set("");
    } catch {
      warn(t("pl.full"));
    }
  }
  function importText(input: string) {
    load("");
    try {
      const entries = batch(input);
      if (entries[0]?.kind === "playlist") {
        load(entries[0].value);
        warn(t("pl.loading"));
      } else add(entries);
    } catch {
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
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-2 focus-within:ring-2">
          <Files className="size-4" />
          {t("pl.local")}
          <input
            multiple
            type="file"
            className="sr-only"
            accept="video/*,.m3u,.m3u8"
            onChange={async (e) => {
              const files = Array.from(e.target.files ?? []);
              e.target.value = "";
              if (!files.length) return;
              if (files.length === 1 && /\.m3u8?$/i.test(files[0]!.name)) {
                const f = files[0]!;
                if (f.size > 32000) {
                  warn(t("pl.error"));
                  return;
                }
                try {
                  set(await f.text());
                  warn(t("pl.ready"));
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
          onChange={(e) => {
            set(e.target.value);
            load("");
            warn("");
          }}
        />
        <p className="text-xs text-muted-foreground">{t("pl.external")}</p>
        <Button disabled={!value.trim()} onClick={() => importText(value)}>
          {t("pl.import")}
        </Button>
        {note && <p role="status">{note}</p>}
        {list && (
          <YouTubeClip
            list={list}
            onList={(ids) => {
              const free = 14 - rows.filter((r) => r.file).length;
              if (free <= 0) {
                load("");
                warn(t("pl.full"));
                return;
              }
              add(
                ids.slice(0, free).map((value) => ({ kind: "youtube", value })),
              );
              if (ids.length > free) warn(t("pl.limited", { n: free }));
            }}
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
