import { Link } from "@tanstack/react-router";
import { Bookmark, EyeOff, Heart } from "lucide-react";
import { toast } from "sonner";

import { DemoBadge } from "@/components/common/controls";
import type { MemberCard } from "@/domain/types";
import { useInteraction } from "@/hooks/use-club";
import { useI18n } from "@/i18n";
import type { MatchResult } from "@/lib/matching";
import { cn } from "@/lib/utils";
import { MatchReasons } from "./match";
import { MemberPhoto } from "./MemberAvatar";

export function memberSubtitle(card: MemberCard, t: ReturnType<typeof useI18n>["t"]): string {
  const parts: string[] = [];
  if (card.account_type === "couple" && card.partner_age && card.age) parts.push(`${card.age} · ${card.partner_age}`);
  else if (card.age) parts.push(t("discover.age", { age: card.age }));
  if (card.city) parts.push(card.city);
  return parts.join(" · ");
}

function IconToggle({ label, active, onClick, children }: { label: string; active?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      title={label}
      onClick={onClick}
      className={cn(
        "flex size-9 cursor-pointer items-center justify-center rounded-full border bg-card transition-colors hover:border-champagne focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-4",
        active && "border-champagne bg-champagne text-champagne-foreground",
      )}
    >
      {children}
    </button>
  );
}

export function MemberActions({ card, onHidden }: { card: MemberCard; onHidden?: () => void }) {
  const { t } = useI18n();
  const interaction = useInteraction();
  return (
    <div className="flex items-center gap-2">
      <IconToggle label={t("discover.like")} active={card.liked} onClick={() => interaction.mutate({ targetId: card.id, kind: "like", active: !card.liked })}>
        <Heart className={cn(card.liked && "fill-current")} />
      </IconToggle>
      <IconToggle label={t("discover.save")} active={card.saved} onClick={() => interaction.mutate({ targetId: card.id, kind: "save", active: !card.saved })}>
        <Bookmark className={cn(card.saved && "fill-current")} />
      </IconToggle>
      <IconToggle
        label={t("discover.hide")}
        onClick={() =>
          interaction.mutate(
            { targetId: card.id, kind: "hide", active: true },
            {
              onSuccess: () => {
                toast(t("discover.hidden_toast"));
                onHidden?.();
              },
            },
          )
        }
      >
        <EyeOff />
      </IconToggle>
    </div>
  );
}

export function MemberTile({ card, match }: { card: MemberCard; match: MatchResult }) {
  const { t } = useI18n();
  const stateLabel = card.connection_state === "pending_out" ? t("discover.pending_out") : card.connection_state === "pending_in" ? t("discover.pending_in") : card.connection_state === "connected" ? t("discover.connected") : null;
  return (
    <article data-testid="member-tile" className="group flex flex-col overflow-hidden rounded-3xl border bg-card shadow-soft transition-transform duration-300 hover:-translate-y-0.5">
      <Link to="/members/$memberId" params={{ memberId: card.id }} className="relative block aspect-[4/5] overflow-hidden bg-accent text-4xl focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
        <MemberPhoto name={card.display_name} path={card.avatar_url} className="transition-transform duration-700 group-hover:scale-[1.03]" />
        <div className="absolute inset-x-0 top-0 flex items-start justify-between p-3">
          {match.percent !== null ? (
            <span className="rounded-full bg-background/85 px-2.5 py-1 text-xs font-semibold backdrop-blur-sm">{t("discover.match", { percent: match.percent })}</span>
          ) : (
            <span />
          )}
          {card.is_demo && <DemoBadge />}
        </div>
        {stateLabel && <span className="absolute bottom-3 left-3 rounded-full bg-primary px-2.5 py-1 text-xs text-primary-foreground">{stateLabel}</span>}
      </Link>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="min-w-0">
          <h3 className="truncate text-2xl leading-tight">
            <Link to="/members/$memberId" params={{ memberId: card.id }} className="hover:text-champagne">
              {card.display_name}
            </Link>
          </h3>
          <p className="truncate text-sm text-muted-foreground">{[memberSubtitle(card, t), card.profession].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="flex-1">
          <MatchReasons reasons={match.reasons} limit={2} />
        </div>
        <MemberActions card={card} />
      </div>
    </article>
  );
}
