import { createFileRoute } from "@tanstack/react-router";
import { Bell, BellRing } from "lucide-react";

import { EmptyState, PageHeader } from "@/components/common/controls";
import { isKnownNotification, NotificationRow } from "@/components/notifications/NotificationItems";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { NOTIFICATION_PREFERENCE_TYPES } from "@/domain/social";
import { usePushDevice } from "@/hooks/use-push";
import { useDisabledNotificationTypes, useMarkAllNotificationsRead, useMarkNotificationRead, useNotifications, useSetNotificationPreference } from "@/hooks/use-social";
import { useI18n } from "@/i18n";
import type { TranslationKey } from "@/i18n/en";
import type { PushStatus } from "@/services/push";

export const Route = createFileRoute("/_authenticated/_app/notifications")({
  head: () => ({ meta: [{ title: "Notifications — TWO STRANGERS" }, { name: "robots", content: "noindex" }] }),
  component: NotificationsPage,
});

const PUSH_HINT: Record<PushStatus, TranslationKey> = {
  enabled: "push.hint_enabled",
  disabled: "push.hint_disabled",
  denied: "push.hint_denied",
  unsupported: "push.hint_unsupported",
  "open-in-new-tab": "push.hint_new_tab",
  "not-configured": "push.hint_not_configured",
};

/** Switches push notifications on or off for the phone or browser in use. */
function PushDeviceCard() {
  const { t } = useI18n();
  const { status, enable, disable } = usePushDevice();
  const shown = enable.data && enable.data !== "enabled" && status !== "enabled" ? enable.data : status;
  const canEnable = shown === "disabled" || shown === "open-in-new-tab";
  return (
    <section aria-labelledby="push-title" className="rounded-3xl border bg-card p-6" data-testid="push-card">
      <h2 id="push-title" className="flex items-center gap-2 text-2xl">
        <BellRing className="size-5 text-champagne" /> {t("push.title")}
      </h2>
      {shown === null ? (
        <Skeleton className="mt-4 h-16 rounded-2xl" />
      ) : (
        <>
          <p className="mt-1 text-sm text-muted-foreground" data-testid="push-hint">
            {t(PUSH_HINT[shown])}
          </p>
          {shown === "enabled" ? (
            <Button variant="outline" className="mt-4 rounded-full" disabled={disable.isPending} onClick={() => disable.mutate()}>
              {t("push.disable")}
            </Button>
          ) : canEnable ? (
            <Button className="mt-4 rounded-full px-6" disabled={enable.isPending} onClick={() => enable.mutate()}>
              {t("push.enable")}
            </Button>
          ) : null}
          {enable.isError && <p className="mt-3 text-sm text-destructive">{t("push.failed")}</p>}
        </>
      )}
    </section>
  );
}

function NotificationsPage() {
  const { t } = useI18n();
  const notifications = useNotifications();
  const disabled = useDisabledNotificationTypes();
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();
  const setPreference = useSetNotificationPreference();
  const list = (notifications.data ?? []).filter(isKnownNotification);
  const unread = list.filter((item) => item.read_at === null).length;

  return (
    <div>
      <PageHeader
        title={t("notif.title")}
        subtitle={t("notif.subtitle")}
        {...(unread > 0
          ? {
              action: (
                <Button variant="outline" className="rounded-full" disabled={markAll.isPending} onClick={() => markAll.mutate(undefined)}>
                  {t("notif.mark_all")}
                </Button>
              ),
            }
          : {})}
      />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
          {notifications.isPending ? (
            <Skeleton className="h-64 rounded-3xl" />
          ) : list.length === 0 ? (
            <EmptyState icon={<Bell />} title={t("notif.empty")} />
          ) : (
            <ul className="divide-y rounded-3xl border bg-card">
              {list.map((item) => (
                <li key={item.id}>
                  <NotificationRow item={item} onOpen={() => item.read_at === null && markRead.mutate(item.id)} className="px-5 py-4 first:rounded-t-3xl last:rounded-b-3xl" />
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="h-fit space-y-6">
        <PushDeviceCard />
        <aside aria-labelledby="notif-prefs" className="rounded-3xl border bg-card p-6">
          <h2 id="notif-prefs" className="text-2xl">
            {t("notif.prefs_title")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{t("notif.prefs_text")}</p>
          {disabled.isPending ? (
            <Skeleton className="mt-5 h-40 rounded-2xl" />
          ) : (
            <ul className="mt-5 space-y-4">
              {NOTIFICATION_PREFERENCE_TYPES.map((type) => (
                <li key={type} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                  <Label htmlFor={`pref-${type}`} className="text-sm font-normal">
                    {t(`notif.pref.${type}`)}
                  </Label>
                  <Switch id={`pref-${type}`} checked={!(disabled.data ?? []).includes(type)} disabled={setPreference.isPending} onCheckedChange={(enabled) => setPreference.mutate({ type, enabled })} />
                </li>
              ))}
            </ul>
          )}
        </aside>
        </div>
      </div>
    </div>
  );
}
