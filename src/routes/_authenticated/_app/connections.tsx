import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { Bookmark, Inbox, Send, ShieldOff, Users } from "lucide-react";
import { useState, type ReactNode } from "react";

import { DemoBadge, EmptyState, PageHeader } from "@/components/common/controls";
import { Invitations, InviteHistory, ConnectionCodes } from "@/components/members/Invitations";
import { MemberAvatar } from "@/components/members/MemberAvatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import type { MemberCard } from "@/domain/types";
import { useBlocked, useConnections, useMe, useRemoveConnection, useRequests, useRespondRequest, useSavedCards, useUnblockMember } from "@/hooks/use-club";
import { useStartConversation } from "@/hooks/use-social";
import { useI18n } from "@/i18n";
import type { TranslationKey } from "@/i18n/en";
import type { RequestWithCard } from "@/services/members";

const TABS = ["received", "sent", "connected", "invitations", "saved", "blocked"] as const;
type TabKey = (typeof TABS)[number];

export const Route = createFileRoute("/_authenticated/_app/connections")({
  validateSearch: (search: Record<string, unknown>): { tab?: TabKey } => {
    const tab = search["tab"];
    return typeof tab === "string" && (TABS as readonly string[]).includes(tab) ? { tab: tab as TabKey } : {};
  },
  head: () => ({ meta: [{ title: "Connections — TWO STRANGERS" }] }),
  component: ConnectionsPage,
});

function ListSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-28 rounded-3xl" />
      <Skeleton className="h-28 rounded-3xl" />
    </div>
  );
}

function MemberHeading({ card, meta }: { card: MemberCard | null; meta?: string }) {
  const { t } = useI18n();
  if (!card) return <p className="text-sm text-muted-foreground">{t("member.not_found_title")}</p>;
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4">
      <MemberAvatar name={card.display_name} path={card.avatar_url} className="size-14" />
      <div className="min-w-0">
        <p className="flex items-center gap-2">
          <Link to="/members/$memberId" params={{ memberId: card.id }} className="truncate font-display text-2xl leading-tight hover:text-champagne">
            {card.display_name}
          </Link>
          {card.is_demo && <DemoBadge />}
        </p>
        <p className="truncate text-sm text-muted-foreground">{[card.city, meta].filter(Boolean).join(" · ")}</p>
      </div>
    </div>
  );
}

function Quote({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.18em] text-muted-foreground">{label}</p>
      <p className="mt-1 whitespace-pre-line text-sm leading-relaxed">{children}</p>
    </div>
  );
}

const STATUS_KEY: Record<string, TranslationKey> = {
  pending: "conn.s_pending",
  info_requested: "conn.s_info_requested",
  accepted: "conn.s_accepted",
  declined: "conn.s_declined",
  ignored: "conn.s_ignored",
  withdrawn: "conn.s_withdrawn",
};

