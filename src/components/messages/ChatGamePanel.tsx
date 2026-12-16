import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Gamepad2, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/i18n";
import { useMe } from "@/hooks/use-club";
import type { ConversationSummary, ConversationMember } from "@/domain/social";
import { roundRemaining, type ChatGameAction } from "@/domain/chat-game";
import { chatGame } from "@/lib/chat-game.functions";
import { ReportDialog } from "@/components/members/MemberDialogs";
import { ScenarioEditor } from "@/components/events/ScenarioEditor";
import { displayTime } from "@/domain/brief";
import { briefRequests } from "@/lib/room.functions";

export function ChatGamePanel({ conversation, members = [] }: { conversation: ConversationSummary; members?: ConversationMember[] }) {
  const { t,locale } = useI18n();
  const [now,setNow]=useState(Date.now);
  const timerLabel={en:"Suggested time remaining",de:"Empfohlene Restzeit",ro:"Timp recomandat rămas"}[locale];
  const withdrawResumeLabel={en:"Withdraw resume consent",de:"Zustimmung zur Fortsetzung zurückziehen",ro:"Retrage acordul de reluare"}[locale];
  const me = useMe();
  const cache = useQueryClient();
  const [open, show] = useState(false);
  const [questions, setQuestions] = useState("");
  const [durations, setDurations] = useState<number[] | undefined>();
  const [answer, setAnswer] = useState("");
  const [noticeFailed, setNoticeFailed] = useState(false);
  const queryKey = ["chat-game", conversation.id, me.userId, me.entityId];
  const query = useQuery({
    queryKey,
    queryFn: () => chatGame({ data: {type:"get",conversation:conversation.id} }),
    // Active sessions stay responsive; idle chats do not generate constant server/database work.
    refetchInterval: (q) => {
      const current = q.state.data?.game;
      return current && !["finished", "stopped"].includes(current.status) ? 3000 : open ? 15000 : 60000;
    },
    refetchIntervalInBackground: false,
    refetchOnWindowFocus:true,
    retry:false,
  });
  const game = query.isError ? null : query.data?.game;
  useEffect(()=>{setNow(Date.now());if(!open||game?.status!=="playing")return;const timer=window.setInterval(()=>setNow(Date.now()),500);return()=>window.clearInterval(timer);},[open,game?.status,query.dataUpdatedAt]);
  const serverNow=(query.data?.serverNow??query.dataUpdatedAt)+Math.max(0,now-query.dataUpdatedAt);
  const remaining=game?roundRemaining(game,serverNow):null;
  const actor = query.data?.me ?? me.entityId;
  const live = !!game && !["finished","stopped"].includes(game.status);
  const approved = useQuery({
    queryKey:["chat-game-approved",conversation.id,me.entityId],
    queryFn:() => briefRequests({ data:{type:"list"} }),
    enabled:open && !live && conversation.kind === "direct",
    retry:false,
  });
  const existing = approved.data?.find((r) => !r.external && r.peer === conversation.other_id && r.expires > Date.now() && r.answer?.some((v) => v === "yes"));
  const mutate = useMutation({
    mutationFn:(data:ChatGameAction) => chatGame({data}),
    onMutate:async () => { await cache.cancelQueries({queryKey}); },
    onSuccess: (result, input) => {
      cache.setQueryData(queryKey,result);
      if (input.type === "create") {
        setQuestions("");
        setDurations(undefined);
        setNoticeFailed(result.noticeSent === false);
        void cache.invalidateQueries({queryKey:["messages",conversation.id]});
        void cache.invalidateQueries({queryKey:["conversations"]});
      }
      if (input.type === "answer") setAnswer("");
    },
    onError:() => {void query.refetch();},
    onSettled:() => {void cache.invalidateQueries({queryKey});},
  });
  useEffect(() => { if (game?.id && game.status === "invited") show(true); }, [game?.id,game?.status]);
  useEffect(() => {setAnswer("");}, [game?.id,game?.index]);
  const name = (id:string) => id === actor ? t("chatGame.me") : members.find((m) => m.id === id)?.name ?? (conversation.other_id === id ? conversation.other_name : null) ?? t("notif.someone");
  const prompts = questions.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  const current = game?.rounds[game.index] ?? [];
  const answered = current.some((a) => a.member === actor);
  const pending = mutate.isPending;
  const act = (type:"accept"|"pause"|"resume"|"stop") => {
    if (!game) return;
    if (type === "stop" && !window.confirm(t("chatGame.stopConfirm"))) return;
    mutate.mutate({type,conversation:conversation.id,id:game.id});
  };
  return <section className="shrink-0 border-b" aria-label={t("chatGame.title")}>
    <button type="button" className="flex min-h-11 w-full items-center gap-2 px-4 py-2 text-left text-sm font-semibold" aria-expanded={open} onClick={() => show(!open)}>
      <Gamepad2 className="size-5 shrink-0 text-champagne" />
      {t("chatGame.title")}
      {live && game && <span className="ml-auto text-xs text-muted-foreground">{game.status === "invited" ? t("chatGame.ready",{n:game.accepted.length,total:game.players.length}) : game.status === "paused" ? t("chatGame.paused") : t("chatGame.round",{n:game.index+1,total:game.prompts.length})}</span>}
      <ChevronDown className={`ml-auto size-4 shrink-0 ${open ? "rotate-180" : ""}`} />
    </button>
    {open && <div className="max-h-[42dvh] space-y-3 overflow-y-auto overscroll-contain px-4 pb-4 text-sm">
      {(query.isError || mutate.isError) && <div role="alert" className="rounded-xl border p-2">{t("chatGame.error")} <Button type="button" size="sm" variant="outline" onClick={() => {mutate.reset();void query.refetch();}}>{t("chatGame.refresh")}</Button></div>}
      {noticeFailed && <p role="status">{t("chatGame.noticeFail")}</p>}
      {!game && query.isPending && <p>{t("common.loading")}</p>}
      {!live && !query.isError && !query.isPending && <div className="space-y-2 rounded-xl border p-3">
        {game && <p className="font-semibold">{t("chatGame.ended")}</p>}
        <h3 className="font-semibold">{t("chatGame.create")}</h3>
        <p>{t("chatGame.consent")}</p>
        <p className="text-xs text-muted-foreground">{t("chatGame.textOnly")}</p>
        <ScenarioEditor chat mode={conversation.kind === "direct" ? "duo" : "group"} people={conversation.kind === "direct" ? 2 : Math.max(2,Math.min(32,conversation.member_count))} count={5} apply={rounds=>{ if (questions.trim() && !window.confirm(t("library.replace"))) return; setQuestions(rounds.map(r=>r.title).join("\n")); setDurations(rounds.map(r=>r.seconds)); }}/>
        {existing && <Button type="button" variant="outline" size="sm" onClick={() => {setDurations(undefined); setQuestions(existing.rounds.filter((_,i) => existing.answer?.[i] === "yes").map((r) => r.title).join("\n"));}}>{t("chatGame.import")}</Button>}
        <label className="block">{t("chatGame.prompt")}
          <Textarea rows={3} value={questions} maxLength={2300} onChange={(e) => {setQuestions(e.target.value);setDurations(undefined);}} />
        </label>
        <Button type="button" className="w-full" disabled={pending || !prompts.length || prompts.length>14 || prompts.some((p) => p.length>160)} onClick={() => mutate.mutate({type:"create",conversation:conversation.id,prompts,suggestedSeconds:durations})}>{t("chatGame.invite")}</Button>
      </div>}
      {game?.status === "invited" && <div className="space-y-2 rounded-xl border p-3">
        <h3 className="font-semibold">{t("chatGame.waiting")}</h3>
        <p>{t("chatGame.consent")}</p>
        <ol className="list-decimal space-y-1 pl-5">{game.prompts.map((p,i) => <li key={i} className="break-words">{p}</li>)}</ol>
        <p role="status">{t("chatGame.ready",{n:game.accepted.length,total:game.players.length})}</p>
        <div className="flex flex-wrap gap-2">{game.players.map((id) => <span key={id} className="rounded-full border px-2 py-1 text-xs">{name(id)} · {game.accepted.includes(id) ? t("brief.yes") : t("chatGame.waiting")}</span>)}</div>
        {!game.accepted.includes(actor) && <Button type="button" disabled={pending} onClick={() => act("accept")}>{t("chatGame.join")}</Button>}
        <Button type="button" variant="outline" disabled={pending} onClick={() => act("stop")}>{t("room.decline")}</Button>
      </div>}
      {game && ["playing","paused"].includes(game.status) && <div className="space-y-3 rounded-xl border p-3">
        <p className="text-xs font-semibold text-muted-foreground">{t("chatGame.round",{n:game.index+1,total:game.prompts.length})}</p>
        <h3 className="break-words text-base font-semibold">{game.prompts[game.index]}</h3>
        {game.suggestedSeconds?.[game.index] && <p className="text-xs text-muted-foreground">{t("library.chatEstimate",{time:displayTime(game.suggestedSeconds[game.index]!*1000)})}</p>}
        {remaining!==null&&<p className="font-semibold tabular-nums text-champagne" aria-live="off">{timerLabel}: {displayTime(remaining)}</p>}
        <progress className="h-1 w-full" value={current.length} max={game.players.length}/>
        <p role="status">{t("chatGame.responses",{n:current.length,total:game.players.length})}</p>
        <p className="text-xs text-muted-foreground">{t("chatGame.reveal")}</p>
        {game.status === "paused" ? <p role="status">{t("library.resumeConsent",{n:game.resumeReady?.length ?? 0,total:game.players.length})}</p> : answered ? <p>{t("chatGame.waitAnswer")}</p> : <>
          <label className="block">{t("chatGame.answer")}
            <Textarea value={answer} maxLength={500} rows={2} onChange={(e) => setAnswer(e.target.value)} />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={pending || !answer.trim()} onClick={() => mutate.mutate({type:"answer",conversation:conversation.id,id:game.id,round:game.index,text:answer,skipped:false})}>{t("chatGame.submit")}</Button>
            <Button type="button" variant="outline" disabled={pending} onClick={() => mutate.mutate({type:"answer",conversation:conversation.id,id:game.id,round:game.index,text:"",skipped:true})}>{t("chatGame.skip")}</Button>
          </div>
        </>}
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => act(game.status === "paused" && !game.resumeReady?.includes(actor) ? "resume" : "pause")}>{game.status === "paused" && game.resumeReady?.includes(actor) ? withdrawResumeLabel : t(game.status === "paused" ? "brief.resume" : "brief.pause")}</Button>
          <Button type="button" size="sm" variant="destructive" disabled={pending} onClick={() => act("stop")}>{t("brief.stop")}</Button>
        </div>
      </div>}
      {live && game && <details className="rounded-xl border p-3"><summary className="cursor-pointer font-semibold">{t("library.safety")}</summary><p className="mt-2 text-xs text-muted-foreground">{t("library.consent")}</p><div className="mt-2 flex flex-wrap gap-2">{game.players.filter(id=>id!==actor).map(id=><ReportDialog key={id} targetId={id} trigger={<Button type="button" size="sm" variant="outline">{t("library.reportMember",{name:name(id)})}</Button>}/>)}</div></details>}
      {game && game.index > 0 && <div className="space-y-2">
        {game.rounds.slice(0,game.index).map((round,i) => <details key={i} open={i === game.index-1} className="rounded-xl border p-3">
          <summary className="cursor-pointer break-words font-semibold">{game.prompts[i]}</summary>
          {round.map((a) => <p key={a.member} className="mt-2 break-words"><strong>{name(a.member)}: </strong>{a.skipped ? t("chatGame.skipped") : a.text}</p>)}
        </details>)}
      </div>}
    </div>}
  </section>;
}
