import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { useI18n } from "@/i18n";
import { useConnections, useMe } from "@/hooks/use-club";
import { briefRequests } from "@/lib/room.functions";
import { durations, type Proposal } from "@/domain/room";
import { displayTime, type Vote } from "@/domain/brief";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
import { GameRecipient } from "./GameRecipient";
import { Play, Preview } from "./BriefGames";
import { Send } from "lucide-react";

function useRooms() {
  const me = useMe();
  return useQuery({
    queryKey: ["brief-rooms", me.entityId],
    queryFn: () => briefRequests({ data: { type: "list" } }),
    enabled: me.status === "approved",
    staleTime: 5000,
    refetchInterval: 30000,
    refetchOnWindowFocus: "always",
    retry: 1,
  });
}
export function RoomNotice() {
  const { t } = useI18n();
  const q = useRooms();
  const count = q.data?.filter(
    (r) => !!r.answer === (r.peer === r.to) && r.expires > Date.now(),
  ).length;
  return count && !q.isError ? (
    <Link
      className="mb-4 block rounded-2xl border border-champagne/50 bg-card p-3 text-center text-sm"
      to="/experiences"
    >
      {t("room.notice", { n: count })}
    </Link>
  ) : null;
}
function useSend(after: () => void) {
  const { t } = useI18n();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: briefRequests,
    onSuccess: async () => {
      after();
      toast.success(t("common.saved"));
      await qc.invalidateQueries({ queryKey: ["brief-rooms"] });
    },
    onError: () => {
      toast.error(t("room.failed"));
      void qc.invalidateQueries({ queryKey: ["brief-rooms"] });
    },
  });
}
const topics = [
  "intro",
  "music",
  "story",
  "break",
  "sound",
  "memory",
  "photo",
  "mirror",
  "pause",
  "question",
  "guess",
  "choice",
  "final",
  "after",
] as const;
type Draft = { draft?: Proposal["rounds"] | undefined };
function Compose({
  busy,
  close,
  draft,
}: Draft & { busy: string[]; close: () => void }) {
  const me = useMe();
  const { t } = useI18n();
  const members = useConnections(me.entityId);
  const [peer, setPeer] = useState("");
  const [rounds, setRounds] = useState(
    () =>
      draft?.map((r) => ({ ...r, selected: !!r.title.trim() })) ??
      topics.map((item, i) => ({
        title: t(`room.${item}`),
        seconds: durations[i]!,
        selected: true,
      })),
  );
  const send = useSend(close);
  const eligible = members.data?.filter(
    (m) => !m.is_demo && !busy.includes(m.id),
  );
  const selected = rounds
    .filter((r) => r.selected)
    .map(({ title, seconds }) => ({ title: title.trim(), seconds }));
  return (
    <>
      <DialogTitle>{t("room.send")}</DialogTitle>
      <DialogDescription>{t("room.hint")}</DialogDescription>
      {members.isError ? (
        <p>{t("common.error")}</p>
      ) : eligible?.length === 0 ? (
        <Link to="/connections" className="underline">
          {t("room.connect")}
        </Link>
      ) : (
        <>
          <select
            aria-label={t("nav.connections")}
            value={peer}
            onChange={(e) => setPeer(e.target.value)}
            className="w-full rounded-xl border bg-card p-2"
          >
            <option value="">{t("room.peer")}</option>
            {eligible?.map((m) => (
              <option key={m.id} value={m.id}>
                {m.display_name}
              </option>
            ))}
          </select>
          <div className="flex flex-wrap gap-2">
            {[3, 7, 14]
              .filter((n) => n <= rounds.length)
              .map((n) => (
                <Button
                  variant="outline"
                  key={n}
                  size="sm"
                  onClick={() =>
                    setRounds(rounds.map((r, i) => ({ ...r, selected: i < n })))
                  }
                >
                  {n} {t("brief.rounds")}
                </Button>
              ))}
          </div>
          <div className="min-h-0 space-y-3 overflow-y-auto p-1">
            {rounds.map((r, i) => {
              function change(p: Partial<typeof r>) {
                setRounds(rounds.map((x, j) => (i === j ? { ...r, ...p } : x)));
              }
              return (
                <div
                  key={i}
                  className="grid grid-cols-[auto_1fr_5rem] items-center gap-2 text-sm"
                >
                  <input
                    type="checkbox"
                    className="size-5"
                    checked={r.selected}
                    aria-label={t("brief.round", { n: i + 1 })}
                    onChange={(e) => change({ selected: e.target.checked })}
                  />
                  <label>
                    {t("brief.round", { n: i + 1 })}
                    <Input
                      disabled={!r.selected}
                      value={r.title}
                      maxLength={100}
                      onChange={(e) => change({ title: e.target.value })}
                    />
                  </label>
                  <label>
                    {t("brief.time")}
                    <Input
                      type="number"
                      disabled={!r.selected}
                      min="1"
                      max="86400"
                      value={r.seconds || ""}
                      onChange={(e) =>
                        change({ seconds: Number(e.target.value) })
                      }
                    />
                  </label>
                </div>
              );
            })}
          </div>
          <Button
            disabled={
              send.isPending ||
              !eligible?.some((m) => m.id === peer) ||
              !selected.length ||
              selected.some(
                (r) =>
                  !r.title ||
                  !Number.isInteger(r.seconds) ||
                  r.seconds < 1 ||
                  r.seconds > 86400,
              )
            }
            onClick={() =>
              send.mutate({ data: { type: "send", peer, rounds: selected } })
            }
          >
            {t("common.send")} · {selected.length}
          </Button>
        </>
      )}
    </>
  );
}
const sheet =
  "flex max-h-[92dvh] w-[96vw] max-w-xl flex-col rounded-3xl p-4 sm:p-6";
