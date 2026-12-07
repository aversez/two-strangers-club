import { createFileRoute, Link } from "@tanstack/react-router";
import { MessageCircle, Plus, Users } from "lucide-react";

import { DemoBadge, EmptyState, PageHeader } from "@/components/common/controls";
import { MemberAvatar } from "@/components/members/MemberAvatar";
import { NewGroupDialog } from "@/components/messages/GroupDialogs";
import { Thread } from "@/components/messages/Thread";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useMe } from "@/hooks/use-club";
import { useConversations } from "@/hooks/use-social";
import { useI18n } from "@/i18n";
import { timeAgo } from "@/lib/time";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/_app/messages")({
  validateSearch: (search: Record<string, unknown>): { c?: string } => {
    const conversationId = search["c"];
    return typeof conversationId === "string" && /^[0-9a-f-]{36}$/i.test(conversationId) ? { c: conversationId } : {};
  },
  head: () => ({ meta: [{ title: "Messages — TWO STRANGERS" }, { name: "robots", content: "noindex" }] }),
  component: MessagesPage,
});

function MessagesPage() {
  const me = useMe();
  const { t, locale } = useI18n();
  const { c: activeId } = Route.useSearch();
  const conversations = useConversations();
  const list = conversations.data ?? [];
  const active = list.find((conversation) => conversation.id === activeId) ?? null;

  return (
    <div>
      <PageHeader
        title={t("messages.title")}
        subtitle={t("messages.subtitle")}
        action={
          <NewGroupDialog
            trigger={
              <Button variant="outline" className="rounded-full">
                <Plus /> {t("messages.group_new")}
              </Button>
            }
          />
        }
      />
      {conversations.isPending ? (
        <Skeleton className="h-72 rounded-3xl" />
      ) : conversations.isError ? (
        <EmptyState title={t("common.error")} action={<Button onClick={() => void conversations.refetch()}>{t("common.retry")}</Button>} />
      ) : list.length === 0 ? (
        <EmptyState
          icon={<MessageCircle />}
          title={t("messages.empty_title")}
          text={t("messages.empty_text")}
          action={
            <Button asChild className="rounded-full px-6">
              <Link to="/connections" search={{ tab: "connected" }}>
                {t("messages.go_connections")}
              </Link>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
          <nav aria-label={t("messages.list_label")} className={cn("h-fit rounded-3xl border bg-card p-2", active && "hidden lg:block")}>
            <ul>
              {list.map((conversation) => {
                const isGroup = conversation.kind === "group";
                const name = isGroup ? (conversation.title ?? t("messages.group")) : (conversation.other_name ?? t("notif.someone"));
                const lastText = conversation.last_message || (conversation.last_has_audio ? t("messages.voice") : conversation.last_has_photo ? t("messages.photo") : null);
                const lastSender = conversation.last_sender_id === me.entityId ? t("messages.you") : isGroup ? conversation.last_sender_name : null;
                const isIncomingRequest = conversation.request_status === "pending" && !conversation.requested_by_me;
                const preview = lastText ? `${lastSender ? `${lastSender}: ` : ""}${lastText}` : t("messages.first");
                return (
                  <li key={conversation.id}>
                    <Link
                      to="/messages"
                      search={{ c: conversation.id }}
                      data-testid="conversation-link"
                      className={cn("grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl px-3 py-3 transition-colors hover:bg-accent", conversation.id === activeId && "bg-accent")}
                    >
                      {isGroup ? (
                        <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-full border bg-accent text-champagne">
                          <Users className="size-4" />
                        </span>
                      ) : (
                        <MemberAvatar name={name} path={conversation.other_avatar} className="size-11" />
                      )}
                      <div className="min-w-0">
                        <p className="flex items-center gap-2">
                          <span className="truncate font-medium">{name}</span>
                          {conversation.other_is_demo && <DemoBadge />}
                          {isIncomingRequest && <span className="shrink-0 rounded-full border border-champagne px-2 py-0.5 text-[0.65rem] font-medium">{t("messages.request_badge")}</span>}
                        </p>
                        <p className={cn("truncate text-sm", conversation.unread_count > 0 ? "text-foreground" : "text-muted-foreground")}>{preview}</p>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        {conversation.last_message_at && <span className="text-[0.65rem] text-muted-foreground">{timeAgo(conversation.last_message_at, locale)}</span>}
                        {conversation.unread_count > 0 && (
                          <span aria-label={t("messages.unread", { count: conversation.unread_count })} className="rounded-full bg-champagne px-2 py-0.5 text-[0.65rem] font-semibold text-background">
                            {conversation.unread_count}
                          </span>
                        )}
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          {active ? (
            <Thread key={active.id} conversation={active} />
          ) : (
            <div className="hidden lg:block">
              <EmptyState icon={<MessageCircle />} title={t("messages.select")} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
