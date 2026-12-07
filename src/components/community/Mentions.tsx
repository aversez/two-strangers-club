import { Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";

import { MemberAvatar } from "@/components/members/MemberAvatar";
import type { Mention } from "@/domain/social";
import type { MemberCard } from "@/domain/types";
import { useConnections, useMe, useSettings } from "@/hooks/use-club";
import { useI18n } from "@/i18n";
import { activeMentionQuery, insertMention, mentionIdsIn, mentionSegments } from "@/lib/social-text";

const MAX_SUGGESTIONS = 5;

/** Body text with confirmed `@Name` mentions shown as links to the member. */
export function MentionText({ body, mentions, className }: { body: string; mentions: Mention[]; className?: string }) {
  const segments = useMemo(() => mentionSegments(body, mentions), [body, mentions]);
  return (
    <p className={className}>
      {segments.map((segment, index) =>
        segment.mentionId ? (
          <Link key={index} to="/members/$memberId" params={{ memberId: segment.mentionId }} className="font-medium text-champagne hover:underline">
            {segment.text}
          </Link>
        ) : (
          <span key={index}>{segment.text}</span>
        ),
      )}
    </p>
  );
}

/** Mention picking for a text field: type `@` and a name to choose one of your connections. */
export function useMentionInput(value: string, setValue: (text: string) => void) {
  const me = useMe();
  const { data: settings } = useSettings();
  const connections = useConnections(me.entityId);
  const [active, setActive] = useState<{ start: number; caret: number; query: string } | null>(null);
  const [picked, setPicked] = useState<Mention[]>([]);

  const suggestions = useMemo(() => {
    if (!active) return [];
    const query = active.query.toLowerCase();
    return (connections.data ?? []).filter((card) => card.display_name.toLowerCase().includes(query)).slice(0, MAX_SUGGESTIONS);
  }, [active, connections.data]);

  return {
    suggestions,
    /** Call on every change with the new text and caret position. */
    track: (text: string, caret: number | null) => {
      const found = activeMentionQuery(text, caret ?? text.length);
      setActive(found ? { ...found, caret: caret ?? text.length } : null);
    },
    pick: (card: MemberCard) => {
      if (!active) return;
      setValue(insertMention(value, active.start, active.caret, card.display_name).text);
      setPicked((current) => [...current.filter((mention) => mention.id !== card.id), { id: card.id, name: card.display_name }]);
      setActive(null);
    },
    mentionIds: () => mentionIdsIn(value, picked, settings?.maxMentions ?? 10),
    reset: () => {
      setPicked([]);
      setActive(null);
    },
  };
}

export function MentionSuggestions({ suggestions, onPick }: { suggestions: MemberCard[]; onPick: (card: MemberCard) => void }) {
  const { t } = useI18n();
  if (suggestions.length === 0) return null;
  return (
    <ul aria-label={t("community.mention_label")} className="mt-2 overflow-hidden rounded-2xl border bg-popover p-1 shadow-sm">
      {suggestions.map((card) => (
        <li key={card.id}>
          <button type="button" data-testid="mention-option" onClick={() => onPick(card)} className="grid w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-xl px-3 py-2 text-left text-sm transition-colors hover:bg-accent">
            <MemberAvatar name={card.display_name} path={card.avatar_url} className="size-7" />
            <span className="truncate">{card.display_name}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
