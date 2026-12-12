import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Flag, ImagePlus, Mic, SendHorizontal, SmilePlus, Trash2, Users, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { toast } from "sonner";

import { DemoBadge } from "@/components/common/controls";
import { MemberAvatar } from "@/components/members/MemberAvatar";
import { ReportDialog } from "@/components/members/MemberDialogs";
import { GroupMembersDialog } from "@/components/messages/GroupDialogs";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { MESSAGE_REACTION_EMOJI, MESSAGE_REACTIONS, type ChatMessage, type ConversationSummary, type MessageReactionKind } from "@/domain/social";
import { useMe, useSettings } from "@/hooks/use-club";
import { useChatPhotoUrl, useConversationMembers, useMarkConversationRead, useMessages, useReactToMessage, useRespondMessageRequest, useSendMessage, useThreadRealtime } from "@/hooks/use-social";
import { useVoiceRecorder } from "@/hooks/use-voice-recorder";
import { useI18n } from "@/i18n";
import { formatDuration } from "@/lib/social-text";
import { clockTime } from "@/lib/time";
import { cn } from "@/lib/utils";
import { isValidPhoto } from "@/services/me";
import { setTyping, signedChatPhotoUrl, type VoiceClip } from "@/services/messages";

const TYPING_SIGNAL_MS = 3000;
const TYPING_VISIBLE_MS = 5000;

function ChatPhoto({ path, alt }: { path: string; alt: string }) {
  const url = useChatPhotoUrl(path);
  if (!url) return <Skeleton className="mb-2 aspect-[4/3] w-56 max-w-full rounded-xl" />;
  return (
    <a href={url} target="_blank" rel="noreferrer" className="mb-2 block">
      <img src={url} alt={alt} loading="lazy" data-testid="chat-photo" className="max-h-80 w-auto max-w-full rounded-xl object-cover" />
    </a>
  );
}

