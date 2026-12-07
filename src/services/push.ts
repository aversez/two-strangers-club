import { supabase } from "@/integrations/supabase/client";
import { unwrap } from "@/lib/errors";

export type PushStatus = "enabled" | "disabled" | "not-configured" | "unsupported" | "open-in-new-tab" | "denied";

const TOKEN_KEY = "ts-push-token";
const WORKER_PATH = "/firebase-messaging-sw.js";

function firebaseConfig() {
  const appId: string | undefined = import.meta.env["VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_APP_ID"];
  const config = {
    apiKey: import.meta.env["VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_WEB_API_KEY"] as string | undefined,
    projectId: import.meta.env["VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_PROJECT_ID"] as string | undefined,
    appId,
    messagingSenderId: appId?.split(":")[1],
  };
  const vapidKey: string | undefined = import.meta.env["VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_VAPID_KEY"];
  if (!config.apiKey || !config.projectId || !config.appId || !config.messagingSenderId || !vapidKey) return null;
  return { config: config as Record<"apiKey" | "projectId" | "appId" | "messagingSenderId", string>, vapidKey };
}

function savedToken(): string | null {
  return window.localStorage.getItem(TOKEN_KEY);
}

/** Whether this device currently receives push notifications, without asking the browser for anything. */
export function pushStatus(): PushStatus {
  if (!firebaseConfig()) return "not-configured";
  if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  return Notification.permission === "granted" && savedToken() ? "enabled" : "disabled";
}

async function deviceToken(): Promise<string | null> {
  const firebase = firebaseConfig();
  if (!firebase) return null;
  const [{ getApps, initializeApp }, { getMessaging, getToken, isSupported }] = await Promise.all([import("firebase/app"), import("firebase/messaging")]);
  if (!(await isSupported())) return null;
  const query = new URLSearchParams(firebase.config).toString();
  const serviceWorkerRegistration = await navigator.serviceWorker.register(`${WORKER_PATH}?${query}`);
  const app = getApps()[0] ?? initializeApp(firebase.config);
  return (await getToken(getMessaging(app), { vapidKey: firebase.vapidKey, serviceWorkerRegistration })) || null;
}

/** Call from a click: browsers only ask for permission after a user action, and never inside an embedded preview. */
export async function enablePush(): Promise<PushStatus> {
  const status = pushStatus();
  if (status === "not-configured" || status === "unsupported" || status === "denied") return status;
  if (window.top !== window.self) return "open-in-new-tab";
  const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
  if (permission !== "granted") return "denied";
  const token = await deviceToken();
  if (!token) return "unsupported";
  unwrap(await supabase.rpc("register_push_token", { _token: token }));
  window.localStorage.setItem(TOKEN_KEY, token);
  return "enabled";
}

/** Keeps an enabled device registered: the browser may hand out a new registration over time. */
export async function refreshPush(): Promise<void> {
  if (pushStatus() !== "enabled") return;
  const token = await deviceToken();
  if (!token) return;
  const previous = savedToken();
  unwrap(await supabase.rpc("register_push_token", { _token: token }));
  if (previous && previous !== token) await supabase.rpc("remove_push_token", { _token: previous });
  window.localStorage.setItem(TOKEN_KEY, token);
}

/** Stops push on this device; also used when signing out so the next person on it gets nothing. */
export async function disablePush(): Promise<void> {
  const token = savedToken();
  if (!token) return;
  window.localStorage.removeItem(TOKEN_KEY);
  await supabase.rpc("remove_push_token", { _token: token });
}
