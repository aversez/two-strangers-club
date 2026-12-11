import { NOTIFICATION_TYPES, type NotificationType } from "@/domain/social";
import { DEFAULT_LOCALE, isLocale, translate } from "@/i18n";

export interface PushContent {
  title: string;
  body: string;
  /** In-app path opened when the notification is tapped; always starts with "/". */
  path: string;
}

const CONVERSATION_TYPES: readonly NotificationType[] = ["message", "message_request", "message_request_accepted", "group_added"];
const EVENT_TYPES: readonly NotificationType[] = ["booking_confirmed", "booking_awaiting_payment", "booking_declined", "event_cancelled", "event_location_ready"];
const CONNECTION_TABS: Partial<Record<NotificationType, string>> = { connection_request: "received", connection_question: "sent", connection_accepted: "connected" };
const UUID = /^[0-9a-f-]{36}$/i;

function isNotificationType(type: string): type is NotificationType {
  return (NOTIFICATION_TYPES as readonly string[]).includes(type);
}

/**
 * What a push notification says and where it leads. It never carries message or post text,
 * so nothing private shows on a lock screen. Returns null for types the app does not know.
 */
export function pushContent(notification: { type: string; actor_profile_id: string | null; entity_id: string | null }, actorName: string | null, locale: string | null): PushContent | null {
  if (!isNotificationType(notification.type)) return null;
  const language = isLocale(locale) ? locale : DEFAULT_LOCALE;
  const name = actorName?.trim() || translate(language, "notif.someone");
  const body = translate(language, `notif.type.${notification.type}`, { name });
  const tab = CONNECTION_TABS[notification.type];
  let path = "/community";
  if (CONVERSATION_TYPES.includes(notification.type)) path = notification.entity_id && UUID.test(notification.entity_id) ? `/messages?c=${notification.entity_id}` : "/messages";
  else if (EVENT_TYPES.includes(notification.type)) path = notification.entity_id && UUID.test(notification.entity_id) ? `/experiences/${notification.entity_id}` : "/experiences";
  else if (notification.type === "membership_changed" || notification.type === "concierge_update") path = "/membership";
  else if (notification.type === "presence_invite" || notification.type === "presence_invite_accepted") path = "/nearby";
  else if (notification.type === "payment_refunded") path = "/notifications";
  else if (tab) path = `/connections?tab=${tab}`;
  else if (notification.type === "new_follower") path = notification.actor_profile_id && UUID.test(notification.actor_profile_id) ? `/members/${notification.actor_profile_id}` : "/notifications";
  return { title: "TWO STRANGERS", body, path };
}
