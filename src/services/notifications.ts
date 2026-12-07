import type { NotificationItem, NotificationPreferenceType } from "@/domain/social";
import { supabase } from "@/integrations/supabase/client";
import { unwrap } from "@/lib/errors";

export async function fetchNotifications(): Promise<NotificationItem[]> {
  return (unwrap(await supabase.rpc("notifications_feed", {})) ?? []) as unknown as NotificationItem[];
}

export async function markNotificationRead(id: string): Promise<void> {
  unwrap(await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id).is("read_at", null));
}

export async function markAllNotificationsRead(entityId: string): Promise<void> {
  unwrap(await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("profile_id", entityId).is("read_at", null));
}

/** Types the member switched off. Everything else is on. */
export async function fetchDisabledNotificationTypes(): Promise<string[]> {
  const rows = unwrap(await supabase.from("notification_preferences").select("type, enabled")) ?? [];
  return rows.filter((row) => !row.enabled).map((row) => row.type);
}

export async function setNotificationPreference(entityId: string, type: NotificationPreferenceType, enabled: boolean): Promise<void> {
  unwrap(await supabase.from("notification_preferences").upsert({ profile_id: entityId, type, enabled, updated_at: new Date().toISOString() }, { onConflict: "profile_id,type" }));
}