function RequestCard({ item }: { item: RequestWithCard }) {
  const { t, formatDate } = useI18n();
  const respond = useRespondRequest();
  const [composing, setComposing] = useState(false);
  const [message, setMessage] = useState("");
  const { request, direction, other } = item;
  const open = request.status === "pending" || request.status === "info_requested";
  const received = direction === "received";
  const act = (action: Parameters<typeof respond.mutate>[0]["action"], text?: string) =>
    respond.mutate(text === undefined ? { requestId: request.id, action } : { requestId: request.id, action, message: text }, { onSuccess: () => (setComposing(false), setMessage("")) });
  const canCompose = received ? request.status === "pending" : request.status === "info_requested";

  return (
    <article data-testid="request-card" className="space-y-5 rounded-3xl border bg-card p-6">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <MemberHeading card={other} meta={formatDate(request.created_at)} />
        <span className="rounded-full bg-secondary px-3 py-1 text-xs">{t(STATUS_KEY[request.status] ?? "conn.s_pending")}</span>
      </div>
      <div className="space-y-4">
        <Quote label={received ? t("conn.why") : t("conn.your_intro")}>{request.why}</Quote>
        {request.in_common && <Quote label={t("conn.in_common")}>{request.in_common}</Quote>}
        {request.looking_for && <Quote label={t("conn.looking_for")}>{request.looking_for}</Quote>}
        {request.response_message && <Quote label={received ? t("conn.you_asked") : t("conn.they_asked")}>{request.response_message}</Quote>}
        {request.sender_reply && <Quote label={t("conn.reply_label")}>{request.sender_reply}</Quote>}
      </div>
      {open && composing && (
        <div className="space-y-3">
          <Textarea rows={3} maxLength={600} aria-label={received ? t("conn.ask_more") : t("conn.reply")} placeholder={received ? t("conn.ask_placeholder") : t("conn.reply_placeholder")} value={message} onChange={(e) => setMessage(e.target.value)} />
          <div className="flex gap-2">
            <Button size="sm" className="rounded-full" disabled={respond.isPending || !message.trim()} onClick={() => act(received ? "request_info" : "reply", message)}>
              {t("common.send")}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setComposing(false)}>
              {t("common.cancel")}
            </Button>
          </div>
        </div>
      )}
      {open && !composing && (
        <div className="flex flex-wrap gap-2">
          {received ? (
            <>
              <Button className="rounded-full px-6" disabled={respond.isPending} onClick={() => act("accept")}>
                {t("conn.accept")}
              </Button>
              {canCompose && (
                <Button variant="outline" className="rounded-full" onClick={() => setComposing(true)}>
                  {t("conn.ask_more")}
                </Button>
              )}
              <Button variant="outline" className="rounded-full" disabled={respond.isPending} onClick={() => act("decline")}>
                {t("conn.decline")}
              </Button>
              <Button variant="ghost" className="rounded-full" disabled={respond.isPending} onClick={() => act("ignore")}>
                {t("conn.ignore")}
              </Button>
            </>
          ) : (
            <>
              {canCompose && (
                <Button className="rounded-full px-6" onClick={() => setComposing(true)}>
                  {t("conn.reply")}
                </Button>
              )}
              <Button variant="outline" className="rounded-full" disabled={respond.isPending} onClick={() => act("withdraw")}>
                {t("conn.withdraw")}
              </Button>
            </>
          )}
        </div>
      )}
    </article>
  );
}