function Request({
  room,
}: {
  room: Proposal & { name: string; peer: string; external?: boolean };
}) {
  const { t, locale } = useI18n();
  const [answers, set] = useState<Vote[]>([]);
  const [open, show] = useState(false);
  const send = useSend(() => show(false));
  const { name, peer, id, answer, rounds } = room;
  const incoming = room.from === peer;
  const yes = rounds.flatMap((r, i) =>
    answer?.[i] === "yes"
      ? [
          {
            ...r,
            id: i + 1,
            ...(r.youtube
              ? { file: { kind: "youtube" as const, value: r.youtube } }
              : r.ph
                ? { file: { kind: "ph" as const, value: r.ph } }
                : {}),
          },
        ]
      : [],
  );
  const reviewing = incoming && !answer;
  return (
    <details className="mb-3 rounded-2xl border bg-card p-4 text-sm">
      <summary className="cursor-pointer break-words font-medium">
        {name} ·{" "}
        {answer
          ? t("room.result", { n: yes.length, total: rounds.length })
          : t(incoming ? "room.received" : "room.waiting")}
      </summary>
      <p className="my-3">
        {t("room.until", {
          date: new Date(room.expires).toLocaleString(locale),
        })}
      </p>
      {room.gift && (
        <p>
          {room.gift.name} · {t("game.unpaid")}
        </p>
      )}
      {reviewing && <p>{t("room.vote")}</p>}
      {rounds.map((r, i) => (
        <div key={i} className="space-y-2 border-b py-3">
          <p className="break-words">
            {i + 1}. {r.title} · {displayTime(r.seconds * 1000)}{" "}
            {answer?.[i] && <strong> · {t(`brief.${answer[i]}`)}</strong>}
          </p>
          {r.ph && <Preview file={{ kind: "ph", value: r.ph }} />}
          {r.youtube && (
            <Preview file={{ kind: "youtube", value: r.youtube }} />
          )}
          {reviewing && (
            <div className="flex flex-wrap gap-2">
              {(["yes", "no", "talk"] as const).map((v) => (
                <Button
                  key={v}
                  size="sm"
                  variant={answers[i] === v ? "default" : "outline"}
                  aria-pressed={answers[i] === v}
                  onClick={() => {
                    const a = answers.slice();
                    a[i] = v;
                    set(a);
                  }}
                >
                  {t(`brief.${v}`)}
                </Button>
              ))}
            </div>
          )}
        </div>
      ))}
      <div className="mt-4 flex flex-wrap gap-2">
        {reviewing && (
          <Button
            disabled={send.isPending || !rounds.every((_, i) => answers[i])}
            onClick={() =>
              send.mutate({
                data: {
                  type: room.external ? "guestReply" : "reply",
                  id,
                  peer,
                  answer: answers,
                },
              })
            }
          >
            {t("room.reply")}
          </Button>
        )}
        {!!yes.length && (
          <Dialog open={open} onOpenChange={show}>
            <DialogTrigger asChild>
              <Button>{t("room.start")}</Button>
            </DialogTrigger>
            <DialogContent className={sheet}>
              <DialogTitle>{t("brief.title")}</DialogTitle>
              <DialogDescription>{t("room.local")}</DialogDescription>
              <Play
                rounds={yes}
                people={2}
                extras={false}
                reset={() => show(false)}
              />
            </DialogContent>
          </Dialog>
        )}
        <Button
          variant="outline"
          disabled={send.isPending}
          onClick={() =>
            send.mutate({
              data: { type: room.external ? "guestClose" : "close", id, peer },
            })
          }
        >
          {t(reviewing ? "room.decline" : "room.withdraw")}
        </Button>
      </div>
    </details>
  );
}
export function BriefShare({ draft }: Draft) {
  const { t } = useI18n();
  const q = useRooms();
  const [open, show] = useState(false);
  const direct = useSend(() => {});
  if (draft)
    return (
      <GameRecipient
        draft={draft}
        busy={q.data?.map((x) => x.peer) ?? []}
        pending={direct.isPending}
        send={(peer, rounds) =>
          direct.mutate({ data: { type: "send", peer, rounds } })
        }
      />
    );
  return (
    <>
      <Dialog open={open} onOpenChange={show}>
        <DialogTrigger asChild>
          <Button className="mb-4 mr-2 rounded-full">
            <Send className="size-4" />
            {t("room.send")}
          </Button>
        </DialogTrigger>
        <DialogContent className={sheet}>
          <Compose
            draft={draft}
            busy={q.data?.map((x) => x.peer) ?? []}
            close={() => show(false)}
          />
        </DialogContent>
      </Dialog>
      {draft ? null : q.isError ? (
        <button className="block p-2" onClick={() => q.refetch()}>
          {t("room.retry")}
        </button>
      ) : (
        q.data?.map((room) => <Request room={room} key={room.id} />)
      )}
    </>
  );
}
