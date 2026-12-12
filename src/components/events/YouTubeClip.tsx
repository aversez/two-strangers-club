import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n";
import { isId } from "@/domain/playlist";
import { Button } from "@/components/ui/button";
import { displayTime } from "@/domain/brief";
interface Player {
  playVideo(): void;
  pauseVideo(): void;
  getDuration(): number;
  destroy(): void;
  getPlaylist(): string[];
  cuePlaylist(options: { list: string; listType: "playlist" }): void;
}
type Youtube = {
  Player: new (
    container: HTMLElement,
    options: Record<string, unknown>,
  ) => Player;
};
type Event = { target: Player; data: number };
let loading: Promise<Youtube> | undefined;
function youtube() {
  const w = window as Window & { YT?: Youtube };
  if (w.YT?.Player) return Promise.resolve(w.YT);
  if (!loading)
    loading = new Promise<Youtube>((ok, fail) => {
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.referrerPolicy = "strict-origin";
      const deadline = Date.now() + 15000;
      const poll = setInterval(() => {
        if (w.YT?.Player) {
          clearInterval(poll);
          ok(w.YT);
        } else if (Date.now() > deadline) {
          clearInterval(poll);
          script.remove();
          loading = undefined;
          fail(Error("API"));
        }
      }, 100);
      document.head.appendChild(script);
    });
  return loading;
}
type Props = {
  video?: string;
  list?: string;
  sync?: boolean;
  onFailure?: () => void;
  onList?: (ids: string[]) => void;
  paused?: boolean;
  onPause?: () => void;
  onEnd?: () => void;
  onDuration?: (n: number) => void;
};
export function YouTubeClip(props: Props) {
  const { t } = useI18n(),
    node = useRef<HTMLDivElement>(null),
    player = useRef<Player | null>(null);
  const latest = useRef(props);
  latest.current = props;
  const [error, setError] = useState(false),
    [length, duration] = useState(0);
  const { video, list, paused } = props;
  useEffect(() => {
    let closed = false,
      delivered = false,
      synced = false,
      playlistCued = false;
    setError(false);
    duration(0);
    let poll: number | undefined;
    let instance: Player | undefined;
    const host = node.current!;
    const child = document.createElement("div");
    host.replaceChildren(child);
    function fail() {
      if (!closed && !delivered) {
        clearInterval(poll);
        clearTimeout(limit);
        if (list) delivered = true;
        latest.current.onFailure?.();
        setError(true);
        latest.current.onPause?.();
      }
    }
    const limit = window.setTimeout(fail, 25000);
    function ready(target: Player) {
      if (closed) return;
      if (list) {
        if (delivered || !playlistCued) return;
        const ids = target.getPlaylist()?.filter(isId);
        if (ids?.length) {
          delivered = true;
          clearInterval(poll);
          clearTimeout(limit);
          latest.current.onList?.(ids);
        }
      } else {
        const s = Math.ceil(target.getDuration());
        if (s > 0 && s <= 86400) {
          duration(s);
          if (latest.current.sync && !synced) {
            synced = true;
            latest.current.onDuration?.(s);
          }
        }
      }
    }
    void youtube()
      .then((api) => {
        if (closed) return;
        instance = new api.Player(child, {
          host: "https://www.youtube-nocookie.com",
          width: "100%",
          height: "215",
          ...(video ? { videoId: video } : {}),
          playerVars: {
            playsinline: 1,
            ...(list ? { listType: "playlist", list } : {}),
            origin: window.location.origin,
            rel: 0,
          },
          events: {
            onReady: ({ target }: Event) => {
              if (closed) return;
              player.current = target;
              if (list) {
                if (delivered) return;
                poll = window.setInterval(() => ready(target), 300);
                target.cuePlaylist({ list, listType: "playlist" });
              } else {
                clearTimeout(limit);
                ready(target);
                if (latest.current.paused === false) target.playVideo();
              }
            },
            onStateChange: ({ data, target }: Event) => {
              if (closed) return;
              if (list) {
                if (data === 5) playlistCued = true;
                if (playlistCued) ready(target);
                return;
              }
              if (data === 1 && latest.current.paused) target.pauseVideo();
              if (data === 2 && !latest.current.paused)
                latest.current.onPause?.();
              if (data === 0 && latest.current.paused === false)
                latest.current.onEnd?.();
              ready(target);
            },
            onAutoplayBlocked: () => {
              if (!closed) latest.current.onPause?.();
            },
            onError: fail,
          },
        });
      })
      .catch(fail);
    return () => {
      closed = true;
      clearInterval(poll);
      clearTimeout(limit);
      player.current = null;
      instance?.destroy();
      host.replaceChildren();
    };
  }, [video, list]);
  useEffect(() => {
    if (paused === true) player.current?.pauseVideo();
    if (paused === false) player.current?.playVideo();
  }, [paused]);
  return (
    <div className="space-y-2">
      <div ref={node} className="overflow-hidden rounded-xl bg-black" />
      {error && <p role="alert">{t("pl.error")}</p>}
      {props.onDuration && length > 0 && (
        <Button
          size="sm"
          variant="outline"
          onClick={() => props.onDuration?.(length)}
        >
          {t("brief.duration")} {displayTime(length * 1000)}
        </Button>
      )}
    </div>
  );
}
