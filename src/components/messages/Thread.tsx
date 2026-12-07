import { Link } from "@tanstack/react-router";
import { ArrowLeft, Flag, SendHorizontal } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";

import { DemoBadge } from "@/components/common/controls";
import { MemberAvatar } from "@/components/members/MemberAvatar";
import { ReportDialog } from "@/components/members/MemberDialogs";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import type { ConversationSummary } from "@/domain/social";
import { useMe } from "@/hooks/use-club";
import { useMarkConversationRead, useMessages, useSendMessage, useThreadRealtime } from "@/hooks/use-social";
import { useI18n } from "@/i18n";
import { clockTime } from "@/lib/time";
import { cn } from "@/lib/utils";
import { setTyping } from "@/services/messages";

const TYPING_SIGNAL_MS = 3000;
const TYPING_VISIBLE_MS = 5000;

export function Thread({ conversation }: { conversation: ConversationSummary }) {
  const me = useMe();
  const { t, locale, formatDate } = useI18n();
  const messages = useMessages(conversation.id);
  const send = useSendMessage(conversation.id);
  const markRead = useMarkConversationRead(conversation.id);
  const [body, setBody] = useState("");
  const [peerTyping, setPeerTyping] = useState(false);
  const lastTypingSignal = useRef(0);
  const bottom = useRef<HTMLDivElement>(null);

  useThreadRealtime(conversation.id, setPeerTyping);

  // The typing hint fades on its own when no further signal arrives.
  useEffect(() => {
    if (!peerTyping) return;
    const timer = window.setTimeout(() => setPeerTyping(false), TYPING_VISIBLE_MS);
    return () => window.clearTimeout(timer);
  }, [peerTyping]);

  const list = messages.data ?? [];
  const last = list[list.length - 1];
  const lastId = last?.id;
  const lastAt = last?.created_at;
  const lastFromOther = last ? last.sender_profile_id !== me.entityId : false;
  const { mutate: markReadNow } = markRead;

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
    if (lastAt && lastFromOther) markReadNow(lastAt);
  }, [lastId, lastAt, lastFromOther, markReadNow, peerTyping]);

  const signalTyping = () => {
    const now = Date.now();
    if (now - lastTypingSignal.current < TYPING_SIGNAL_MS) return;
    lastTypingSignal.current = now;
    void setTyping(me.entityId, conversation.id, true);
  };

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    const text = body.trim();
    if (!text || send.isPending) return;
    lastTypingSignal.current = 0;
    send.mutate(text, { onSuccess: () => setBody("") });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submit();
    }
  };

  const lastOwn = [...list].reverse().find((message) => message.sender_profile_id === me.entityId);
  const seen = Boolean(lastOwn && conversation.other_last_read_at && conversation.other_last_read_at >= lastOwn.created_at);

  return (
    <section aria-label={conversation.other_name} className="flex h-[calc(100dvh-13rem)] min-h-[24rem] flex-col rounded-3xl border bg-card lg:h-[calc(100dvh-15rem)]">
      <header className="grid grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-3 border-b px-4 py-3">
        <Button asChild variant="ghost" size="icon" className="lg:hidden">
          <Link to="/messages" aria-label={t("messages.back")}>
            <ArrowLeft />
          </Link>
        </Button>
        <MemberAvatar name={conversation.other_name} path={conversation.other_avatar} className="size-10 max-lg:col-start-2" />
        <p className="flex min-w-0 items-center gap-2">
          <Link to="/members/$memberId" params={{ memberId: conversation.other_id }} className="truncate font-medium hover:underline">
            {conversation.other_name}
          </Link>
          {conversation.other_is_demo && <DemoBadge />}
        </p>
      </header>

      <div className="flex-1 space-y-2 overflow-y-auto px-4 py-5" aria-live="polite">
        {messages.isPending ? (
          <Skeleton className="h-24 rounded-2xl" />
        ) : list.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">{t("messages.first")}</p>
        ) : (
          list.map((message, index) => {
            const mine = message.sender_profile_id === me.entityId;
            const previous = list[index - 1];
            const newDay = !previous || new Date(previous.created_at).toDateString() !== new Date(message.created_at).toDateString();
            return (
              <div key={message.id}>
                {newDay && <p className="py-3 text-center text-xs text-muted-foreground">{formatDate(message.created_at)}</p>}
                <div data-testid="chat-message" className={cn("flex items-end gap-1", mine ? "justify-end" : "justify-start")}>
                  <div className={cn("max-w-[80%] rounded-2xl px-4 py-2.5 text-sm", mine ? "bg-foreground text-background" : "bg-accent")}>
                    <p className="whitespace-pre-line break-words">{message.body}</p>
                    <p className={cn("mt-1 text-[0.65rem]", mine ? "text-background/60" : "text-muted-foreground")}>{clockTime(message.created_at, locale)}</p>
                  </div>
                  {!mine && (
                    <ReportDialog
                      targetId={message.sender_profile_id}
                      content={{ kind: "message", id: message.id }}
                      trigger={
                        <Button type="button" variant="ghost" size="icon" className="size-7 text-muted-foreground/60 hover:text-foreground" aria-label={t("messages.report")}>
                          <Flag className="size-3.5" />
                        </Button>
                      }
                    />
                  )}
                </div>
              </div>
            );
          })
        )}
        {seen && <p className="text-right text-xs text-muted-foreground">{t("messages.seen")}</p>}
        {peerTyping && <p className="text-xs text-muted-foreground">{t("messages.typing", { name: conversation.other_name })}</p>}
        <div ref={bottom} />
      </div>

      <form onSubmit={submit} className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2 border-t p-3">
        <label htmlFor="message-body" className="sr-only">
          {t("messages.placeholder")}
        </label>
        <Textarea
          id="message-body"
          rows={1}
          maxLength={4000}
          value={body}
          placeholder={t("messages.placeholder")}
          onChange={(event) => {
            setBody(event.target.value);
            if (event.target.value.trim()) signalTyping();
          }}
          onKeyDown={onKeyDown}
          className="max-h-32 min-h-10 resize-none rounded-2xl"
        />
        <Button type="submit" size="icon" className="rounded-full" aria-label={t("common.send")} disabled={!body.trim() || send.isPending}>
          <SendHorizontal />
        </Button>
      </form>
    </section>
  );
}
