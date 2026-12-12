import type { GAME_MODES } from "./catalog";
export type Mode = (typeof GAME_MODES)[number];
export const presets: Record<Mode, readonly [number, number, number]> = {
  solo: [1, 3, 60],
  duo: [2, 14, 180],
  group: [4, 6, 90],
  club: [8, 8, 120],
  party: [6, 10, 60],
};
export type Vote = "yes" | "no" | "talk";
export function approvedRounds(
  votes: Vote[][],
  players: number,
  rounds: number,
) {
  if (players < 1 || votes.length !== players) return [];
  return Array.from({ length: rounds }, (_, i) => i).filter((i) =>
    votes.every((row) => row[i] === "yes"),
  );
}
export function displayTime(ms: number) {
  const s = Math.ceil(Math.max(0, ms) / 1000);
  return [Math.floor(s / 60), s % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
