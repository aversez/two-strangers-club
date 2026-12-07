import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { MemberAvatar } from "@/components/members/MemberAvatar";
import { NOTIFICATION_TYPES, type NotificationItem, type NotificationType } from "@/domain/social";
import { useI18n } from "@/i18n";
import { timeAgo } from "@/lib/time";
import { cn } from "@/lib/utils";

function isKnownType(type: string): type is NotificationType {
  return (NOTIFICATION_TYPES as readonly string[]).includes(type);
}

/** Notifications of a kind this version of the app can describe. */
export function isKnownNotification(item: NotificationItem): boolean {
  return isKnownType(item.type);
}

/** Wraps a notification in a link to the place it is about. */
function NotificationLink({ item, className, onOpen, children }: { item: NotificationItem; className: string; onOpen: () => void; children: ReactNode }) {
  if (item.entity_type === "conversation" && item.entity_id) {
    return (
      <Link to="/messages" search={{ c: item.entity_id }} className={className} data-unread={item.read_at === null} onClick={onOpen}>
        {children}
      </Link>
    );
  }
  if (item.entity_type === "event") {
    const linkProps = { className, "data-unread": item.read_at === null, onClick: onOpen };
    return item.entity_id ? (
      <Link to="/experiences/$eventId" params={{ eventId: item.entity_id }} {...linkProps}>
        {children}
      </Link>
    ) : (
      <Link to="/experiences" {...linkProps}>
        {children}
      </Link>
    );
  }
  if (item.entity_type === "presence") {
    return (
      <Link to="/nearby" className={className} data-unread={item.read_at === null} onClick={onOpen}>
        {children}
      </Link>
    );
  }
  if (item.entity_type === "membership") {
    return (
      <Link to="/membership" className={className} data-unread={item.read_at === null} onClick={onOpen}>
        {children}
      </Link>
    );
  }
  if (item.type === "new_follower" && item.actor_id) {
    return (
      <Link to="/members/$memberId" params={{ memberId: item.actor_id }} className={className} data-unread={item.read_at === null} onClick={onOpen}>
        {children}
      </Link>
    );
  }
  const tab = item.type === "connection_request" ? "received" : item.type === "connection_question" ? "sent" : item.type === "connection_accepted" ? "connected" : null;
  if (tab) {
    return (
      <Link to="/connections" search={{ tab }} className={className} data-unread={item.read_at === null} onClick={onOpen}>
        {children}
      </Link>
    );
  }
  return (
    <Link to="/community" className={className} data-unread={item.read_at === null} onClick={onOpen}>
      {children}
    </Link>
  );
}

/** One notification: who, what, when, and a marker while it is unread. Used by the inbox page and the bell panel. */
export function NotificationRow({ item, onOpen, className }: { item: NotificationItem; onOpen: () => void; className?: string }) {
  const { t, locale } = useI18n();
  // Booking, membership and payment news comes from the club itself, not from a member.
  const name = item.entity_type === "event" || item.entity_type === "membership" ? "TWO STRANGERS" : (item.actor_name ?? t("notif.someone"));
  const isNew = item.read_at === null;
  return (
    <NotificationLink item={item} onOpen={onOpen} className={cn("relative grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 transition-colors hover:bg-accent/60", isNew && "bg-accent/40", className)}>
      {isNew && <span aria-hidden="true" className="absolute inset-y-3 left-0 w-1 rounded-r-full bg-champagne" />}
      <MemberAvatar name={name} path={item.actor_avatar} className="size-10" />
      <div className="min-w-0">
        <p className={cn("text-sm", isNew && "font-medium")}>{isKnownType(item.type) ? t(`notif.type.${item.type}`, { name }) : null}</p>
        {item.preview && <p className="truncate text-sm text-muted-foreground">{item.preview}</p>}
        <p className="mt-0.5 text-xs text-muted-foreground">
          <time dateTime={item.created_at}>{timeAgo(item.created_at, locale)}</time>
        </p>
      </div>
      {isNew && <span className="rounded-full bg-champagne px-2 py-0.5 text-[0.65rem] font-semibold text-background">{t("notif.new")}</span>}
    </NotificationLink>
  );
}
