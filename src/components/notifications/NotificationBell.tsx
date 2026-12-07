import { Link } from "@tanstack/react-router";
import { Bell } from "lucide-react";
import { useState } from "react";

import { isKnownNotification, NotificationRow } from "@/components/notifications/NotificationItems";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { useMarkAllNotificationsRead, useMarkNotificationRead, useNotifications } from "@/hooks/use-social";
import { useI18n } from "@/i18n";

const PANEL_SIZE = 6;

/** Bell with the unread count; opens a panel of the most recent notifications. */
export function NotificationBell() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const notifications = useNotifications();
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();
  const all = (notifications.data ?? []).filter(isKnownNotification);
  const unread = all.filter((item) => item.read_at === null).length;
  const recent = all.slice(0, PANEL_SIZE);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="ghost" size="icon" className="relative" aria-label={unread > 0 ? t("notif.bell_unread", { count: unread }) : t("nav.notifications")} data-testid="notification-bell">
          <Bell />
          {unread > 0 && <span className="absolute right-0 top-0 rounded-full bg-champagne px-1.5 py-0.5 text-[0.625rem] font-semibold leading-none text-background">{unread > 99 ? "99+" : unread}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(24rem,calc(100vw-1.5rem))] rounded-3xl p-0" data-testid="notification-panel">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b px-5 py-4">
          <h2 className="font-display text-xl">{t("notif.title")}</h2>
          {unread > 0 && (
            <Button type="button" variant="ghost" size="sm" disabled={markAll.isPending} onClick={() => markAll.mutate(undefined)}>
              {t("notif.mark_all")}
            </Button>
          )}
        </div>
        {notifications.isPending ? (
          <div className="p-5">
            <Skeleton className="h-24 rounded-2xl" />
          </div>
        ) : notifications.isError ? (
          <div className="px-5 py-8 text-center">
            <p className="text-sm text-muted-foreground">{t("common.error")}</p>
            <Button type="button" variant="outline" size="sm" className="mt-3 rounded-full" onClick={() => void notifications.refetch()}>
              {t("common.retry")}
            </Button>
          </div>
        ) : recent.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-muted-foreground">{t("notif.empty")}</p>
        ) : (
          <ul className="max-h-[60dvh] divide-y overflow-y-auto">
            {recent.map((item) => (
              <li key={item.id}>
                <NotificationRow
                  item={item}
                  className="px-5 py-3"
                  onOpen={() => {
                    setOpen(false);
                    if (item.read_at === null) markRead.mutate(item.id);
                  }}
                />
              </li>
            ))}
          </ul>
        )}
        <div className="border-t p-2">
          <Button asChild variant="ghost" className="w-full rounded-full">
            <Link to="/notifications" onClick={() => setOpen(false)}>
              {t("notif.see_all")}
            </Link>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
