import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { pushContent } from "@/lib/push-content";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/firebase_messaging";
const WINDOW_MS = 2 * 60_000;
const BATCH = 20;

export interface PushDispatchResult {
  configured: boolean;
  sent: number;
}

/** Sends one push; returns false when the device registration is no longer valid. */
async function sendToDevice(headers: Record<string, string>, token: string, data: Record<string, string>): Promise<boolean> {
  const response = await fetch(`${GATEWAY_URL}/v1/projects/_/messages:send`, {
    method: "POST",
    headers,
    // Data-only: the app's own worker shows the notification and opens the in-app path.
    body: JSON.stringify({ message: { token, data, webpush: { headers: { Urgency: "high" } } } }),
  });
  if (response.ok) return true;
  const errorBody = await response.text();
  if (response.status === 404 || (response.status === 400 && errorBody.includes("INVALID_ARGUMENT"))) return false;
  throw new Error(`Push request failed [${response.status}]: ${errorBody}`);
}

/**
 * Delivers the notifications the database just created for actions of this member.
 * Each notification is claimed first, so it is pushed at most once.
 */
export async function dispatchPendingPush(actorProfileId: string): Promise<PushDispatchResult> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const connectionKey = process.env["FIREBASE_MESSAGING_API_KEY"];
  if (!lovableKey || !connectionKey) return { configured: false, sent: 0 };
  const headers = { Authorization: `Bearer ${lovableKey}`, "X-Connection-Api-Key": connectionKey, "Content-Type": "application/json" };

  const claimed = await supabaseAdmin
    .from("notifications")
    .update({ pushed_at: new Date().toISOString() })
    .eq("actor_profile_id", actorProfileId)
    .is("pushed_at", null)
    .gte("created_at", new Date(Date.now() - WINDOW_MS).toISOString())
    .select("id, profile_id, type, actor_profile_id, entity_id")
    .limit(BATCH);
  if (claimed.error) throw new Error(claimed.error.message);
  const notifications = claimed.data ?? [];
  if (notifications.length === 0) return { configured: true, sent: 0 };

  const recipientIds = [...new Set(notifications.map((notification) => notification.profile_id))];
  const [devices, recipients, actor] = await Promise.all([
    supabaseAdmin.from("push_tokens").select("token, profile_id").in("profile_id", recipientIds),
    supabaseAdmin.from("profiles").select("id, preferred_locale").in("id", recipientIds),
    supabaseAdmin.rpc("entity_name", { _profile_id: actorProfileId }),
  ]);
  if (devices.error) throw new Error(devices.error.message);
  const localeOf = new Map((recipients.data ?? []).map((profile) => [profile.id, profile.preferred_locale]));

  let sent = 0;
  const stale: string[] = [];
  for (const notification of notifications) {
    const content = pushContent(notification, actor.data ?? null, localeOf.get(notification.profile_id) ?? null);
    if (!content) continue;
    for (const device of (devices.data ?? []).filter((row) => row.profile_id === notification.profile_id)) {
      try {
        if (await sendToDevice(headers, device.token, { ...content, tag: notification.id })) sent += 1;
        else stale.push(device.token);
      } catch (error) {
        console.error("[push]", error instanceof Error ? error.message : error);
      }
    }
  }
  if (stale.length > 0) await supabaseAdmin.from("push_tokens").delete().in("token", stale);
  return { configured: true, sent };
}
