import type { Mention } from "@/domain/social";

export interface TextSegment {
  text: string;
  /** Set when the segment is an `@Name` mention of that member. */
  mentionId?: string;
}

/** Splits a post or comment into plain text and `@Name` mentions of the members the server confirmed. */
export function mentionSegments(body: string, mentions: Mention[]): TextSegment[] {
  const byLength = [...mentions].filter((mention) => mention.name.length > 0).sort((a, b) => b.name.length - a.name.length);
  const segments: TextSegment[] = [];
  let plain = "";
  let index = 0;
  while (index < body.length) {
    const match = body[index] === "@" ? byLength.find((mention) => body.startsWith(mention.name, index + 1)) : undefined;
    if (match) {
      if (plain) segments.push({ text: plain });
      plain = "";
      segments.push({ text: `@${match.name}`, mentionId: match.id });
      index += match.name.length + 1;
    } else {
      plain += body[index];
      index += 1;
    }
  }
  if (plain) segments.push({ text: plain });
  return segments;
}

const MENTION_QUERY_MAX = 30;

/** The `@query` being typed right before the caret, if any. */
export function activeMentionQuery(text: string, caret: number): { start: number; query: string } | null {
  const before = text.slice(0, caret);
  const start = before.lastIndexOf("@");
  if (start === -1) return null;
  if (start > 0 && !/\s/.test(before[start - 1] ?? "")) return null;
  const query = before.slice(start + 1);
  if (query.length > MENTION_QUERY_MAX || query.includes("\n")) return null;
  return { start, query };
}

/** Replaces the `@query` between `start` and `caret` with `@Name ` and reports where the caret lands. */
export function insertMention(text: string, start: number, caret: number, name: string): { text: string; caret: number } {
  const inserted = `@${name} `;
  return { text: text.slice(0, start) + inserted + text.slice(caret), caret: start + inserted.length };
}

/** Ids of the chosen members whose `@Name` is still in the text, at most `limit`. */
export function mentionIdsIn(body: string, picked: Mention[], limit: number): string[] {
  const ids = picked.filter((mention) => body.includes(`@${mention.name}`)).map((mention) => mention.id);
  return [...new Set(ids)].slice(0, Math.max(0, limit));
}

/** `75` -> `1:15`. */
export function formatDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.round(totalSeconds));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
