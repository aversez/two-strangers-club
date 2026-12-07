const STEPS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["minute", 60],
  ["hour", 3600],
  ["day", 86400],
  ["week", 604800],
];

/** "3 hours ago" style label in the given language; falls back to a date after four weeks. */
export function timeAgo(iso: string, locale: string, now: number = Date.now()): string {
  const seconds = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (seconds >= 4 * 604800) return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));
  const formatter = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  let unit: Intl.RelativeTimeFormatUnit = "second";
  let size = 1;
  for (const [stepUnit, stepSize] of STEPS) {
    if (seconds >= stepSize) {
      unit = stepUnit;
      size = stepSize;
    }
  }
  return formatter.format(-Math.floor(seconds / size), unit);
}

export function clockTime(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}