function ConnectionsPage() {
  const me = useMe();
  const { t, formatDate } = useI18n();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const requests = useRequests(me.entityId);
  const connections = useConnections(me.entityId);
  const saved = useSavedCards();
  const blocked = useBlocked();
  const removeConnection = useRemoveConnection();
  const startConversation = useStartConversation();
  const router = useRouter();
  const openConversation = (memberId: string) => startConversation.mutate(memberId, { onSuccess: (conversationId) => void router.navigate({ to: "/messages", search: { c: conversationId } }) });
  const unblock = useUnblockMember();

  const received = (requests.data ?? []).filter((r) => r.direction === "received" && r.request.status !== "ignored");
  const sent = (requests.data ?? []).filter((r) => r.direction === "sent");
  const openReceived = received.filter((r) => r.request.status === "pending" || r.request.status === "info_requested").length;
  const labels: Record<TabKey, string> = {
    received: t("conn.tab_received") + (openReceived ? ` (${openReceived})` : ""),
    sent: t("conn.tab_sent"),
    connected: t("conn.tab_connections"),
    invitations: t("invite.history"),
    saved: t("conn.tab_saved"),
    blocked: t("conn.tab_blocked"),
  };

  return (
    <div>
      <PageHeader title={t("conn.title")} subtitle={t("conn.subtitle")} />
      {me.status==="approved"&&<div className="mb-5 grid gap-3 sm:grid-cols-2"><ConnectionCodes/><Invitations history={false}/></div>}
      <Tabs value={search.tab ?? "received"} onValueChange={(tab) => void navigate({ to: ".", search: { tab: tab as TabKey } })}>
        <div className="-mx-5 overflow-x-auto px-5">
          <TabsList className="h-auto rounded-full p-1">
            {TABS.map((tab) => (
              <TabsTrigger key={tab} value={tab} className="min-h-12 rounded-full px-4 py-2">
                {labels[tab]}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        <TabsContent value="received" className="mt-6 space-y-4">
          {requests.isPending ? <ListSkeleton /> : received.length === 0 ? <EmptyState icon={<Inbox />} title={t("conn.empty_received")} /> : received.map((item) => <RequestCard key={item.request.id} item={item} />)}
        </TabsContent>
        <TabsContent value="sent" className="mt-6 space-y-4">
          {requests.isPending ? (
            <ListSkeleton />
          ) : sent.length === 0 ? (
            <EmptyState
              icon={<Send />}
              title={t("conn.empty_sent")}
              action={
                <Button asChild className="rounded-full">
                  <Link to="/discover">{t("nav.discover")}</Link>
                </Button>
              }
            />
          ) : (
            sent.map((item) => <RequestCard key={item.request.id} item={item} />)
          )}
        </TabsContent>
        <TabsContent value="connected" className="mt-6 space-y-4">
          {connections.isPending ? (
            <ListSkeleton />
          ) : (connections.data ?? []).length === 0 ? (
            <EmptyState icon={<Users />} title={t("conn.empty_connections")} />
          ) : (
            (connections.data ?? []).map((card) => (
              <article key={card.id} data-testid="connection-card" className="grid gap-4 rounded-3xl border bg-card p-6 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                <MemberHeading card={card} {...(card.profession ? { meta: card.profession } : {})} />
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" className="rounded-full" disabled={startConversation.isPending} onClick={() => openConversation(card.id)}>
                    {t("conn.message")}
                  </Button>
                  <Button variant="ghost" className="rounded-full" disabled={removeConnection.isPending} onClick={() => removeConnection.mutate(card.id)}>
                    {t("common.remove")}
                  </Button>
                </div>
              </article>
            ))
          )}
        </TabsContent>
        <TabsContent value="invitations" className="mt-6"><InviteHistory/></TabsContent>
        <TabsContent value="saved" className="mt-6 space-y-4">
          {saved.isPending ? (
            <ListSkeleton />
          ) : (saved.data ?? []).length === 0 ? (
            <EmptyState icon={<Bookmark />} title={t("conn.empty_saved")} />
          ) : (
            (saved.data ?? []).map((card) => (
              <article key={card.id} className="grid gap-4 rounded-3xl border bg-card p-6 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                <MemberHeading card={card} {...(card.profession ? { meta: card.profession } : {})} />
                <Button asChild variant="outline" className="rounded-full">
                  <Link to="/members/$memberId" params={{ memberId: card.id }}>
                    {t("common.view_profile")}
                  </Link>
                </Button>
              </article>
            ))
          )}
        </TabsContent>
        <TabsContent value="blocked" className="mt-6 space-y-3">
          {blocked.isPending ? (
            <ListSkeleton />
          ) : (blocked.data ?? []).length === 0 ? (
            <EmptyState icon={<ShieldOff />} title={t("conn.empty_blocked")} />
          ) : (
            (blocked.data ?? []).map((member) => (
              <article key={member.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-2xl border bg-card px-5 py-4">
                <div className="min-w-0">
                  <p className="truncate font-medium">{member.display_name}</p>
                  <p className="text-xs text-muted-foreground">{formatDate(member.blocked_at)}</p>
                </div>
                <Button variant="outline" size="sm" className="rounded-full" disabled={unblock.isPending} onClick={() => unblock.mutate(member.id)}>
                  {t("conn.unblock")}
                </Button>
              </article>
            ))
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
