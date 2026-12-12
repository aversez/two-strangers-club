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
import { RoundStats, SentReceipt } from "./InvitationSummary";
import type { InviteFlow } from "./GameRecipient";
import {
  Send,
  ChevronDown,
  ChevronRight,
  Clock3,
  BellRing,
  FileHeart,
  Check,
  X,
  MessageCircle,
} from "lucide-react";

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
    <Link className="room-notice" hash="game-inbox" to="/experiences">
      <BellRing size={19} />
      <span>{t("room.notice", { n: count })}</span>
      <ChevronRight size={19} />
    </Link>
  ) : null;
}
function useSend(after?: () => void) {
  const { t } = useI18n();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: briefRequests,
    onSuccess: async () => {
      after?.();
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
type Draft = {
  draft?: Proposal["rounds"] | undefined;
  flow?: InviteFlow;
  launcher?: React.ReactNode;
};
function Compose({ busy, draft }: Draft & { busy: string[] }) {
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
  const [delivered, setDelivered] = useState<{
    name: string;
    rounds: Proposal["rounds"];
  } | null>(null);
  const send = useSend();
  const eligible = members.data?.filter(
    (m) => !m.is_demo,
  );
  const selected = rounds
    .filter((r) => r.selected)
    .map(({ title, seconds }) => ({ title: title.trim(), seconds }));
  const recipient = eligible?.find((m) => m.id === peer);
  if (delivered)
    return (
      <>
        <DialogTitle className="sr-only">{t("room.send")}</DialogTitle>
        <DialogDescription className="sr-only">
          {t("ui.sent")}
        </DialogDescription>
        <SentReceipt {...delivered} />
      </>
    );
  return (
    <>
      <div className="brief-heading">
        <span className="brief-symbol">
          <Send size={20} />
        </span>
        <div>
          <DialogTitle>{t("room.send")}</DialogTitle>
          <DialogDescription className="mt-1">
            {t("ui.template")}
          </DialogDescription>
        </div>
      </div>
      <>
          <div className="brief-scroll space-y-4 overflow-y-auto">
            {(members.isError || eligible?.length === 0) && (
              <div className="space-y-2 rounded-xl border p-3" role="status">
                <p>{t(members.isError ? "common.error" : "room.connect")}</p>
                <Button type="button" variant="outline" disabled={members.isFetching || send.isPending}
                  onClick={() => void members.refetch()}>{t("room.retry")}</Button>
              </div>
            )}
            <select
              aria-label={t("nav.connections")}
              value={peer}
              disabled={send.isPending || !eligible?.length}
              onChange={(e) => setPeer(e.target.value)}
              className="w-full rounded-xl border bg-card p-2"
            >
              <option value="">{t("room.peer")}</option>
              {eligible?.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.display_name}{busy.includes(m.id) ? ` · ${t("room.active")}` : ""}
                </option>
              ))}
            </select>
            {peer && busy.includes(peer) && <p role="status">{t("room.activeHint")}</p>}
            <div className="flex gap-2">
              {[3, 7, 14]
                .filter((n) => n <= rounds.length)
                .map((n) => (
                  <Button
                    variant={
                      rounds.every((r, i) => r.selected === i < n)
                        ? "default"
                        : "outline"
                    }
                    aria-pressed={rounds.every((r, i) => r.selected === i < n)}
                    className="min-w-0 flex-1 px-1"
                    key={n}
                    size="sm"
                    onClick={() =>
                      setRounds(
                        rounds.map((r, i) => ({ ...r, selected: i < n })),
                      )
                    }
                  >
                    {n} {t("brief.rounds")}
                  </Button>
                ))}
            </div>
            <div className="invite-template">
              {rounds.map((r, i) => {
                function change(p: Partial<typeof r>) {
                  setRounds(
                    rounds.map((x, j) => (i === j ? { ...r, ...p } : x)),
                  );
                }
                return (
                  <div
                    key={i}
                    className="grid grid-cols-[auto_minmax(0,1fr)_4.7rem] items-center gap-2 text-sm"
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
                      <textarea
                        rows={1}
                        className="round-title"
                        disabled={!r.selected}
                        value={r.title}
                        maxLength={100}
                        onChange={(e) =>
                          change({
                            title: e.target.value.replace(/[\r\n]+/g, " "),
                          })
                        }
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
          </div>
          <div className="brief-footer">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="max-w-full truncate text-sm font-bold">
                {recipient?.display_name ?? t("room.peer")}
              </span>
              <RoundStats rounds={selected} />
            </div>
            <Button
              disabled={
                send.isPending ||
                !eligible?.some((m) => m.id === peer) || busy.includes(peer) ||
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
                send.mutate(
                  { data: { type: "send", peer, rounds: selected } },
                  {
                    onSuccess: () =>
                      setDelivered({
                        name: recipient?.display_name ?? "",
                        rounds: selected,
                      }),
                  },
                )
              }
            >
              <Send />
              {t(send.isPending ? "common.loading" : "common.send")} ·{" "}
              {selected.length}
            </Button>
          </div>
        </>
    </>
  );
}
const sheet = "brief-sheet flex flex-col";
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
    <details className="invite-request">
      <summary>
        <span className="invite-avatar" aria-hidden="true">
          {Array.from(name.trim())[0]?.toUpperCase()}
        </span>
        <div className="min-w-0">
          <span className="invite-kicker">
            {t(incoming ? "ui.from" : "ui.to")}
          </span>
          <h3>{name}</h3>
          <RoundStats rounds={rounds} />
        </div>
        <span className="invite-status" data-action={reviewing}>
          {answer
            ? t("room.result", { n: yes.length, total: rounds.length })
            : t(incoming ? "room.received" : "room.waiting")}
        </span>
        <ChevronDown className="invite-chevron" size={20} />
      </summary>
      <div className="invite-body">
        <p className="mb-3 flex items-center gap-2 text-sm text-muted-foreground">
          <Clock3 size={16} />
          {t("room.until", {
            date: new Date(room.expires).toLocaleString(locale, {
              dateStyle: "medium",
              timeStyle: "short",
            }),
          })}
        </p>
        {room.gift && (
          <p>
            {room.gift.name} · {t("game.unpaid")}
          </p>
        )}
        {reviewing && <p className="mb-3">{t("room.vote")}</p>}
        {rounds.map((r, i) => (
          <div key={i} className="space-y-3 border-t py-4">
            <div className="flex items-start gap-3">
              <span className="invite-index">
                {String(i + 1).padStart(2, "0")}
              </span>
              <div className="min-w-0 flex-1 font-semibold [overflow-wrap:anywhere]">
                {r.title}
                {answer?.[i] && (
                  <strong className="mt-1 block text-sm text-muted-foreground">
                    {t(`brief.${answer[i]}`)}
                  </strong>
                )}
              </div>
              <span className="tabular-nums text-muted-foreground">
                {displayTime(r.seconds * 1000)}
              </span>
            </div>
            {r.ph && <Preview file={{ kind: "ph", value: r.ph }} />}
            {r.youtube && (
              <Preview file={{ kind: "youtube", value: r.youtube }} />
            )}
            {reviewing && (
              <div className="vote-options">
                {(["yes", "no", "talk"] as const).map((v) => (
                  <Button
                    key={v}
                    data-vote={v}
                    size="sm"
                    variant={answers[i] === v ? "default" : "outline"}
                    aria-pressed={answers[i] === v}
                    onClick={() => {
                      const a = answers.slice();
                      a[i] = v;
                      set(a);
                    }}
                  >
                    {v === "yes" ? (
                      <Check />
                    ) : v === "no" ? (
                      <X />
                    ) : (
                      <MessageCircle />
                    )}
                    {t(`brief.${v}`)}
                  </Button>
                ))}
              </div>
            )}
          </div>
        ))}
        <div className="invite-actions">
          {reviewing && (
            <div className="w-full text-sm font-semibold" role="status">
              {t("ui.answers")} · {answers.filter(Boolean).length}/
              {rounds.length}
              <progress
                value={answers.filter(Boolean).length}
                max={rounds.length}
                className="mt-2 block h-1 w-full"
              />
            </div>
          )}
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
              <Send />
              {t(send.isPending ? "common.loading" : "room.reply")}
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
                data: {
                  type: room.external ? "guestClose" : "close",
                  id,
                  peer,
                },
              })
            }
          >
            {t(reviewing ? "room.decline" : "room.withdraw")}
          </Button>
        </div>
      </div>
    </details>
  );
}
export function BriefShare({ draft, flow, launcher }: Draft) {
  const { t } = useI18n();
  const q = useRooms();
  const [open, show] = useState(false);
  const direct = useSend();
  const activeRooms = (q.data ?? []).filter((x) => !x.external && x.expires > Date.now());
  const busy = activeRooms.map((x) => x.peer);
  const [delivered, setDelivered] = useState<{
    name: string;
    rounds: Proposal["rounds"];
  } | null>(null);
  if (draft && delivered) return <SentReceipt {...delivered} />;
  if (draft)
    return (
      <GameRecipient
        draft={draft}
        flow={flow}
        busy={busy}
        pending={direct.isPending}
        refreshRooms={() => { void q.refetch(); }}
        onCloseActive={(peer) => {
          const room = activeRooms.find((x) => x.peer === peer);
          if (room) direct.mutate({ data: { type: "close", id: room.id, peer } });
        }}
        send={(peer, rounds, name) =>
          direct.mutate(
            { data: { type: "send", peer, rounds } },
            { onSuccess: () => setDelivered({ name, rounds }) },
          )
        }
      />
    );
  return (
    <>
      <div className={launcher ? "game-hero" : ""}>
        {launcher && (
          <div className="game-copy">
            <span className="invite-kicker">
              <FileHeart size={16} />
              TWO STRANGERS
            </span>
            <h2>{t("ui.launch")}</h2>
            <p>{t("ui.subtitle")}</p>
          </div>
        )}
        <div className="game-triggers">
          {launcher}
          <Dialog open={open} onOpenChange={show}>
            <DialogTrigger asChild>
              <Button className="quick-invite">
                <Send className="size-4" />
                {t(launcher ? "ui.quick" : "room.send")}
              </Button>
            </DialogTrigger>
            <DialogContent className={sheet}>
              <Compose draft={draft} busy={busy} />
            </DialogContent>
          </Dialog>
        </div>
      </div>
      <div id="game-inbox" className="scroll-mt-24">
        {!!q.data?.length && !q.isError && (
          <h2 className="mb-3 flex items-center gap-2 font-sans text-lg font-bold">
            {t("ui.inbox")}
            <span className="invite-index">{q.data.length}</span>
          </h2>
        )}
        {q.isError ? (
          <button className="block p-2" onClick={() => q.refetch()}>
            {t("room.retry")}
          </button>
        ) : (
          q.data?.map((room) => <Request room={room} key={room.id} />)
        )}
      </div>
    </>
  );
}
