import type { Presence, PresenceInput } from "@/domain/presence";

/** Whole minutes until a check-in ends by itself; 0 once it is over. */
export function minutesLeft(expiresAt: string, now: number = Date.now()): number {
  return Math.max(0, Math.ceil((new Date(expiresAt).getTime() - now) / 60_000));
}

export function isPresenceActive(presence: Pick<Presence, "expires_at"> | null | undefined, now: number = Date.now()): boolean {
  return !!presence && new Date(presence.expires_at).getTime() > now;
}

/** A place needs a name and a city of 2-80 characters each. Mirrors `start_presence`. */
export function isPlaceValid(input: Pick<PresenceInput, "placeName" | "city">): boolean {
  const name = input.placeName.trim().length;
  const city = input.city.trim().length;
  return name >= 2 && name <= 80 && city >= 2 && city <= 80;
}

/** "1 h 20 min" style text for the time a check-in still runs. */
export function durationParts(minutes: number): { hours: number; minutes: number } {
  return { hours: Math.floor(minutes / 60), minutes: minutes % 60 };
}
