export type Entry = { id: string; handle: string; at: number; score: number };
export function leaderboard(entries: Entry[], start: number, minutes: number) {
  const seen = new Set<string>(),
    totals = new Map<string, number>();
  for (const e of entries) {
    const handle = e.handle.trim().replace(/^@/, "").toLowerCase();
    if (
      !handle ||
      !e.id.trim() ||
      seen.has(e.id.trim()) ||
      !Number.isSafeInteger(e.score) ||
      e.score <= 0 ||
      !Number.isFinite(e.at) ||
      !(e.at >= start && e.at < start + minutes * 60000)
    )
      continue;
    seen.add(e.id.trim());
    totals.set(handle, (totals.get(handle) ?? 0) + e.score);
  }
  const sorted = Array.from(totals, ([handle, score]) => ({
    handle,
    score,
  })).sort((a, b) => b.score - a.score);
  return sorted.map((row, i) => ({
    ...row,
    tied:
      sorted[i - 1]?.score === row.score || sorted[i + 1]?.score === row.score,
  }));
}