/** A voice message: a private recording only the people in the conversation can play. */
function VoiceNote({ path, seconds, label }: { path: string; seconds: number | null; label: string }) {
  const cachedUrl = useChatPhotoUrl(path);
  const [freshUrl, setFreshUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const url = freshUrl ?? cachedUrl;
  async function retry() {
    setLoading(true);
    try {
      const next = await signedChatPhotoUrl(path);
      setFreshUrl(next);
      setFailed(!next);
    } catch { setFailed(true); }
    finally { setLoading(false); }
  }
  if (!url || failed) return (
    <div className="flex flex-wrap items-center gap-2" data-testid="voice-message">
      <Mic className="size-4" aria-hidden="true" />
      <span>{label}{seconds !== null ? " · " + formatDuration(seconds) : ""}</span>
      <Button type="button" size="sm" variant="outline" aria-label="Retry audio" disabled={loading} onClick={() => void retry()}>
        {loading ? "…" : "↻"}
      </Button>
    </div>
  );
  return (
    <div className="mb-1 flex items-center gap-2" data-testid="voice-message">
      <audio controls preload="metadata" src={url} aria-label={label} onError={() => setFailed(true)} className="h-10 w-56 min-w-0 max-w-full" />
      {seconds !== null && <span className="shrink-0 text-xs tabular-nums opacity-70">{formatDuration(seconds)}</span>}
    </div>
  );
}

/** Reaction chips under a message plus the picker; choosing your current reaction again withdraws it. */
function MessageReactions({ message, mine, entityId, onReact }: { message: ChatMessage; mine: boolean; entityId: string; onReact: (kind: MessageReactionKind | null) => void }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const own = message.reactions.find((reaction) => reaction.profile_id === entityId)?.kind ?? null;
  const counts = useMemo(() => MESSAGE_REACTIONS.map((kind) => ({ kind, count: message.reactions.filter((reaction) => reaction.kind === kind).length })).filter((entry) => entry.count > 0), [message.reactions]);
  const choose = (kind: MessageReactionKind) => {
    setOpen(false);
    onReact(own === kind ? null : kind);
  };

  return (
    <div className={cn("flex items-center gap-1", mine && "flex-row-reverse")}>
      {counts.map(({ kind, count }) => (
        <button
          key={kind}
          type="button"
          data-testid="message-reaction"
          aria-pressed={own === kind}
          aria-label={t("messages.reaction_count", { emoji: MESSAGE_REACTION_EMOJI[kind], count })}
          onClick={() => choose(kind)}
          className={cn("rounded-full border px-2 py-0.5 text-xs transition-colors hover:bg-accent", own === kind && "border-champagne bg-accent")}
        >
          {MESSAGE_REACTION_EMOJI[kind]} {count > 1 ? count : ""}
        </button>
      ))}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button type="button" variant="ghost" size="icon" className="size-7 text-muted-foreground/60 hover:text-foreground" aria-label={t("messages.react")}>
            <SmilePlus className="size-3.5" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align={mine ? "end" : "start"} className="flex w-auto gap-1 rounded-full p-1.5">
          {MESSAGE_REACTIONS.map((kind) => (
            <button key={kind} type="button" aria-label={MESSAGE_REACTION_EMOJI[kind]} aria-pressed={own === kind} onClick={() => choose(kind)} className={cn("size-9 rounded-full text-lg transition-colors hover:bg-accent", own === kind && "bg-accent")}>
              {MESSAGE_REACTION_EMOJI[kind]}
            </button>
          ))}
        </PopoverContent>
      </Popover>
    </div>
  );
}

export function Thread({ conversation }: { conversation: ConversationSummary }) {
  const me = useMe();
  const { t, locale, formatDate } = useI18n();
  const messages = useMessages(conversation.id);
  const send = useSendMessage(conversation.id);
  const markRead = useMarkConversationRead(conversation.id);
  const react = useReactToMessage(conversation.id);
  const respond = useRespondMessageRequest(conversation.id);
  const navigate = useNavigate();
  const { data: settings } = useSettings();
  const fileInput = useRef<HTMLInputElement>(null);
  const [giftPicker, setGiftPicker] = useState(false);
  const [body, setBody] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [voiceDraft, setVoiceDraft] = useState<VoiceClip | null>(null);
  const voicePreview = useMemo(() => voiceDraft ? URL.createObjectURL(voiceDraft.blob) : null, [voiceDraft]);
  useEffect(() => () => { if (voicePreview) URL.revokeObjectURL(voicePreview); }, [voicePreview]);
  useEffect(() => setVoiceDraft(null), [conversation.id]);
  const [peerTyping, setPeerTyping] = useState(false);
  const lastTypingSignal = useRef(0);
  const bottom = useRef<HTMLDivElement>(null);

  const isGroup = conversation.kind === "group";
  const name = isGroup ? (conversation.title ?? t("messages.group")) : (conversation.other_name ?? t("notif.someone"));
  const members = useConversationMembers(conversation.id, isGroup);
  const senderName = (profileId: string) => (isGroup ? (members.data?.find((member) => member.id === profileId)?.name ?? t("notif.someone")) : name);

  useThreadRealtime(conversation.id, setPeerTyping);

  const recorder = useVoiceRecorder(
    settings?.voiceMaxSeconds ?? 120,
    (voice) => setVoiceDraft(voice),
    (problem) => void toast.error(t(problem === "denied" ? "messages.voice_denied" : "messages.voice_unsupported")),
  );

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

  // A message request: the recipient answers first, the sender waits after the allowed first message(s).
  const isRequest = conversation.request_status === "pending";
  const awaitingMyAnswer = isRequest && !conversation.requested_by_me;
  const ownCount = list.filter((message) => message.sender_profile_id === me.entityId).length;
  const waitingForAnswer = isRequest && conversation.requested_by_me && ownCount >= (settings?.requestMessageLimit ?? 1);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
    // Opening a request must not show "Seen" to the sender before it is accepted.
    if (lastAt && lastFromOther && !awaitingMyAnswer) markReadNow(lastAt);
  }, [lastId, lastAt, lastFromOther, markReadNow, peerTyping, awaitingMyAnswer]);

  const photoPreview = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo]);
  useEffect(() => () => void (photoPreview && URL.revokeObjectURL(photoPreview)), [photoPreview]);

  const pickPhoto = (file: File | undefined) => {
    if (!file) return;
    if (!isValidPhoto(file)) return void toast.error(t("error.PHOTO_INVALID"));
    setPhoto(file);
  };

  const signalTyping = () => {
    const now = Date.now();
    if (now - lastTypingSignal.current < TYPING_SIGNAL_MS) return;
    lastTypingSignal.current = now;
    void setTyping(me.entityId, conversation.id, true);
  };

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    const text = body.trim();
    if ((!text && !photo) || send.isPending) return;
    lastTypingSignal.current = 0;
    send.mutate(
      { body: text, photo },
      {
        onSuccess: () => {
          setBody("");
          setPhoto(null);
        },
      },
    );
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submit();
    }
  };

  const lastOwn = [...list].reverse().find((message) => message.sender_profile_id === me.entityId);
  const seen = Boolean(!isGroup && lastOwn && conversation.other_last_read_at && conversation.other_last_read_at >= lastOwn.created_at);

  return (
    <section aria-label={name} className="flex h-[calc(100dvh-13rem)] min-h-[24rem] flex-col rounded-3xl border bg-card lg:h-[calc(100dvh-15rem)]">
      <header className="grid grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-3 border-b px-4 py-3">
        <Button asChild variant="ghost" size="icon" className="lg:hidden">
          <Link to="/messages" aria-label={t("messages.back")}>
            <ArrowLeft />
          </Link>
        </Button>
        {isGroup ? (
          <>
            <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full border bg-accent text-champagne max-lg:col-start-2">
              <Users className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate font-medium">{name}</p>
              <GroupMembersDialog
                conversation={conversation}
                trigger={
                  <button type="button" className="text-xs text-muted-foreground hover:text-foreground hover:underline" data-testid="group-members-button">
                    {t("messages.group_members", { count: conversation.member_count })}
                  </button>
                }
              />
            </div>
          </>
        ) : (
          <>
            <MemberAvatar name={name} path={conversation.other_avatar} className="size-10 max-lg:col-start-2" />
            <p className="flex min-w-0 items-center gap-2">
              {conversation.other_id ? (
                <Link to="/members/$memberId" params={{ memberId: conversation.other_id }} className="truncate font-medium hover:underline">
                  {name}
                </Link>
              ) : (
                <span className="truncate font-medium">{name}</span>
              )}
              {conversation.other_is_demo && <DemoBadge />}
            </p>
          </>
        )}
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
                    {isGroup && !mine && <p className="mb-0.5 text-xs font-medium text-champagne">{senderName(message.sender_profile_id)}</p>}
                    {message.image_path && <ChatPhoto path={message.image_path} alt={t("messages.photo_alt", { name: mine ? t("messages.you") : senderName(message.sender_profile_id) })} />}
                    {message.audio_path && <VoiceNote path={message.audio_path} seconds={message.audio_seconds} label={t("messages.voice_from", { name: mine ? t("messages.you") : senderName(message.sender_profile_id) })} />}
                    {message.body && <p className="whitespace-pre-line break-words">{message.body}</p>}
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
                {!isRequest && <MessageReactions message={message} mine={mine} entityId={me.entityId} onReact={(kind) => react.mutate({ messageId: message.id, kind })} />}
              </div>
            );
          })
        )}
        {seen && <p className="text-right text-xs text-muted-foreground">{t("messages.seen")}</p>}
        {peerTyping && <p className="text-xs text-muted-foreground">{isGroup ? t("messages.typing_group") : t("messages.typing", { name })}</p>}
        <div ref={bottom} />
      </div>

      {awaitingMyAnswer ? (
        <div className="border-t p-4" data-testid="message-request">
          <p className="text-sm font-medium">{t("messages.request_title", { name })}</p>
          <p className="mt-1 text-sm text-muted-foreground">{t("messages.request_text")}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button type="button" className="rounded-full px-6" disabled={respond.isPending} onClick={() => respond.mutate(true)}>
              {t("messages.request_accept")}
            </Button>
            <Button type="button" variant="outline" className="rounded-full px-6" disabled={respond.isPending} onClick={() => respond.mutate(false, { onSuccess: () => void navigate({ to: "/messages" }) })}>
              {t("messages.request_decline")}
            </Button>
          </div>
        </div>
      ) : waitingForAnswer ? (
        <p className="border-t p-4 text-sm text-muted-foreground" data-testid="message-request-waiting">
          {t("messages.request_waiting", { name })}
        </p>
      ) : (
        <form onSubmit={submit} className="border-t p-3">
          {isRequest && <p className="mb-2 px-1 text-xs text-muted-foreground">{t("messages.request_hint", { name })}</p>}
          {!isRequest && !isGroup && (
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <Button type="button" variant="ghost" size="sm" aria-expanded={giftPicker} onClick={() => setGiftPicker(!giftPicker)}>
                {t("messages.symbolic_gift")}
              </Button>
              {giftPicker && (["🌹", "💌", "✨"] as const).map((symbol, index) => (
                <Button type="button" variant="outline" key={symbol} disabled={send.isPending}
                  aria-label={t((["messages.gift_rose", "messages.gift_letter", "messages.gift_spark"] as const)[index]!)}
                  onClick={() => send.mutate({ body: symbol, photo: null }, { onSuccess: () => setGiftPicker(false) })}>
                  {symbol}
                </Button>
              ))}
            </div>
          )}
          {photoPreview && (
            <div className="mb-2 flex items-center gap-2">
              <img src={photoPreview} alt={t("messages.photo_preview")} className="size-16 rounded-xl object-cover" />
              <Button type="button" variant="ghost" size="icon" aria-label={t("community.remove_photo")} onClick={() => setPhoto(null)}>
                <X />
              </Button>
            </div>
          )}
          {voiceDraft && voicePreview ? (
            <div className="flex flex-wrap items-center gap-2" data-testid="voice-draft">
              <Button type="button" variant="ghost" size="icon" aria-label={t("messages.voice_cancel")} disabled={send.isPending} onClick={() => setVoiceDraft(null)}><Trash2 /></Button>
              <audio controls src={voicePreview} aria-label={t("messages.voice_record")} className="h-10 min-w-0 max-w-full flex-1" />
              <span className="text-xs tabular-nums">{formatDuration(voiceDraft.seconds)}</span>
              <Button type="button" size="icon" aria-label={t("messages.voice_send")} disabled={send.isPending} onClick={() => send.mutate({ body: "", photo: null, voice: voiceDraft }, { onSuccess: () => setVoiceDraft(null) })}><SendHorizontal /></Button>
            </div>
          ) : recorder.recording ? (
            <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2" data-testid="voice-recording">
              <Button type="button" variant="ghost" size="icon" className="rounded-full" aria-label={t("messages.voice_cancel")} onClick={recorder.cancel}>
                <Trash2 />
              </Button>
              <p className="flex items-center gap-2 text-sm" role="status">
                <span aria-hidden="true" className="size-2 animate-pulse rounded-full bg-destructive" />
                {t("messages.voice_recording", { time: formatDuration(recorder.seconds), max: formatDuration(settings?.voiceMaxSeconds ?? 120) })}
              </p>
              <Button type="button" size="icon" className="rounded-full" aria-label={t("messages.voice_send")} disabled={recorder.seconds < 1} onClick={recorder.send}>
                <SendHorizontal />
              </Button>
            </div>
          ) : (
          <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-end gap-2">
            <input
              ref={fileInput}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
              data-testid="chat-photo-input"
              onChange={(event) => {
                pickPhoto(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
            <Button type="button" variant="ghost" size="icon" className={cn("rounded-full", isRequest && "invisible")} disabled={isRequest} aria-label={t("messages.add_photo")} onClick={() => fileInput.current?.click()}>
              <ImagePlus />
            </Button>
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
                if (event.target.value.trim() && !isRequest) signalTyping();
              }}
              onKeyDown={onKeyDown}
              className="col-start-2 max-h-32 min-h-10 resize-none rounded-2xl"
            />
            {!body.trim() && !photo && !isRequest ? (
              <Button type="button" size="icon" variant="outline" className="rounded-full" aria-label={t("messages.voice_record")} disabled={send.isPending} onClick={() => void recorder.start()}>
                <Mic />
              </Button>
            ) : (
              <Button type="submit" size="icon" className="rounded-full" aria-label={t("common.send")} disabled={(!body.trim() && !photo) || send.isPending}>
                <SendHorizontal />
              </Button>
            )}
          </div>
          )}
        </form>
      )}
    </section>
  );
}
