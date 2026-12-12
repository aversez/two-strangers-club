export type SafetyContext = {
  kind: "event" | "visit" | "meeting" | "invite";
  id: string;
  title: string;
  host: boolean;
  until: number;
};
export const defaults = { before: 60, event: 240, qr: 120 };
export function minutes(value: unknown, fallback: number) {
  return typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 1440
    ? value
    : fallback;
}
export function bookingUntil(
  e: {
    starts_at: string;
    ends_at: string | null;
    status: string;
    is_demo: boolean;
    moderation_state: string;
  },
  now: number,
  before: number,
  duration: number,
  arrival: string | null,
) {
  const start = Date.parse(e.starts_at),
    end = e.ends_at ? Date.parse(e.ends_at) : start + duration * 60000;
  const checked = arrival !== null && Date.parse(arrival) <= now;
  return e.status === "published" &&
    !e.is_demo &&
    e.moderation_state === "visible" &&
    Number.isFinite(start) &&
    end > start &&
    now < end &&
    (checked || now >= start - before * 60000)
    ? end
    : 0;
}
export function recentUntil(start: number, now: number, duration: number) {
  const end = start + duration * 60000;
  return start <= now && now < end ? end : 0;
}
export function matchesShortcut(key: string, e: KeyboardEvent) {
  if (
    !/^(Alt|Ctrl|Meta)\+Shift\+[A-Z0-9]$/.test(key) ||
    e.repeat ||
    e.isComposing ||
    e.defaultPrevented ||
    !e.shiftKey
  )
    return false;
  if (
    e.target instanceof Element &&
    e.target.closest(
      'input,textarea,select,[contenteditable],[role="textbox"],[role="dialog"]',
    )
  )
    return false;
  const [mod, , letter] = key.split("+");
  return (
    e.altKey === (mod === "Alt") &&
    e.ctrlKey === (mod === "Ctrl") &&
    e.metaKey === (mod === "Meta") &&
    e.code === (/\d/.test(letter!) ? "Digit" : "Key") + letter
  );
}
